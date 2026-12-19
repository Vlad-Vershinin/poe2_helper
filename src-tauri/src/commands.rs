use std::sync::atomic::Ordering;

use arboard::Clipboard;
use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};

use crate::clipboard::{AppState, ParsedWeaponResponse};
use crate::poe2::calculator::{calculate_dps, compare_weapons, simulate_upgrade};
use crate::poe2::gear::{
    calculate_character_totals, evaluate_gear_swap, parse_poe2_gear, CharacterProfile,
    CharacterTotals, GearItem, GearSlot, GearSwapEvaluation,
};
use crate::poe2::models::{
    DpsBreakdown, SocketableSpec, UpgradeSimulationInput, UpgradeSimulationResult,
    WeaponComparison, WeaponStats,
};
use crate::poe2::parser::parse_poe2_weapon;
use crate::poe2::runes::get_rune_catalog;
use crate::storage::{load_character_profile, save_character_profile};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub watch_enabled: bool,
    pub always_on_top: bool,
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
pub fn set_clipboard_watch_cmd(state: State<'_, AppState>, enabled: bool) -> bool {
    state.watch_enabled.store(enabled, Ordering::Relaxed);
    enabled
}

#[tauri::command]
pub fn get_app_settings_cmd(state: State<'_, AppState>) -> AppSettings {
    AppSettings {
        watch_enabled: state.watch_enabled.load(Ordering::Relaxed),
        always_on_top: state.always_on_top.load(Ordering::Relaxed),
    }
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
pub fn calculate_character_totals_cmd(profile: CharacterProfile) -> CharacterTotals {
    calculate_character_totals(&profile)
}

#[tauri::command]
pub fn evaluate_gear_swap_cmd(
    profile: CharacterProfile,
    target_slot: GearSlot,
    candidate: GearItem,
) -> GearSwapEvaluation {
    evaluate_gear_swap(&profile, target_slot, &candidate)
}
