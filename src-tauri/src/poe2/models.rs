use serde::{Deserialize, Serialize};
use std::fmt;

/// Редкость предмета.
/// `#[serde(rename_all = "camelCase")]` автоматически превращает варианты
/// вроде `Normal` в `"normal"` для JSON/TypeScript.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum Rarity {
    Normal,
    Magic,
    Rare,
    Unique,
    #[default]
    Unknown,
}

/// Диапазон урона `[min, max]`.
/// `Copy` позволяет передавать структуру по значению без лишних `.clone()`,
/// так как внутри всего два `f64` (16 байт).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, Default)]
pub struct DamageRange {
    pub min: f64,
    pub max: f64,
}

impl DamageRange {
    pub const fn zero() -> Self {
        Self { min: 0.0, max: 0.0 }
    }

    pub const fn new(min: f64, max: f64) -> Self {
        Self { min, max }
    }

    pub fn average(&self) -> f64 {
        (self.min + self.max) * 0.5
    }

    pub fn is_zero(&self) -> bool {
        self.min <= f64::EPSILON && self.max <= f64::EPSILON
    }

    pub fn scaled(&self, factor: f64) -> Self {
        Self {
            min: (self.min * factor).max(0.0),
            max: (self.max * factor).max(0.0),
        }
    }

    pub fn add(&self, other: &Self) -> Self {
        Self {
            min: self.min + other.min,
            max: self.max + other.max,
        }
    }

    pub fn sub_clamped(&self, other: &Self) -> Self {
        Self {
            min: (self.min - other.min).max(0.0),
            max: (self.max - other.max).max(0.0),
        }
    }
}

/// Обнаруженная в тексте предмета руна (по тегу `(rune)` или секции рун).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DetectedRune {
    pub description: String,
    pub inc_phys_pct: f64,
    #[serde(default)]
    pub flat_phys: DamageRange,
    pub fire: DamageRange,
    pub cold: DamageRange,
    pub lightning: DamageRange,
    pub chaos: DamageRange,
    #[serde(default)]
    pub inc_aps_pct: f64,
}

/// Счётчик префиксов и суффиксов из расширенного описания `Ctrl+Alt+C`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AffixCounts {
    pub prefixes: u32,
    pub suffixes: u32,
    pub max_prefixes: u32,
    pub max_suffixes: u32,
    pub detected: bool,
}

/// Тип оружия: боевое (для атаки), жезл, скипетр или посох заклинателя.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum WeaponKind {
    #[default]
    Martial,
    Wand,
    Sceptre,
    Staff,
}

/// Статы жезла / скипетра / посоха заклинателя (дух, чары, приспешники, ауры присутствия).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CasterWeaponStats {
    pub spirit: f64,
    pub granted_skills: Vec<String>,
    pub grants_skeletal_warrior: bool,
    // Статы чар персонажа
    pub inc_spell_damage_pct: f64,
    pub inc_ele_damage_pct: f64,
    pub inc_fire_damage_pct: f64,
    pub inc_cold_damage_pct: f64,
    pub inc_lightning_damage_pct: f64,
    pub inc_chaos_damage_pct: f64,
    #[serde(default)]
    pub inc_phys_spell_damage_pct: f64,
    pub inc_cast_speed_pct: f64,
    pub inc_spell_crit_chance_pct: f64,
    #[serde(default)]
    pub spell_crit_damage_bonus_pct: f64,
    /// Универсальные `+N ко всем умениям чар` (работают на любую стихию).
    pub spell_skill_levels: u32,
    #[serde(default)]
    pub cold_skill_levels: u32,
    #[serde(default)]
    pub fire_skill_levels: u32,
    #[serde(default)]
    pub lightning_skill_levels: u32,
    #[serde(default)]
    pub chaos_skill_levels: u32,
    #[serde(default)]
    pub phys_skill_levels: u32,
    /// Суммарный `% as extra damage` (для обратной совместимости).
    pub extra_damage_pct: f64,
    #[serde(default)]
    pub extra_fire_pct: f64,
    #[serde(default)]
    pub extra_cold_pct: f64,
    #[serde(default)]
    pub extra_lightning_pct: f64,
    #[serde(default)]
    pub extra_chaos_pct: f64,
    pub flat_mana: f64,
    // Статы приспешников и союзников в присутствии
    pub minion_skill_levels: u32,
    pub minion_inc_damage_pct: f64,
    pub minion_inc_life_pct: f64,
    pub ally_inc_damage_pct: f64,
    pub ally_inc_attack_speed_pct: f64,
    pub ally_inc_cast_speed_pct: f64,
    pub ally_inc_crit_chance_pct: f64,
    pub ally_crit_damage_bonus_pct: f64,
    pub ally_added_phys: DamageRange,
    pub ally_added_fire: DamageRange,
    pub ally_added_cold: DamageRange,
    pub ally_added_lightning: DamageRange,
    pub ally_added_chaos: DamageRange,
    pub ally_extra_fire_pct: f64,
    pub ally_extra_cold_pct: f64,
    pub ally_extra_lightning_pct: f64,
    pub ally_extra_chaos_pct: f64,
}

/// Структурированные характеристики оружия, готовые для расчёта и редактирования.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WeaponStats {
    pub name: String,
    pub base_type: String,
    pub item_class: String,
    #[serde(default)]
    pub kind: WeaponKind,
    #[serde(default)]
    pub caster: CasterWeaponStats,
    pub rarity: Rarity,
    pub item_level: Option<u32>,
    pub quality: u32,
    pub corrupted: bool,
    pub sockets: u32,
    pub physical: DamageRange,
    pub fire: DamageRange,
    pub cold: DamageRange,
    pub lightning: DamageRange,
    /// Используется, когда в тексте есть только суммарная строка `Elemental Damage`
    /// без разбивки по Fire/Cold/Lightning (чтобы ничего не потерять и не удвоить).
    pub elemental_untyped: DamageRange,
    pub chaos: DamageRange,
    pub attacks_per_second: f64,
    pub crit_chance: f64,
    /// Суммарный локальный `% increased Physical Damage` (префиксы + руны).
    pub local_inc_phys_pct: f64,
    /// Часть локального `% increased Physical Damage`, пришедшая именно от рун.
    pub local_inc_phys_from_runes_pct: f64,
    /// Суммарный локальный `% increased Attack Speed`.
    pub local_inc_aps_pct: f64,
    pub detected_runes: Vec<DetectedRune>,
    #[serde(default)]
    pub affixes: AffixCounts,
    pub mods: Vec<String>,
    pub warnings: Vec<String>,
    pub raw_text: Option<String>,
}

/// Итоговая разбивка DPS и среднего урона за удар.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DpsBreakdown {
    pub phys_dps: f64,
    pub fire_dps: f64,
    pub cold_dps: f64,
    pub lightning_dps: f64,
    pub elemental_untyped_dps: f64,
    pub ele_dps: f64,
    pub chaos_dps: f64,
    pub total_dps: f64,
    pub avg_hit_phys: f64,
    pub avg_hit_ele: f64,
    pub avg_hit_chaos: f64,
    pub avg_hit_total: f64,
    pub attacks_per_second: f64,
    pub crit_chance: f64,
    /// Эффективный средний DPS с учётом базового бонуса крита в PoE2 (+100%).
    pub effective_crit_dps_100: f64,
}

/// Описание руны или кастомного сокета для симулятора апгрейдов.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SocketableSpec {
    pub id: String,
    pub label: String,
    pub inc_phys_pct: f64,
    pub flat_phys: DamageRange,
    pub flat_fire: DamageRange,
    pub flat_cold: DamageRange,
    pub flat_lightning: DamageRange,
    pub flat_chaos: DamageRange,
    pub inc_aps_pct: f64,
}

/// Описание руны или ядра души для брони/бижутерии.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ArmorRuneSpec {
    pub id: String,
    pub label: String,
    pub fire_res: f64,
    pub cold_res: f64,
    pub lightning_res: f64,
    pub chaos_res: f64,
    pub inc_defense_pct: f64,
    pub flat_life: f64,
    pub flat_mana: f64,
    #[serde(default)]
    pub strength: f64,
    #[serde(default)]
    pub dexterity: f64,
    #[serde(default)]
    pub intelligence: f64,
}

/// Суммарные атакующие бонусы с колчана, колец, перчаток и амулета.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GearAttackBonuses {
    pub added_phys: DamageRange,
    pub added_fire: DamageRange,
    pub added_cold: DamageRange,
    pub added_lightning: DamageRange,
    pub added_chaos: DamageRange,
    pub inc_attack_speed_pct: f64,
    pub inc_crit_chance_pct: f64,
    pub crit_damage_bonus_pct: f64,
    pub proj_skill_levels: u32,
    pub sources: Vec<String>,
}

/// Сводка DPS оружия с учётом надетого колчана/бижутерии.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CombinedDpsResult {
    pub base: DpsBreakdown,
    pub combined: DpsBreakdown,
    pub delta_dps: f64,
    pub delta_pct: f64,
    pub proj_skill_levels: u32,
    pub sources: Vec<String>,
}

/// Входные параметры для симулятора апгрейда.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct UpgradeSimulationInput {
    pub target_quality: u32,
    pub replace_existing_runes: bool,
    pub sockets: Vec<SocketableSpec>,
    pub extra_inc_phys_pct: f64,
    pub extra_inc_aps_pct: f64,
}

/// Результат симуляции «до / после».
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpgradeSimulationResult {
    pub original: DpsBreakdown,
    pub simulated: DpsBreakdown,
    pub simulated_stats: WeaponStats,
    pub delta_total_dps: f64,
    pub delta_total_pct: f64,
    pub delta_phys_dps: f64,
    pub delta_ele_dps: f64,
    pub delta_chaos_dps: f64,
    pub notes: Vec<String>,
}

/// Вердикт при сравнении текущего оружия и кандидата.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ComparisonVerdict {
    Upgrade,
    Downgrade,
    Sidegrade,
}

/// Результат сравнения двух предметов.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeaponComparison {
    pub current: DpsBreakdown,
    pub candidate: DpsBreakdown,
    pub delta_total_dps: f64,
    pub delta_total_pct: f64,
    pub delta_phys_dps: f64,
    pub delta_phys_pct: f64,
    pub delta_ele_dps: f64,
    pub delta_ele_pct: f64,
    pub delta_chaos_dps: f64,
    pub delta_chaos_pct: f64,
    pub delta_aps: f64,
    pub delta_aps_pct: f64,
    pub delta_crit_chance: f64,
    pub delta_crit_pct: f64,
    pub delta_avg_hit: f64,
    pub delta_avg_hit_pct: f64,
    pub delta_effective_crit_dps: f64,
    pub delta_effective_crit_pct: f64,
    pub verdict: ComparisonVerdict,
}

/// Ошибки парсинга с человекочитаемыми сообщениями для UI.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ParseError {
    NotPoeItem,
    NotAWeapon,
    NotGear,
    InvalidFormat(String),
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotPoeItem => {
                write!(f, "Текст не похож на предмет из PoE2 (нет заголовка или разделителей --------)")
            }
            Self::NotAWeapon => {
                write!(f, "Предмет распознан, но у него нет урона и скорости атаки (похоже, это не оружие)")
            }
            Self::NotGear => {
                write!(f, "Предмет распознан, но это не броня, бижутерия или предмет во вторую руку")
            }
            Self::InvalidFormat(msg) => write!(f, "Не удалось разобрать формат предмета: {msg}"),
        }
    }
}

impl std::error::Error for ParseError {}
