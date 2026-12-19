pub mod clipboard;
pub mod commands;
pub mod poe2;

use std::sync::Arc;

use clipboard::{start_clipboard_watcher, AppState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState::default();
    let watch_flag = Arc::clone(&state.watch_enabled);

    tauri::Builder::default()
        .manage(state)
        .setup(move |app| {
            start_clipboard_watcher(app.handle().clone(), watch_flag);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::parse_weapon,
            commands::calculate_dps_cmd,
            commands::simulate_upgrade_cmd,
            commands::compare_weapons_cmd,
            commands::get_presets_cmd,
            commands::get_rune_catalog_cmd,
            commands::read_clipboard_weapon_cmd,
            commands::set_always_on_top_cmd,
            commands::set_clipboard_watch_cmd,
            commands::get_app_settings_cmd,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
