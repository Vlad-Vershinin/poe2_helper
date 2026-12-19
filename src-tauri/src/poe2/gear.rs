use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use super::models::{ParseError, Rarity};
use super::parser::{
    count_sockets, extract_first_f64, extract_first_u32, is_poe2_item_text, parse_header_common,
    strip_any_prefix, strip_roll_annotations, strip_trailing_tags,
};

const SECTION_DIVIDER: &str = "--------";

/// Слоты экипировки персонажа (без основного оружия).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GearSlot {
    Helmet,
    BodyArmour,
    Gloves,
    Boots,
    Belt,
    Amulet,
    Ring1,
    Ring2,
    Offhand,
}

impl GearSlot {
    pub fn label_ru(self) -> &'static str {
        match self {
            Self::Helmet => "Шлем",
            Self::BodyArmour => "Доспех",
            Self::Gloves => "Перчатки",
            Self::Boots => "Ботинки",
            Self::Belt => "Пояс",
            Self::Amulet => "Амулет",
            Self::Ring1 => "Кольцо 1",
            Self::Ring2 => "Кольцо 2",
            Self::Offhand => "Щит / Фокус",
        }
    }
}

/// Требования предмета (уровень и атрибуты).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ItemRequirements {
    pub level: u32,
    pub strength: u32,
    pub dexterity: u32,
    pub intelligence: u32,
}

/// Распарсенный предмет брони, бижутерии или оффхенда.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GearItem {
    pub name: String,
    pub base_type: String,
    pub item_class: String,
    pub slot: GearSlot,
    pub rarity: Rarity,
    pub item_level: Option<u32>,
    pub quality: u32,
    pub sockets: u32,
    pub empty_sockets: u32,
    pub corrupted: bool,
    pub requirements: ItemRequirements,
    pub armour: f64,
    pub evasion: f64,
    pub energy_shield: f64,
    pub block_chance: f64,
    pub life: f64,
    pub mana: f64,
    pub spirit: f64,
    pub fire_res: f64,
    pub cold_res: f64,
    pub lightning_res: f64,
    pub chaos_res: f64,
    pub movement_speed: f64,
    pub strength: f64,
    pub dexterity: f64,
    pub intelligence: f64,
    pub rarity_find: f64,
    pub mods: Vec<String>,
    pub raw_text: Option<String>,
}

/// Конфигурация базовых значений персонажа (штраф актов/эндгейма, кап и база с дерева).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CharacterConfig {
    pub name: String,
    pub res_penalty: f64,
    pub res_cap: f64,
    pub chaos_cap: f64,
    pub base_fire_res: f64,
    pub base_cold_res: f64,
    pub base_lightning_res: f64,
    pub base_chaos_res: f64,
    pub base_str: f64,
    pub base_dex: f64,
    pub base_int: f64,
}

impl Default for CharacterConfig {
    fn default() -> Self {
        Self {
            name: "Персонаж".into(),
            res_penalty: -60.0,
            res_cap: 75.0,
            chaos_cap: 75.0,
            base_fire_res: 0.0,
            base_cold_res: 0.0,
            base_lightning_res: 0.0,
            base_chaos_res: 0.0,
            base_str: 0.0,
            base_dex: 0.0,
            base_int: 0.0,
        }
    }
}

/// Профиль персонажа, сохраняемый локально на диск в JSON.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CharacterProfile {
    pub config: CharacterConfig,
    pub slots: HashMap<GearSlot, GearItem>,
}

/// Суммарные характеристики экипировки персонажа.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CharacterTotals {
    pub armour: f64,
    pub evasion: f64,
    pub energy_shield: f64,
    pub life: f64,
    pub mana: f64,
    pub spirit: f64,
    pub strength: f64,
    pub dexterity: f64,
    pub intelligence: f64,
    pub movement_speed: f64,
    pub rarity_find: f64,
    pub fire_res_uncapped: f64,
    pub cold_res_uncapped: f64,
    pub lightning_res_uncapped: f64,
    pub chaos_res_uncapped: f64,
    pub fire_res_capped: f64,
    pub cold_res_capped: f64,
    pub lightning_res_capped: f64,
    pub chaos_res_capped: f64,
    pub fire_gap: f64,
    pub cold_gap: f64,
    pub lightning_gap: f64,
    pub chaos_gap: f64,
    pub equipped_count: usize,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AlertSeverity {
    Critical,
    Warning,
    Positive,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GapAlert {
    pub severity: AlertSeverity,
    pub title: String,
    pub detail: String,
    pub hint: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GearVerdict {
    Upgrade,
    UpgradeWithGaps,
    Sidegrade,
    Downgrade,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GearDeltaSummary {
    pub armour: f64,
    pub evasion: f64,
    pub energy_shield: f64,
    pub life: f64,
    pub mana: f64,
    pub spirit: f64,
    pub movement_speed: f64,
    pub fire_res: f64,
    pub cold_res: f64,
    pub lightning_res: f64,
    pub chaos_res: f64,
    pub strength: f64,
    pub dexterity: f64,
    pub intelligence: f64,
    pub rarity_find: f64,
}

/// Результат оценки замены предмета в слоте с анализом просадок.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GearSwapEvaluation {
    pub slot: GearSlot,
    pub before: CharacterTotals,
    pub after: CharacterTotals,
    pub delta: GearDeltaSummary,
    pub alerts: Vec<GapAlert>,
    pub verdict: GearVerdict,
    pub verdict_summary: String,
}

/// Определяет слот экипировки по `Item Class:` / `Класс предмета:` (EN и RU).
pub fn detect_gear_slot(item_class: &str) -> Option<GearSlot> {
    let lower = item_class.trim().to_lowercase();
    if lower.is_empty() {
        return None;
    }

    if lower.contains("helmet") || lower.contains("шлем") {
        Some(GearSlot::Helmet)
    } else if lower.contains("body armour")
        || lower.contains("body armor")
        || lower.contains("нательные доспехи")
        || lower.contains("доспех")
    {
        Some(GearSlot::BodyArmour)
    } else if lower.contains("glove") || lower.contains("перчат") || lower.contains("рукавиц") {
        Some(GearSlot::Gloves)
    } else if lower.contains("boot")
        || lower.contains("обув")
        || lower.contains("сапог")
        || lower.contains("ботин")
    {
        Some(GearSlot::Boots)
    } else if lower.contains("belt") || lower.contains("пояс") {
        Some(GearSlot::Belt)
    } else if lower.contains("amulet") || lower.contains("амулет") {
        Some(GearSlot::Amulet)
    } else if lower.contains("ring") || lower.contains("кольц") {
        Some(GearSlot::Ring1)
    } else if lower.contains("shield")
        || lower.contains("щит")
        || lower.contains("buckler")
        || lower.contains("баклер")
        || lower.contains("foci")
        || lower == "focus"
        || lower.contains("фокус")
        || lower.contains("quiver")
        || lower.contains("колчан")
    {
        Some(GearSlot::Offhand)
    } else {
        None
    }
}

/// Парсинг предмета брони, бижутерии или оффхенда из текста PoE2 (EN и RU).
pub fn parse_poe2_gear(raw: &str) -> Result<GearItem, ParseError> {
    let normalized = raw.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    if normalized.trim().is_empty() {
        return Err(ParseError::InvalidFormat("пустой текст".into()));
    }
    if !is_poe2_item_text(&normalized) {
        return Err(ParseError::NotPoeItem);
    }

    let sections: Vec<Vec<&str>> = normalized
        .split(SECTION_DIVIDER)
        .map(|block| {
            block
                .lines()
                .map(str::trim)
                .filter(|line| !line.is_empty())
                .collect::<Vec<&str>>()
        })
        .filter(|lines| !lines.is_empty())
        .collect();

    if sections.is_empty() {
        return Err(ParseError::InvalidFormat("нет непустых секций".into()));
    }

    let (name, base_type, item_class, rarity) = parse_header_common(sections[0].as_slice());
    let slot = detect_gear_slot(&item_class).ok_or(ParseError::NotGear)?;

    let mut item = GearItem {
        name,
        base_type,
        item_class,
        slot,
        rarity,
        item_level: None,
        quality: 0,
        sockets: 0,
        empty_sockets: 0,
        corrupted: false,
        requirements: ItemRequirements::default(),
        armour: 0.0,
        evasion: 0.0,
        energy_shield: 0.0,
        block_chance: 0.0,
        life: 0.0,
        mana: 0.0,
        spirit: 0.0,
        fire_res: 0.0,
        cold_res: 0.0,
        lightning_res: 0.0,
        chaos_res: 0.0,
        movement_speed: 0.0,
        strength: 0.0,
        dexterity: 0.0,
        intelligence: 0.0,
        rarity_find: 0.0,
        mods: Vec::new(),
        raw_text: None,
    };

    let mut detected_rune_lines: u32 = 0;

    for section in &sections[1..] {
        // Многострочная секция требований (`Requirements:` / `Требования:`)
        if let Some(first) = section.first() {
            if *first == "Requirements:" || *first == "Требования:" {
                parse_multiline_requirements(section, &mut item.requirements);
                continue;
            }
        }

        let mut section_had_property = false;

        for &line in section {
            if (line.starts_with('{') && line.ends_with('}'))
                || (line.starts_with('(') && line.ends_with(')'))
            {
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Requires:", "Требуется:"]) {
                parse_inline_requirements(val, &mut item.requirements);
                continue;
            }

            if line == "Corrupted" || line == "Осквернено" {
                item.corrupted = true;
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Item Level:", "Уровень предмета:"]) {
                if let Some(ilvl) = extract_first_u32(val) {
                    item.item_level = Some(ilvl);
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Sockets:", "Гнёзда:", "Гнезда:"]) {
                item.sockets = count_sockets(val);
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Quality:", "Качество:"]) {
                if let Some(q) = extract_first_u32(val) {
                    item.quality = q;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Armour:", "Броня:"]) {
                if let Some(v) = extract_first_f64(val) {
                    item.armour = v;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(
                line,
                &["Evasion Rating:", "Уклонение:", "Показатель уклонения:"],
            ) {
                if let Some(v) = extract_first_f64(val) {
                    item.evasion = v;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) =
                strip_any_prefix(line, &["Energy Shield:", "Энергетический щит:", "Энергощит:"])
            {
                if let Some(v) = extract_first_f64(val) {
                    item.energy_shield = v;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Block chance:", "Chance to Block:", "Шанс блока:"]) {
                if let Some(v) = extract_first_f64(val) {
                    item.block_chance = v;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Spirit:", "Дух:"]) {
                if let Some(v) = extract_first_f64(val) {
                    item.spirit += v;
                }
                section_had_property = true;
                continue;
            }

            if line.starts_with("Unidentified") || line.starts_with("Неопознано") {
                continue;
            }

            if !section_had_property {
                let is_rune = line.contains("(rune)") || line.contains("(руна)");
                let clean_raw = strip_trailing_tags(line);
                if clean_raw.is_empty() {
                    continue;
                }
                if is_rune {
                    detected_rune_lines += 1;
                }
                item.mods.push(line.to_string());

                let clean = strip_roll_annotations(clean_raw);
                apply_gear_mod(&clean, &mut item);
            }
        }
    }

    item.empty_sockets = item.sockets.saturating_sub(detected_rune_lines);
    item.raw_text = Some(normalized);

    Ok(item)
}

fn parse_multiline_requirements(section: &[&str], req: &mut ItemRequirements) {
    for &line in &section[1..] {
        if let Some(val) = strip_any_prefix(line, &["Level:", "Уровень:"]) {
            if let Some(v) = extract_first_u32(val) {
                req.level = v;
            }
        } else if let Some(val) = strip_any_prefix(line, &["Str:", "Сила:", "Сил:"]) {
            if let Some(v) = extract_first_u32(val) {
                req.strength = v;
            }
        } else if let Some(val) = strip_any_prefix(line, &["Dex:", "Ловкость:", "Ловк:"]) {
            if let Some(v) = extract_first_u32(val) {
                req.dexterity = v;
            }
        } else if let Some(val) = strip_any_prefix(line, &["Int:", "Интеллект:", "Инт:"]) {
            if let Some(v) = extract_first_u32(val) {
                req.intelligence = v;
            }
        }
    }
}

fn parse_inline_requirements(val: &str, req: &mut ItemRequirements) {
    for part in val.split(',') {
        let p = part.trim();
        let lower = p.to_lowercase();
        let Some(num) = extract_first_u32(p) else {
            continue;
        };
        if lower.contains("level") || lower.contains("уровень") || lower.contains("ур.") {
            req.level = num;
        } else if lower.contains("str") || lower.contains("сил") {
            req.strength = num;
        } else if lower.contains("dex") || lower.contains("ловк") {
            req.dexterity = num;
        } else if lower.contains("int") || lower.contains("инт") {
            req.intelligence = num;
        }
    }
}

fn apply_gear_mod(clean: &str, item: &mut GearItem) {
    let lower = clean.to_lowercase();
    let Some(val) = extract_signed_first_f64(clean) else {
        return;
    };

    // Пропускаем условные / вражеские формулировки
    if lower.contains("if you") || lower.contains("если вы") || lower.contains("minions") || lower.contains("приспешник") {
        return;
    }

    // Плоское здоровье / мана / дух
    if (lower.contains("to maximum life") || lower.contains("к максимуму здоровья"))
        && !lower.contains("%")
    {
        item.life += val;
        return;
    }
    if (lower.contains("to maximum mana") || lower.contains("к максимуму маны"))
        && !lower.contains("%")
    {
        item.mana += val;
        return;
    }
    if (lower.contains("to spirit") || lower.contains("к духу")) && !lower.contains("%") {
        item.spirit += val;
        return;
    }

    // Скорость передвижения
    if lower.contains("increased movement speed")
        || lower.contains("повышение скорости передвижения")
        || lower.contains("увеличение скорости передвижения")
    {
        item.movement_speed += val;
        return;
    }

    // Редкость найденных предметов
    if lower.contains("increased rarity of items found")
        || lower.contains("повышение редкости найденных предметов")
        || lower.contains("увеличение редкости найденных предметов")
    {
        item.rarity_find += val;
        return;
    }

    // Сопротивления (с поддержкой all elemental и двойных строк вроде Fire and Cold)
    if lower.contains("resistance") || lower.contains("сопротивлени") {
        if lower.contains("maximum ") || lower.contains("максимальному") {
            return;
        }
        if lower.contains("all elemental") || lower.contains("всем стихиям") {
            item.fire_res += val;
            item.cold_res += val;
            item.lightning_res += val;
            return;
        }
        let mut matched = false;
        if lower.contains("fire") || lower.contains("огн") {
            item.fire_res += val;
            matched = true;
        }
        if lower.contains("cold") || lower.contains("холод") {
            item.cold_res += val;
            matched = true;
        }
        if lower.contains("lightning") || lower.contains("молни") {
            item.lightning_res += val;
            matched = true;
        }
        if lower.contains("chaos") || lower.contains("хаос") {
            item.chaos_res += val;
            matched = true;
        }
        if matched {
            return;
        }
    }

    // Атрибуты (все сразу, парные или одиночные)
    if lower.contains("to all attributes") || lower.contains("ко всем характеристикам") {
        item.strength += val;
        item.dexterity += val;
        item.intelligence += val;
        return;
    }
    if lower.contains("strength") || lower.contains("к силе") {
        item.strength += val;
    }
    if lower.contains("dexterity") || lower.contains("к ловкости") {
        item.dexterity += val;
    }
    if lower.contains("intelligence") || lower.contains("к интеллекту") {
        item.intelligence += val;
    }
}

fn extract_signed_first_f64(s: &str) -> Option<f64> {
    let trimmed = s.trim();
    let is_neg = trimmed.starts_with('-');
    let val = extract_first_f64(trimmed)?;
    // Проверяем, не стоял ли минус прямо перед найденной первой цифрой
    if let Some(pos) = trimmed.find(|c: char| c.is_ascii_digit()) {
        if pos > 0 && trimmed.as_bytes()[pos - 1] == b'-' {
            return Some(-val);
        }
    }
    Some(if is_neg { -val } else { val })
}

/// Вычисляет суммарные статы и просадки до капа сопротивлений по текущему профилю.
pub fn calculate_character_totals(profile: &CharacterProfile) -> CharacterTotals {
    let cfg = &profile.config;
    let mut totals = CharacterTotals {
        fire_res_uncapped: cfg.base_fire_res + cfg.res_penalty,
        cold_res_uncapped: cfg.base_cold_res + cfg.res_penalty,
        lightning_res_uncapped: cfg.base_lightning_res + cfg.res_penalty,
        // В PoE2 стихийный штраф актов не применяется к хаосу.
        chaos_res_uncapped: cfg.base_chaos_res,
        strength: cfg.base_str,
        dexterity: cfg.base_dex,
        intelligence: cfg.base_int,
        equipped_count: profile.slots.len(),
        ..CharacterTotals::default()
    };

    for item in profile.slots.values() {
        totals.armour += item.armour;
        totals.evasion += item.evasion;
        totals.energy_shield += item.energy_shield;
        totals.life += item.life;
        totals.mana += item.mana;
        totals.spirit += item.spirit;
        totals.strength += item.strength;
        totals.dexterity += item.dexterity;
        totals.intelligence += item.intelligence;
        totals.movement_speed += item.movement_speed;
        totals.rarity_find += item.rarity_find;
        totals.fire_res_uncapped += item.fire_res;
        totals.cold_res_uncapped += item.cold_res;
        totals.lightning_res_uncapped += item.lightning_res;
        totals.chaos_res_uncapped += item.chaos_res;
    }

    totals.fire_res_capped = totals.fire_res_uncapped.min(cfg.res_cap);
    totals.cold_res_capped = totals.cold_res_uncapped.min(cfg.res_cap);
    totals.lightning_res_capped = totals.lightning_res_uncapped.min(cfg.res_cap);
    totals.chaos_res_capped = totals.chaos_res_uncapped.min(cfg.chaos_cap);

    totals.fire_gap = (cfg.res_cap - totals.fire_res_uncapped).max(0.0);
    totals.cold_gap = (cfg.res_cap - totals.cold_res_uncapped).max(0.0);
    totals.lightning_gap = (cfg.res_cap - totals.lightning_res_uncapped).max(0.0);
    totals.chaos_gap = (cfg.chaos_cap - totals.chaos_res_uncapped).max(0.0);

    totals
}

/// Оценивает замену предмета в указанном слоте: плюсы, просадки и подсказки по рунам.
pub fn evaluate_gear_swap(
    profile: &CharacterProfile,
    target_slot: GearSlot,
    candidate: &GearItem,
) -> GearSwapEvaluation {
    let before = calculate_character_totals(profile);
    let mut after_profile = profile.clone();
    after_profile.slots.insert(target_slot, candidate.clone());
    let after = calculate_character_totals(&after_profile);

    let delta = GearDeltaSummary {
        armour: after.armour - before.armour,
        evasion: after.evasion - before.evasion,
        energy_shield: after.energy_shield - before.energy_shield,
        life: after.life - before.life,
        mana: after.mana - before.mana,
        spirit: after.spirit - before.spirit,
        movement_speed: after.movement_speed - before.movement_speed,
        fire_res: after.fire_res_uncapped - before.fire_res_uncapped,
        cold_res: after.cold_res_uncapped - before.cold_res_uncapped,
        lightning_res: after.lightning_res_uncapped - before.lightning_res_uncapped,
        chaos_res: after.chaos_res_uncapped - before.chaos_res_uncapped,
        strength: after.strength - before.strength,
        dexterity: after.dexterity - before.dexterity,
        intelligence: after.intelligence - before.intelligence,
        rarity_find: after.rarity_find - before.rarity_find,
    };

    let mut alerts = Vec::new();
    let res_cap = profile.config.res_cap;

    let res_checks = [
        (
            "Огонь",
            before.fire_res_uncapped,
            after.fire_res_uncapped,
            after.fire_gap,
            before.fire_gap,
            "Руна пустыни (+14%)",
        ),
        (
            "Холод",
            before.cold_res_uncapped,
            after.cold_res_uncapped,
            after.cold_gap,
            before.cold_gap,
            "Ледниковая руна (+14%)",
        ),
        (
            "Молния",
            before.lightning_res_uncapped,
            after.lightning_res_uncapped,
            after.lightning_gap,
            before.lightning_gap,
            "Руна шторма (+14%)",
        ),
    ];

    let mut has_critical_res_gap = false;

    for (label, b_val, a_val, a_gap, b_gap, rune_name) in res_checks {
        if a_gap > b_gap + 0.05 {
            has_critical_res_gap = true;
            let hint = if candidate.empty_sockets > 0 {
                Some(format!(
                    "В предмете есть пустые гнёзда ({} шт.) — можно закрыть: {}.",
                    candidate.empty_sockets, rune_name
                ))
            } else {
                Some(format!("Можно компенсировать в другом слоте: {}.", rune_name))
            };
            alerts.push(GapAlert {
                severity: AlertSeverity::Critical,
                title: format!("Просадка сопротивления: {label}"),
                detail: format!(
                    "{:.0}% → {:.0}% (до капа {:.0}% не хватает {:.0}%).",
                    b_val.min(res_cap),
                    a_val.min(res_cap),
                    res_cap,
                    a_gap
                ),
                hint,
            });
        } else if b_gap > 0.05 && a_gap <= 0.05 {
            alerts.push(GapAlert {
                severity: AlertSeverity::Positive,
                title: format!("Закрыт кап: {label}"),
                detail: format!("{b_val:.0}% → {a_val:.0}% (кап {res_cap:.0}% достигнут)."),
                hint: None,
            });
        }
    }

    if delta.chaos_res <= -10.0 {
        alerts.push(GapAlert {
            severity: AlertSeverity::Warning,
            title: "Падает сопротивление хаосу".into(),
            detail: format!("{:.0}% → {:.0}% ({:+.0}%).", before.chaos_res_uncapped, after.chaos_res_uncapped, delta.chaos_res),
            hint: None,
        });
    }

    // Проверка требований по атрибутам (только если пользователь задал базовые атрибуты)
    let has_base_attrs = profile.config.base_str > 0.0
        || profile.config.base_dex > 0.0
        || profile.config.base_int > 0.0;
    if has_base_attrs {
        for (label, req, total) in [
            ("Сила", candidate.requirements.strength as f64, after.strength),
            ("Ловкость", candidate.requirements.dexterity as f64, after.dexterity),
            ("Интеллект", candidate.requirements.intelligence as f64, after.intelligence),
        ] {
            if req > total + 0.05 {
                alerts.push(GapAlert {
                    severity: AlertSeverity::Warning,
                    title: format!("Не хватает атрибута: {label}"),
                    detail: format!("Нужно {req:.0}, будет {total:.0} (не хватает {:.0}).", req - total),
                    hint: Some("Учти, что очки с дерева нужно указать в настройках базы.".into()),
                });
            }
        }
    }

    if delta.life >= 30.0 {
        alerts.push(GapAlert {
            severity: AlertSeverity::Positive,
            title: "Прибавка к здоровью".into(),
            detail: format!("+{:.0} к максимуму здоровья с экипировки.", delta.life),
            hint: None,
        });
    } else if delta.life <= -25.0 {
        alerts.push(GapAlert {
            severity: AlertSeverity::Warning,
            title: "Просадка по здоровью".into(),
            detail: format!("{:.0} к максимуму здоровья с экипировки.", delta.life),
            hint: None,
        });
    }

    if target_slot == GearSlot::Boots {
        if delta.movement_speed >= 5.0 {
            alerts.push(GapAlert {
                severity: AlertSeverity::Positive,
                title: "Быстрее бег".into(),
                detail: format!("Скорость передвижения: {:+.0}%.", delta.movement_speed),
                hint: None,
            });
        } else if delta.movement_speed <= -5.0 {
            alerts.push(GapAlert {
                severity: AlertSeverity::Warning,
                title: "Потеря скорости бега".into(),
                detail: format!("Скорость передвижения: {:+.0}%.", delta.movement_speed),
                hint: None,
            });
        }
    }

    // Взвешенный скор для честного вердикта «есть смысл надевать или нет».
    let ehp_score = delta.life * 1.4
        + delta.energy_shield * 0.8
        + (delta.armour + delta.evasion) * 0.12
        + delta.spirit * 1.8
        + delta.movement_speed * 2.5
        + delta.chaos_res * 1.2
        + (delta.fire_res + delta.cold_res + delta.lightning_res) * 0.4;

    let (verdict, verdict_summary) = if has_critical_res_gap && ehp_score > 15.0 {
        (
            GearVerdict::UpgradeWithGaps,
            "По защите лучше, но проседают резисты — проверь подсказки ниже.".into(),
        )
    } else if has_critical_res_gap {
        (
            GearVerdict::Downgrade,
            "Не стоит надевать без компенсации: падают стихийные резисты.".into(),
        )
    } else if ehp_score > 20.0 {
        (
            GearVerdict::Upgrade,
            "Хорошая замена: прибавка к защите и без просадок по резистам.".into(),
        )
    } else if ehp_score < -20.0 {
        (
            GearVerdict::Downgrade,
            "Слабее текущего предмета в этом слоте.".into(),
        )
    } else {
        (
            GearVerdict::Sidegrade,
            "Примерно равно текущему предмету — смотри по нужным статам.".into(),
        )
    };

    GearSwapEvaluation {
        slot: target_slot,
        before,
        after,
        delta,
        alerts,
        verdict,
        verdict_summary,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ru_body_armour_and_all_res() {
        let sample = "\
Класс предмета: Нательные доспехи
Редкость: Редкий
Страж Железа
Латы
--------
Качество: +20% (augmented)
Броня: 420 (augmented)
--------
Требуется: Уровень 55, 92 Сил
--------
Гнёзда: S S
--------
Уровень предмета: 60
--------
+85(70-89) к максимуму здоровья
+32(28-35)% к сопротивлению огню
+14% к сопротивлению всем стихиям
+20 к силе
";
        let item = parse_poe2_gear(sample).expect("should parse RU chest armour");
        assert_eq!(item.slot, GearSlot::BodyArmour);
        assert!((item.armour - 420.0).abs() < 1e-6);
        assert!((item.life - 85.0).abs() < 1e-6);
        assert!((item.fire_res - 46.0).abs() < 1e-6);
        assert!((item.cold_res - 14.0).abs() < 1e-6);
        assert!((item.lightning_res - 14.0).abs() < 1e-6);
        assert!((item.strength - 20.0).abs() < 1e-6);
        assert_eq!(item.requirements.level, 55);
        assert_eq!(item.requirements.strength, 92);
        assert_eq!(item.sockets, 2);
        assert_eq!(item.empty_sockets, 2);
    }

    #[test]
    fn parses_en_ring_with_dual_res_and_chaos() {
        let sample = "\
Item Class: Rings
Rarity: Rare
Storm Loop
Ruby Ring
--------
Requirements:
Level: 48
--------
+24% to Fire Resistance (implicit)
--------
+62 to maximum Life
+28% to Cold and Lightning Resistances
+18% to Chaos Resistance
+12 to all Attributes
";
        let item = parse_poe2_gear(sample).expect("should parse EN ring");
        assert_eq!(item.slot, GearSlot::Ring1);
        assert!((item.life - 62.0).abs() < 1e-6);
        assert!((item.fire_res - 24.0).abs() < 1e-6);
        assert!((item.cold_res - 28.0).abs() < 1e-6);
        assert!((item.lightning_res - 28.0).abs() < 1e-6);
        assert!((item.chaos_res - 18.0).abs() < 1e-6);
        assert!((item.strength - 12.0).abs() < 1e-6);
        assert!((item.dexterity - 12.0).abs() < 1e-6);
        assert!((item.intelligence - 12.0).abs() < 1e-6);
    }

    #[test]
    fn evaluates_swap_with_fire_res_gap_and_rune_hint() {
        let old_chest = GearItem {
            name: "Старый доспех".into(),
            base_type: "Латы".into(),
            item_class: "Нательные доспехи".into(),
            slot: GearSlot::BodyArmour,
            rarity: Rarity::Rare,
            item_level: Some(60),
            quality: 0,
            sockets: 2,
            empty_sockets: 0,
            corrupted: false,
            requirements: ItemRequirements::default(),
            armour: 300.0,
            evasion: 0.0,
            energy_shield: 0.0,
            block_chance: 0.0,
            life: 40.0,
            mana: 0.0,
            spirit: 0.0,
            fire_res: 40.0,
            cold_res: 30.0,
            lightning_res: 30.0,
            chaos_res: 0.0,
            movement_speed: 0.0,
            strength: 0.0,
            dexterity: 0.0,
            intelligence: 0.0,
            rarity_find: 0.0,
            mods: vec![],
            raw_text: None,
        };

        let mut new_chest = old_chest.clone();
        new_chest.name = "Новый доспех".into();
        new_chest.armour = 550.0;
        new_chest.life = 120.0;
        new_chest.fire_res = 20.0; // -20% огня
        new_chest.empty_sockets = 2;

        let mut profile = CharacterProfile::default();
        profile.config.base_fire_res = 95.0; // чтобы с old_chest было ровно 75% (95 - 60 + 40 = 75)
        profile.config.base_cold_res = 105.0;
        profile.config.base_lightning_res = 105.0;
        profile.slots.insert(GearSlot::BodyArmour, old_chest);

        let eval = evaluate_gear_swap(&profile, GearSlot::BodyArmour, &new_chest);
        assert_eq!(eval.verdict, GearVerdict::UpgradeWithGaps);
        assert!((eval.after.fire_res_uncapped - 55.0).abs() < 1e-6);
        assert!((eval.after.fire_gap - 20.0).abs() < 1e-6);
        assert!(eval.alerts.iter().any(|a| {
            a.severity == AlertSeverity::Critical
                && a.title.contains("Огонь")
                && a.hint.as_deref().unwrap_or("").contains("Руна пустыни")
        }));
    }
}
