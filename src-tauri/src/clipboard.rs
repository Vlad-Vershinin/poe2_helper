use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use std::thread;
use std::time::Duration;

use arboard::Clipboard;
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use crate::poe2::calculator::calculate_dps;
use crate::poe2::gear::parse_poe2_gear;
use crate::poe2::models::{DpsBreakdown, ParseError, WeaponStats};
use crate::poe2::parser::{is_poe2_item_text, parse_poe2_weapon};

/// Ответ для фронтенда и payload события `poe2:clipboard-weapon`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedWeaponResponse {
    pub stats: WeaponStats,
    pub dps: DpsBreakdown,
}

/// Общее состояние приложения, управляемое Tauri (`app.manage(state)`).
/// `Arc<AtomicBool>` позволяет безопасно читать/менять флаги из главного
/// и фонового потоков без `Mutex` (lock-free атомарные операции).
#[derive(Clone)]
pub struct AppState {
    pub watch_enabled: Arc<AtomicBool>,
    pub always_on_top: Arc<AtomicBool>,
    pub compact_mode: Arc<AtomicBool>,
    pub overlay_mode: Arc<AtomicBool>,
    pub saved_always_on_top: Arc<AtomicBool>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            watch_enabled: Arc::new(AtomicBool::new(true)),
            always_on_top: Arc::new(AtomicBool::new(false)),
            compact_mode: Arc::new(AtomicBool::new(false)),
            overlay_mode: Arc::new(AtomicBool::new(false)),
            saved_always_on_top: Arc::new(AtomicBool::new(false)),
        }
    }
}

/// Запускает фоновый поток опроса буфера обмена.
/// Когда пользователь нажимает Ctrl+C на предмете в PoE2, поток парсит текст
/// и отправляет событие в WebView через `app.emit(...)`.
pub fn start_clipboard_watcher(app: AppHandle, watch_enabled: Arc<AtomicBool>) {
    thread::Builder::new()
        .name("poe2-clipboard-watcher".into())
        .spawn(move || {
            let mut clipboard: Option<Clipboard> = Clipboard::new().ok();
            let mut last_text: Option<String> = None;

            loop {
                thread::sleep(Duration::from_millis(350));

                if !watch_enabled.load(Ordering::Relaxed) {
                    continue;
                }

                // Если буфер ещё не инициализирован (или отвалился), аккуратно пробуем снова.
                if clipboard.is_none() {
                    clipboard = Clipboard::new().ok();
                    continue;
                }

                let text = match clipboard.as_mut().and_then(|cb| cb.get_text().ok()) {
                    Some(t) => t,
                    None => continue,
                };

                if last_text.as_deref() == Some(text.as_str()) {
                    continue;
                }
                last_text = Some(text.clone());

                if !is_poe2_item_text(&text) {
                    continue;
                }

                match parse_poe2_weapon(&text) {
                    Ok(stats) => {
                        let dps = calculate_dps(&stats);
                        let payload = ParsedWeaponResponse { stats, dps };
                        let _ = app.emit("poe2:clipboard-weapon", payload);
                    }
                    Err(ParseError::NotAWeapon) => {
                        if let Ok(gear) = parse_poe2_gear(&text) {
                            let _ = app.emit("poe2:clipboard-gear", gear);
                        } else {
                            let _ = app.emit(
                                "poe2:clipboard-notice",
                                "Скопирован предмет PoE2, но это не оружие и не экипировка",
                            );
                        }
                    }
                    Err(_) => {}
                }
            }
        })
        .expect("failed to spawn clipboard watcher thread");
}
