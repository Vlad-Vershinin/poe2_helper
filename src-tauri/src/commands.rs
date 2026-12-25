use std::sync::atomic::Ordering;

use arboard::Clipboard;
use serde::Serialize;
use tauri::{AppHandle, LogicalSize, Size, State, WebviewWindow};
use tauri_plugin_opener::OpenerExt;

use crate::clipboard::{AppState, ParsedWeaponResponse};
use crate::poe2::calculator::{
    calculate_dps, calculate_dps_with_gear, compare_weapons, simulate_upgrade,
};
use crate::poe2::gear::{
    aggregate_gear_attack_bonuses, calculate_character_totals, evaluate_gear_swap, parse_poe2_gear,
    CharacterProfile, CharacterTotals, GearItem, GearSlot, GearSwapEvaluation,
};
use crate::poe2::minions::{
    calculate_skeleton_army_dps, compare_caster_weapons, get_skeleton_catalog,
    CasterWeaponComparison, SkeletonArmyDpsResult, SkeletonArmyInput, SkeletonCatalogEntry,
};
use crate::poe2::models::{
    ArmorRuneSpec, CombinedDpsResult, DpsBreakdown, SocketableSpec, UpgradeSimulationInput,
    UpgradeSimulationResult, WeaponComparison, WeaponStats,
};
use crate::poe2::parser::parse_poe2_weapon;
use crate::poe2::runes::{get_armor_rune_catalog, get_rune_catalog};
use crate::poe2::spells::{
    calculate_spell_dps, compare_spell_weapons, get_spell_catalog, SpellCatalogEntry,
    SpellDpsInput, SpellDpsResult, SpellWeaponComparison,
};
use crate::poe2::trade::{build_gear_trade_url, build_weapon_trade_url};
use crate::storage::{
    load_character_profile, load_character_roster, save_character_profile, save_character_roster,
    CharacterRoster,
};
use crate::updater::{self, UpdateInfo};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub watch_enabled: bool,
    pub always_on_top: bool,
    pub compact_mode: bool,
    pub overlay_mode: bool,
    pub hotkey: String,
    pub app_version: String,
}

#[tauri::command]
pub fn parse_weapon(raw_text: String) -> Result<ParsedWeaponResponse, String> {
    let stats = parse_poe2_weapon(&raw_text).map_err(|e| e.to_string())?;
    let dps = calculate_dps(&stats);
    Ok(ParsedWeaponResponse { stats, dps })
}

#[tauri::command]
pub fn calculate_dps_cmd(stats: WeaponStats) -> DpsBreakdown {
    calculate_dps(&stats)
}

#[tauri::command]
pub fn calculate_dps_with_gear_cmd(
    weapon: WeaponStats,
    profile: CharacterProfile,
) -> CombinedDpsResult {
    let bonuses = aggregate_gear_attack_bonuses(&profile);
    calculate_dps_with_gear(&weapon, &bonuses)
}

#[tauri::command]
pub fn simulate_upgrade_cmd(
    stats: WeaponStats,
    sim: UpgradeSimulationInput,
) -> UpgradeSimulationResult {
    simulate_upgrade(&stats, &sim)
}

#[tauri::command]
pub fn compare_weapons_cmd(current: WeaponStats, candidate: WeaponStats) -> WeaponComparison {
    compare_weapons(&current, &candidate)
}

#[tauri::command]
pub fn get_rune_catalog_cmd() -> Vec<SocketableSpec> {
    get_rune_catalog()
}

#[tauri::command]
pub fn get_armor_rune_catalog_cmd() -> Vec<ArmorRuneSpec> {
    get_armor_rune_catalog()
}

#[tauri::command]
pub fn read_clipboard_weapon_cmd() -> Result<ParsedWeaponResponse, String> {
    let mut clipboard =
        Clipboard::new().map_err(|e| format!("Не удалось открыть буфер обмена: {e}"))?;
    let text = clipboard
        .get_text()
        .map_err(|e| format!("В буфере обмена нет текста: {e}"))?;
    let stats = parse_poe2_weapon(&text).map_err(|e| e.to_string())?;
    let dps = calculate_dps(&stats);
    Ok(ParsedWeaponResponse { stats, dps })
}

#[tauri::command]
pub fn set_always_on_top_cmd(
    window: WebviewWindow,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<bool, String> {
    window
        .set_always_on_top(enabled)
        .map_err(|e| format!("Не удалось переключить режим поверх окон: {e}"))?;
    state.always_on_top.store(enabled, Ordering::Relaxed);
    Ok(enabled)
}

#[tauri::command]
pub fn set_compact_mode_cmd(
    window: WebviewWindow,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<bool, String> {
    if enabled {
        let prev_top = state.always_on_top.load(Ordering::Relaxed);
        state.saved_always_on_top.store(prev_top, Ordering::Relaxed);
        let _ = window.set_min_size(Some(Size::Logical(LogicalSize::new(340.0, 220.0))));
        window
            .set_size(Size::Logical(LogicalSize::new(410.0, 320.0)))
            .map_err(|e| format!("Не удалось изменить размер окна: {e}"))?;
        let _ = window.set_always_on_top(true);
        state.always_on_top.store(true, Ordering::Relaxed);
    } else {
        let restore_top = state.saved_always_on_top.load(Ordering::Relaxed);
        let _ = window.set_min_size(Some(Size::Logical(LogicalSize::new(440.0, 540.0))));
        window
            .set_size(Size::Logical(LogicalSize::new(1020.0, 740.0)))
            .map_err(|e| format!("Не удалось восстановить размер окна: {e}"))?;
        let _ = window.set_always_on_top(restore_top);
        state.always_on_top.store(restore_top, Ordering::Relaxed);
    }
    state.compact_mode.store(enabled, Ordering::Relaxed);
    Ok(enabled)
}

#[tauri::command]
pub fn set_clipboard_watch_cmd(state: State<'_, AppState>, enabled: bool) -> bool {
    state.watch_enabled.store(enabled, Ordering::Relaxed);
    enabled
}

#[tauri::command]
pub fn get_app_settings_cmd(state: State<'_, AppState>) -> AppSettings {
    AppSettings {
        watch_enabled: state.watch_enabled.load(Ordering::Relaxed),
        always_on_top: state.always_on_top.load(Ordering::Relaxed),
        compact_mode: state.compact_mode.load(Ordering::Relaxed),
        overlay_mode: state.overlay_mode.load(Ordering::Relaxed),
        hotkey: "Alt+D".into(),
        app_version: env!("CARGO_PKG_VERSION").into(),
    }
}

#[tauri::command]
pub fn set_overlay_mode_cmd(
    window: WebviewWindow,
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<bool, String> {
    if enabled {
        let prev_top = state.always_on_top.load(Ordering::Relaxed);
        state.saved_always_on_top.store(prev_top, Ordering::Relaxed);
        let _ = window.set_decorations(false);
        let _ = window.set_skip_taskbar(true);
        let _ = window.set_always_on_top(true);
        state.always_on_top.store(true, Ordering::Relaxed);
        if !state.compact_mode.load(Ordering::Relaxed) {
            let _ = window.set_size(Size::Logical(LogicalSize::new(860.0, 640.0)));
        }
    } else {
        let restore_top = state.saved_always_on_top.load(Ordering::Relaxed);
        let _ = window.set_decorations(true);
        let _ = window.set_skip_taskbar(false);
        if !state.compact_mode.load(Ordering::Relaxed) {
            let _ = window.set_always_on_top(restore_top);
            state.always_on_top.store(restore_top, Ordering::Relaxed);
            let _ = window.set_size(Size::Logical(LogicalSize::new(1020.0, 740.0)));
        }
    }
    state.overlay_mode.store(enabled, Ordering::Relaxed);
    Ok(enabled)
}

#[tauri::command]
pub fn hide_window_cmd(window: WebviewWindow) -> Result<(), String> {
    window
        .hide()
        .map_err(|e| format!("Не удалось скрыть окно: {e}"))
}

#[tauri::command]
pub fn get_skeleton_catalog_cmd() -> Vec<SkeletonCatalogEntry> {
    get_skeleton_catalog()
}

#[tauri::command]
pub fn calculate_skeleton_army_dps_cmd(
    weapon: WeaponStats,
    input: SkeletonArmyInput,
) -> SkeletonArmyDpsResult {
    calculate_skeleton_army_dps(&weapon, &input)
}

#[tauri::command]
pub fn compare_caster_weapons_cmd(
    current: WeaponStats,
    candidate: WeaponStats,
    input: SkeletonArmyInput,
) -> CasterWeaponComparison {
    compare_caster_weapons(&current, &candidate, &input)
}

#[tauri::command]
pub fn get_spell_catalog_cmd() -> Vec<SpellCatalogEntry> {
    get_spell_catalog()
}

#[tauri::command]
pub fn calculate_spell_dps_cmd(weapon: WeaponStats, input: SpellDpsInput) -> SpellDpsResult {
    calculate_spell_dps(&weapon, &input)
}

#[tauri::command]
pub fn compare_spell_weapons_cmd(
    current: WeaponStats,
    candidate: WeaponStats,
    input: SpellDpsInput,
) -> SpellWeaponComparison {
    compare_spell_weapons(&current, &candidate, &input)
}

#[tauri::command]
pub fn parse_gear_cmd(raw_text: String) -> Result<GearItem, String> {
    parse_poe2_gear(&raw_text).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_clipboard_gear_cmd() -> Result<GearItem, String> {
    let mut clipboard =
        Clipboard::new().map_err(|e| format!("Не удалось открыть буфер обмена: {e}"))?;
    let text = clipboard
        .get_text()
        .map_err(|e| format!("В буфере обмена нет текста: {e}"))?;
    parse_poe2_gear(&text).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_character_profile_cmd(app: AppHandle) -> CharacterProfile {
    load_character_profile(&app)
}

#[tauri::command]
pub fn save_character_profile_cmd(
    app: AppHandle,
    profile: CharacterProfile,
) -> Result<CharacterTotals, String> {
    save_character_profile(&app, &profile)?;
    Ok(calculate_character_totals(&profile))
}

#[tauri::command]
pub fn get_character_roster_cmd(app: AppHandle) -> CharacterRoster {
    load_character_roster(&app)
}

#[tauri::command]
pub fn save_character_roster_cmd(
    app: AppHandle,
    roster: CharacterRoster,
) -> Result<CharacterTotals, String> {
    let mut normalized = roster;
    normalized.normalize_and_reparse();
    save_character_roster(&app, &normalized)?;
    Ok(calculate_character_totals(normalized.active_profile()))
}

#[tauri::command]
pub fn calculate_character_totals_cmd(profile: CharacterProfile) -> CharacterTotals {
    calculate_character_totals(&profile)
}

#[tauri::command]
pub fn evaluate_gear_swap_cmd(
    profile: CharacterProfile,
    target_slot: GearSlot,
    candidate: GearItem,
    simulated_runes: Option<Vec<ArmorRuneSpec>>,
    active_weapon: Option<WeaponStats>,
) -> GearSwapEvaluation {
    let runes = simulated_runes.unwrap_or_default();
    evaluate_gear_swap(&profile, target_slot, &candidate, &runes, active_weapon.as_ref())
}

#[tauri::command]
pub fn build_weapon_trade_url_cmd(stats: WeaponStats, league: String, ru_site: bool) -> String {
    let dps = calculate_dps(&stats);
    build_weapon_trade_url(&stats, &dps, &league, ru_site)
}

#[tauri::command]
pub fn build_gear_trade_url_cmd(item: GearItem, league: String, ru_site: bool) -> String {
    build_gear_trade_url(&item, &league, ru_site)
}

#[tauri::command]
pub fn open_trade_url_cmd(app: AppHandle, url: String) -> Result<(), String> {
    let allowed = url.starts_with("https://www.pathofexile.com/trade2/")
        || url.starts_with("https://ru.pathofexile.com/trade2/");
    if !allowed {
        return Err("Разрешено открывать только ссылки pathofexile.com/trade2".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| format!("Не удалось открыть браузер: {e}"))
}

#[tauri::command]
pub async fn check_for_update_cmd() -> Result<UpdateInfo, String> {
    updater::check_for_update().await
}

#[tauri::command]
pub async fn install_update_cmd(app: AppHandle, info: UpdateInfo) -> Result<(), String> {
    updater::download_and_install_update(&app, &info).await
}

#[tauri::command]
pub fn open_release_url_cmd(app: AppHandle, url: String) -> Result<(), String> {
    if !updater::is_allowed_release_url(&url) {
        return Err("Разрешено открывать только страницы релизов GitHub этого проекта.".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| format!("Не удалось открыть браузер: {e}"))
}
