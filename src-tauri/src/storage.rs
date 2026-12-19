use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use crate::poe2::gear::{parse_poe2_gear, CharacterProfile};

const PROFILE_FILE_NAME: &str = "character_profile.json";

fn profile_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Не удалось определить папку данных приложения: {e}"))?;
    Ok(dir.join(PROFILE_FILE_NAME))
}

/// Загружает сохранённый профиль персонажа из app_data_dir и перепарсивает
/// предметы из сохранённого `raw_text`, чтобы новые фичи парсера (плоская броня
/// на поясе, урон на колчане, префиксы/суффиксы) подтягивались без повторного Ctrl+C.
pub fn load_character_profile(app: &AppHandle) -> CharacterProfile {
    let Ok(path) = profile_path(app) else {
        return CharacterProfile::default();
    };
    let Ok(content) = fs::read_to_string(path) else {
        return CharacterProfile::default();
    };
    let mut profile = serde_json::from_str::<CharacterProfile>(&content).unwrap_or_default();

    for (&slot, item) in profile.slots.iter_mut() {
        if let Some(raw) = item.raw_text.as_deref() {
            if let Ok(mut reparsed) = parse_poe2_gear(raw) {
                // Сохраняем именно тот слот, в который пользователь надел вещь (например Ring2).
                reparsed.slot = slot;
                *item = reparsed;
            }
        }
    }

    profile
}

/// Сохраняет профиль персонажа в JSON с атомарной заменой через временный файл.
pub fn save_character_profile(app: &AppHandle, profile: &CharacterProfile) -> Result<(), String> {
    let path = profile_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Не удалось создать папку профиля: {e}"))?;
    }

    let json = serde_json::to_string_pretty(profile)
        .map_err(|e| format!("Ошибка сериализации профиля: {e}"))?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, json).map_err(|e| format!("Ошибка записи профиля: {e}"))?;
    fs::rename(&tmp_path, &path).map_err(|e| format!("Ошибка сохранения профиля: {e}"))?;
    Ok(())
}
