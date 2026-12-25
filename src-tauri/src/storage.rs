use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::poe2::gear::{parse_poe2_gear, CharacterProfile};

const LEGACY_PROFILE_FILE_NAME: &str = "character_profile.json";
const ROSTER_FILE_NAME: &str = "character_roster.json";

/// Один сохранённый пресет персонажа (имя, настройки резистов/лиги и все слоты экипировки).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CharacterPreset {
    pub id: String,
    pub profile: CharacterProfile,
}

/// Список всех персонажей пользователя и идентификатор текущего активного пресета.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CharacterRoster {
    pub active_id: String,
    pub presets: Vec<CharacterPreset>,
}

impl Default for CharacterRoster {
    fn default() -> Self {
        Self {
            active_id: "char-1".into(),
            presets: vec![CharacterPreset {
                id: "char-1".into(),
                profile: CharacterProfile::default(),
            }],
        }
    }
}

impl CharacterRoster {
    /// Возвращает активный профиль (или первый, если `active_id` не найден).
    pub fn active_profile(&self) -> &CharacterProfile {
        self.presets
            .iter()
            .find(|p| p.id == self.active_id)
            .or_else(|| self.presets.first())
            .map(|p| &p.profile)
            .expect("CharacterRoster always has at least one preset after normalization")
    }

    /// Гарантирует, что в списке есть хотя бы один пресет, `active_id` валиден,
    /// и перепарсивает все предметы из сохранённого `raw_text`.
    pub fn normalize_and_reparse(&mut self) {
        if self.presets.is_empty() {
            *self = Self::default();
            return;
        }
        for (idx, preset) in self.presets.iter_mut().enumerate() {
            if preset.id.trim().is_empty() {
                preset.id = format!("char-{}", idx + 1);
            }
            if preset.profile.config.name.trim().is_empty() {
                preset.profile.config.name = format!("Персонаж {}", idx + 1);
            }
            reparse_profile_items(&mut preset.profile);
        }
        if !self.presets.iter().any(|p| p.id == self.active_id) {
            self.active_id = self.presets[0].id.clone();
        }
    }
}

fn reparse_profile_items(profile: &mut CharacterProfile) {
    for (&slot, item) in profile.slots.iter_mut() {
        if let Some(raw) = item.raw_text.as_deref() {
            if let Ok(mut reparsed) = parse_poe2_gear(raw) {
                // Сохраняем именно тот слот, в который пользователь надел вещь (например Ring2).
                reparsed.slot = slot;
                *item = reparsed;
            }
        }
    }
}

fn app_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("Не удалось определить папку данных приложения: {e}"))
}

fn load_roster_from_dir(dir: &Path) -> CharacterRoster {
    let roster_path = dir.join(ROSTER_FILE_NAME);
    if let Ok(content) = fs::read_to_string(&roster_path) {
        if let Ok(mut roster) = serde_json::from_str::<CharacterRoster>(&content) {
            roster.normalize_and_reparse();
            return roster;
        }
    }

    // Автомиграция со старого одиночного `character_profile.json`, чтобы не потерять вещи.
    let legacy_path = dir.join(LEGACY_PROFILE_FILE_NAME);
    if let Ok(content) = fs::read_to_string(&legacy_path) {
        if let Ok(mut legacy) = serde_json::from_str::<CharacterProfile>(&content) {
            reparse_profile_items(&mut legacy);
            let mut roster = CharacterRoster {
                active_id: "char-1".into(),
                presets: vec![CharacterPreset {
                    id: "char-1".into(),
                    profile: legacy,
                }],
            };
            roster.normalize_and_reparse();
            let _ = save_roster_to_dir(dir, &roster);
            return roster;
        }
    }

    CharacterRoster::default()
}

fn save_roster_to_dir(dir: &Path, roster: &CharacterRoster) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| format!("Не удалось создать папку профилей: {e}"))?;
    let path = dir.join(ROSTER_FILE_NAME);
    let json = serde_json::to_string_pretty(roster)
        .map_err(|e| format!("Ошибка сериализации списка персонажей: {e}"))?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, json).map_err(|e| format!("Ошибка записи списка персонажей: {e}"))?;
    fs::rename(&tmp_path, &path).map_err(|e| format!("Ошибка сохранения списка персонажей: {e}"))?;
    Ok(())
}

/// Загружает список пресетов персонажей из `app_data_dir` (с автомиграцией legacy-профиля).
pub fn load_character_roster(app: &AppHandle) -> CharacterRoster {
    let Ok(dir) = app_dir(app) else {
        return CharacterRoster::default();
    };
    load_roster_from_dir(&dir)
}

/// Сохраняет список пресетов персонажей атомарно на диск.
pub fn save_character_roster(app: &AppHandle, roster: &CharacterRoster) -> Result<(), String> {
    let dir = app_dir(app)?;
    let mut normalized = roster.clone();
    normalized.normalize_and_reparse();
    save_roster_to_dir(&dir, &normalized)
}

/// Обратная совместимость: загружает текущий активный профиль персонажа.
pub fn load_character_profile(app: &AppHandle) -> CharacterProfile {
    load_character_roster(app).active_profile().clone()
}

/// Обратная совместимость: обновляет текущий активный профиль внутри `CharacterRoster`.
pub fn save_character_profile(app: &AppHandle, profile: &CharacterProfile) -> Result<(), String> {
    let mut roster = load_character_roster(app);
    if let Some(active) = roster
        .presets
        .iter_mut()
        .find(|p| p.id == roster.active_id)
    {
        active.profile = profile.clone();
    } else if let Some(first) = roster.presets.first_mut() {
        first.profile = profile.clone();
        roster.active_id = first.id.clone();
    } else {
        roster.presets.push(CharacterPreset {
            id: "char-1".into(),
            profile: profile.clone(),
        });
        roster.active_id = "char-1".into();
    }
    save_character_roster(app, &roster)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::poe2::gear::CharacterConfig;

    fn temp_test_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "poe2-helper-roster-test-{}-{}",
            std::process::id(),
            tag
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create temp test dir");
        dir
    }

    #[test]
    fn migrates_legacy_single_profile_into_roster() {
        let dir = temp_test_dir("legacy");
        let legacy = CharacterProfile {
            config: CharacterConfig {
                name: "Мой некромант".into(),
                res_penalty: -40.0,
                ..CharacterConfig::default()
            },
            slots: Default::default(),
        };
        let legacy_json = serde_json::to_string_pretty(&legacy).unwrap();
        fs::write(dir.join(LEGACY_PROFILE_FILE_NAME), legacy_json).unwrap();

        let roster = load_roster_from_dir(&dir);
        assert_eq!(roster.presets.len(), 1);
        assert_eq!(roster.active_id, "char-1");
        assert_eq!(roster.active_profile().config.name, "Мой некромант");
        assert!((roster.active_profile().config.res_penalty - (-40.0)).abs() < 1e-6);
        assert!(dir.join(ROSTER_FILE_NAME).exists());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn saves_and_reloads_multiple_presets_and_recovers_invalid_active_id() {
        let dir = temp_test_dir("multi");
        let roster = CharacterRoster {
            active_id: "char-cold".into(),
            presets: vec![
                CharacterPreset {
                    id: "char-necro".into(),
                    profile: CharacterProfile {
                        config: CharacterConfig {
                            name: "Некромант".into(),
                            res_penalty: -60.0,
                            ..CharacterConfig::default()
                        },
                        slots: Default::default(),
                    },
                },
                CharacterPreset {
                    id: "char-cold".into(),
                    profile: CharacterProfile {
                        config: CharacterConfig {
                            name: "Маг холода".into(),
                            res_penalty: -30.0,
                            ..CharacterConfig::default()
                        },
                        slots: Default::default(),
                    },
                },
            ],
        };

        save_roster_to_dir(&dir, &roster).expect("save roster");
        let loaded = load_roster_from_dir(&dir);
        assert_eq!(loaded.presets.len(), 2);
        assert_eq!(loaded.active_id, "char-cold");
        assert_eq!(loaded.active_profile().config.name, "Маг холода");

        let mut broken = loaded;
        broken.active_id = "missing-id".into();
        broken.normalize_and_reparse();
        assert_eq!(broken.active_id, "char-necro");

        let _ = fs::remove_dir_all(&dir);
    }
}
