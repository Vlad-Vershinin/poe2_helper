use serde_json::{json, Map, Value};

use super::gear::GearItem;
use super::models::{DpsBreakdown, Rarity, WeaponStats};

/// Определяет категорию предмета для официального поиска `pathofexile.com/trade2`.
pub fn trade_category_for_class(item_class: &str) -> Option<&'static str> {
    let lower = item_class.trim().to_lowercase();
    if lower.contains("bow") || lower.contains("лук") {
        if lower.contains("crossbow") || lower.contains("арбалет") {
            Some("weapon.crossbow")
        } else {
            Some("weapon.bow")
        }
    } else if lower.contains("crossbow") || lower.contains("арбалет") {
        Some("weapon.crossbow")
    } else if lower.contains("quarterst") || lower.contains("боевой посох") || lower.contains("боевые посох") {
        Some("weapon.warstaff")
    } else if lower.contains("staff") || lower.contains("staves") || lower.contains("посох") {
        Some("weapon.staff")
    } else if lower.contains("wand") || lower.contains("жезл") {
        Some("weapon.wand")
    } else if lower.contains("sceptre") || lower.contains("скипетр") {
        Some("weapon.sceptre")
    } else if lower.contains("two hand mace") || lower.contains("двуручные булав") {
        Some("weapon.twomace")
    } else if lower.contains("mace") || lower.contains("булав") {
        Some("weapon.onemace")
    } else if lower.contains("two hand sword") || lower.contains("двуручные меч") {
        Some("weapon.twosword")
    } else if lower.contains("sword") || lower.contains("меч") {
        Some("weapon.onesword")
    } else if lower.contains("two hand axe") || lower.contains("двуручные топор") {
        Some("weapon.twoaxe")
    } else if lower.contains("axe") || lower.contains("топор") {
        Some("weapon.oneaxe")
    } else if lower.contains("spear") || lower.contains("копь") {
        Some("weapon.spear")
    } else if lower.contains("claw") || lower.contains("когт") {
        Some("weapon.claw")
    } else if lower.contains("dagger") || lower.contains("кинжал") {
        Some("weapon.dagger")
    } else if lower.contains("helmet") || lower.contains("шлем") {
        Some("armour.helmet")
    } else if lower.contains("body armour") || lower.contains("body armor") || lower.contains("доспех") {
        Some("armour.chest")
    } else if lower.contains("glove") || lower.contains("перчат") || lower.contains("рукавиц") {
        Some("armour.gloves")
    } else if lower.contains("boot") || lower.contains("обув") || lower.contains("сапог") || lower.contains("ботин") {
        Some("armour.boots")
    } else if lower.contains("shield") || lower.contains("щит") || lower.contains("buckler") || lower.contains("баклер") {
        Some("armour.shield")
    } else if lower.contains("foci") || lower == "focus" || lower.contains("фокус") {
        Some("armour.focus")
    } else if lower.contains("quiver") || lower.contains("колчан") {
        Some("armour.quiver")
    } else if lower.contains("belt") || lower.contains("пояс") {
        Some("accessory.belt")
    } else if lower.contains("amulet") || lower.contains("амулет") {
        Some("accessory.amulet")
    } else if lower.contains("ring") || lower.contains("кольц") {
        Some("accessory.ring")
    } else {
        None
    }
}

fn rarity_option(rarity: Rarity) -> Option<&'static str> {
    match rarity {
        Rarity::Normal => Some("normal"),
        Rarity::Magic => Some("magic"),
        Rarity::Rare => Some("rare"),
        Rarity::Unique => Some("unique"),
        Rarity::Unknown => None,
    }
}

/// Простой RFC 3986 percent-encoder (без лишних зависимостей в Cargo.toml).
pub fn encode_uri_component(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for &b in input.as_bytes() {
        let is_unreserved = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~');
        if is_unreserved {
            out.push(b as char);
        } else {
            out.push('%');
            out.push(hex_upper(b >> 4));
            out.push(hex_upper(b & 0x0f));
        }
    }
    out
}

fn hex_upper(nibble: u8) -> char {
    match nibble {
        0..=9 => (b'0' + nibble) as char,
        10..=15 => (b'A' + (nibble - 10)) as char,
        _ => '0',
    }
}

fn format_trade_url(league: &str, ru_site: bool, payload: &Value) -> String {
    let host = if ru_site {
        "https://ru.pathofexile.com"
    } else {
        "https://www.pathofexile.com"
    };
    let clean_league = if league.trim().is_empty() {
        "Standard"
    } else {
        league.trim()
    };
    let query_json = serde_json::to_string(payload).unwrap_or_else(|_| "{}".into());
    format!(
        "{}/trade2/search/poe2/{}?q={}",
        host,
        encode_uri_component(clean_league),
        encode_uri_component(&query_json)
    )
}

/// Формирует ссылку на официальный `trade2` для оценки оружия по DPS / категории.
pub fn build_weapon_trade_url(
    stats: &WeaponStats,
    dps: &DpsBreakdown,
    league: &str,
    ru_site: bool,
) -> String {
    let mut type_filters = Map::new();
    if let Some(cat) = trade_category_for_class(&stats.item_class) {
        type_filters.insert("category".into(), json!({ "option": cat }));
    }
    if stats.rarity == Rarity::Unique {
        type_filters.insert("rarity".into(), json!({ "option": "unique" }));
    } else if let Some(r) = rarity_option(stats.rarity) {
        type_filters.insert("rarity".into(), json!({ "option": r }));
    }

    let mut equip_filters = Map::new();
    // Берём ~85% от текущего DPS, чтобы сразу видеть ближайшие аналоги на рынке.
    if stats.rarity != Rarity::Unique {
        if dps.total_dps >= 20.0 {
            equip_filters.insert(
                "dps".into(),
                json!({ "min": (dps.total_dps * 0.85).floor() as i64 }),
            );
        }
        if dps.phys_dps >= dps.ele_dps * 1.2 && dps.phys_dps >= 20.0 {
            equip_filters.insert(
                "pdps".into(),
                json!({ "min": (dps.phys_dps * 0.85).floor() as i64 }),
            );
        } else if dps.ele_dps >= dps.phys_dps * 1.2 && dps.ele_dps >= 20.0 {
            equip_filters.insert(
                "edps".into(),
                json!({ "min": (dps.ele_dps * 0.85).floor() as i64 }),
            );
        }
        if stats.crit_chance >= 7.0 {
            equip_filters.insert(
                "crit".into(),
                json!({ "min": ((stats.crit_chance * 0.9) * 10.0).floor() / 10.0 }),
            );
        }
    }

    let mut filters = Map::new();
    if !type_filters.is_empty() {
        filters.insert("type_filters".into(), json!({ "filters": type_filters }));
    }
    if !equip_filters.is_empty() {
        filters.insert(
            "equipment_filters".into(),
            json!({ "filters": equip_filters }),
        );
    }

    let mut query = Map::new();
    query.insert("status".into(), json!({ "option": "online" }));
    if stats.rarity == Rarity::Unique && !stats.name.trim().is_empty() {
        query.insert("name".into(), json!(stats.name.trim()));
    }
    query.insert("filters".into(), Value::Object(filters));

    let payload = json!({
        "query": query,
        "sort": { "price": "asc" }
    });
    format_trade_url(league, ru_site, &payload)
}

/// Формирует ссылку на официальный `trade2` для оценки брони / бижутерии / колчана.
pub fn build_gear_trade_url(item: &GearItem, league: &str, ru_site: bool) -> String {
    let mut type_filters = Map::new();
    if let Some(cat) = trade_category_for_class(&item.item_class) {
        type_filters.insert("category".into(), json!({ "option": cat }));
    }
    if let Some(r) = rarity_option(item.rarity) {
        type_filters.insert("rarity".into(), json!({ "option": r }));
    }

    let mut equip_filters = Map::new();
    if item.rarity != Rarity::Unique {
        if item.armour >= 30.0 {
            equip_filters.insert(
                "ar".into(),
                json!({ "min": (item.armour * 0.85).floor() as i64 }),
            );
        }
        if item.evasion >= 30.0 {
            equip_filters.insert(
                "ev".into(),
                json!({ "min": (item.evasion * 0.85).floor() as i64 }),
            );
        }
        if item.energy_shield >= 20.0 {
            equip_filters.insert(
                "es".into(),
                json!({ "min": (item.energy_shield * 0.85).floor() as i64 }),
            );
        }
    }

    let mut filters = Map::new();
    if !type_filters.is_empty() {
        filters.insert("type_filters".into(), json!({ "filters": type_filters }));
    }
    if !equip_filters.is_empty() {
        filters.insert(
            "equipment_filters".into(),
            json!({ "filters": equip_filters }),
        );
    }

    let mut query = Map::new();
    query.insert("status".into(), json!({ "option": "online" }));
    if item.rarity == Rarity::Unique && !item.name.trim().is_empty() {
        query.insert("name".into(), json!(item.name.trim()));
    }
    query.insert("filters".into(), Value::Object(filters));

    let payload = json!({
        "query": query,
        "sort": { "price": "asc" }
    });
    format_trade_url(league, ru_site, &payload)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::poe2::models::DamageRange;

    #[test]
    fn builds_valid_weapon_trade2_url_with_equipment_filters() {
        let weapon = WeaponStats {
            item_class: "Луки".into(),
            rarity: Rarity::Rare,
            physical: DamageRange::new(80.0, 140.0),
            attacks_per_second: 1.4,
            crit_chance: 8.5,
            ..WeaponStats::default()
        };
        let dps = DpsBreakdown {
            total_dps: 200.0,
            phys_dps: 180.0,
            ele_dps: 20.0,
            ..DpsBreakdown::default()
        };
        let url = build_weapon_trade_url(&weapon, &dps, "Standard", true);
        assert!(url.starts_with("https://ru.pathofexile.com/trade2/search/poe2/Standard?q="));
        assert!(url.contains("weapon.bow"));
        assert!(url.contains("equipment_filters"));
        assert!(url.contains("pdps"));
    }

    #[test]
    fn encodes_unique_and_non_ru_site() {
        let gear = GearItem {
            name: "Goldrim".into(),
            base_type: "Leather Cap".into(),
            item_class: "Helmets".into(),
            slot: super::super::gear::GearSlot::Helmet,
            rarity: Rarity::Unique,
            item_level: Some(40),
            quality: 0,
            sockets: 0,
            empty_sockets: 0,
            corrupted: false,
            requirements: Default::default(),
            armour: 0.0,
            evasion: 0.0,
            energy_shield: 0.0,
            block_chance: 0.0,
            life: 0.0,
            mana: 0.0,
            spirit: 0.0,
            fire_res: 35.0,
            cold_res: 35.0,
            lightning_res: 35.0,
            chaos_res: 0.0,
            movement_speed: 0.0,
            strength: 0.0,
            dexterity: 0.0,
            intelligence: 0.0,
            rarity_find: 0.0,
            affixes: Default::default(),
            added_phys: DamageRange::zero(),
            added_fire: DamageRange::zero(),
            added_cold: DamageRange::zero(),
            added_lightning: DamageRange::zero(),
            added_chaos: DamageRange::zero(),
            inc_attack_speed_pct: 0.0,
            inc_crit_chance_pct: 0.0,
            crit_damage_bonus_pct: 0.0,
            proj_skill_levels: 0,
            mods: vec![],
            raw_text: None,
        };
        let url = build_gear_trade_url(&gear, "Dawn of the Hunt", false);
        assert!(url.starts_with("https://www.pathofexile.com/trade2/search/poe2/Dawn%20of%20the%20Hunt?q="));
        assert!(url.contains("Goldrim"));
    }
}
