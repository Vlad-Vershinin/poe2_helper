pub mod clipboard;
pub mod commands;
pub mod poe2;
pub mod storage;
pub mod updater;

use std::sync::{atomic::Ordering, Arc};

use clipboard::{start_clipboard_watcher, AppState};
#[cfg(desktop)]
use tauri::{Emitter, Manager};
#[cfg(desktop)]
use tauri_plugin_global_shortcut::{Code, Modifiers, ShortcutState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState::default();
    let watch_flag = Arc::clone(&state.watch_enabled);
    let overlay_flag = Arc::clone(&state.overlay_mode);

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(state)
        .setup(move |app| {
            start_clipboard_watcher(app.handle().clone(), watch_flag);

            #[cfg(desktop)]
            {
                let shortcut_plugin = tauri_plugin_global_shortcut::Builder::new()
                    .with_handler(move |app, shortcut, event| {
                        if event.state == ShortcutState::Pressed
                            && shortcut.matches(Modifiers::ALT, Code::KeyD)
                        {
                            if let Some(win) = app.get_webview_window("main") {
                                let visible = win.is_visible().unwrap_or(true);
                                if visible {
                                    let _ = win.hide();
                                    let _ = app.emit("poe2:overlay-toggled", false);
                                } else {
                                    if overlay_flag.load(Ordering::Relaxed) {
                                        let _ = win.set_decorations(false);
                                        let _ = win.set_skip_taskbar(true);
                                        let _ = win.set_always_on_top(true);
                                    }
                                    let _ = win.unminimize();
                                    let _ = win.show();
                                    let _ = win.set_focus();
                                    let _ = app.emit("poe2:overlay-toggled", true);
                                }
                            }
                        }
                    })
                    .build();

                // Регистрируем глобальный хоткей `Alt+D` безопасно (не падаем, если клавиша занята).
                if let Err(e) = app.handle().plugin(shortcut_plugin) {
                    eprintln!("global shortcut plugin init failed: {e}");
                } else {
                    use tauri_plugin_global_shortcut::GlobalShortcutExt;
                    if let Err(e) = app.global_shortcut().register("alt+d") {
                        eprintln!("failed to register Alt+D hotkey: {e}");
                    }
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::parse_weapon,
            commands::calculate_dps_cmd,
            commands::calculate_dps_with_gear_cmd,
            commands::simulate_upgrade_cmd,
            commands::compare_weapons_cmd,
            commands::get_rune_catalog_cmd,
            commands::get_armor_rune_catalog_cmd,
            commands::read_clipboard_weapon_cmd,
            commands::set_always_on_top_cmd,
            commands::set_compact_mode_cmd,
            commands::set_overlay_mode_cmd,
            commands::hide_window_cmd,
            commands::set_clipboard_watch_cmd,
            commands::get_app_settings_cmd,
            commands::get_skeleton_catalog_cmd,
            commands::calculate_skeleton_army_dps_cmd,
            commands::compare_caster_weapons_cmd,
            commands::get_spell_catalog_cmd,
            commands::calculate_spell_dps_cmd,
            commands::compare_spell_weapons_cmd,
            commands::parse_gear_cmd,
            commands::read_clipboard_gear_cmd,
            commands::get_character_profile_cmd,
            commands::save_character_profile_cmd,
            commands::get_character_roster_cmd,
            commands::save_character_roster_cmd,
            commands::calculate_character_totals_cmd,
            commands::evaluate_gear_swap_cmd,
            commands::build_weapon_trade_url_cmd,
            commands::build_gear_trade_url_cmd,
            commands::open_trade_url_cmd,
            commands::check_for_update_cmd,
            commands::install_update_cmd,
            commands::open_release_url_cmd,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
