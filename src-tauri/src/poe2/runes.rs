use super::models::{ArmorRuneSpec, DamageRange, SocketableSpec};

/// Каталог рун для боевого оружия в PoE2 (используется в симуляторе апгрейдов).
pub fn get_rune_catalog() -> Vec<SocketableSpec> {
    vec![
        SocketableSpec {
            id: "empty".into(),
            label: "Пустое гнездо".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "lesser_iron".into(),
            label: "Малая железная руна (+14% физ.)".into(),
            inc_phys_pct: 14.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "iron".into(),
            label: "Железная руна (+16% физ.)".into(),
            inc_phys_pct: 16.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_iron".into(),
            label: "Большая железная руна (+18% физ.)".into(),
            inc_phys_pct: 18.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "perfect_iron".into(),
            label: "Идеальная железная руна (+20% физ.)".into(),
            inc_phys_pct: 20.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "desert".into(),
            label: "Руна пустыни (+7–11 огонь)".into(),
            flat_fire: DamageRange::new(7.0, 11.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "glacial".into(),
            label: "Ледниковая руна (+6–10 холод)".into(),
            flat_cold: DamageRange::new(6.0, 10.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_glacial".into(),
            label: "Большая ледниковая руна (+9–15 холод)".into(),
            flat_cold: DamageRange::new(9.0, 15.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "storm".into(),
            label: "Руна шторма (+1–20 молния)".into(),
            flat_lightning: DamageRange::new(1.0, 20.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_storm".into(),
            label: "Большая руна шторма (+1–30 молния)".into(),
            flat_lightning: DamageRange::new(1.0, 30.0),
            ..SocketableSpec::default()
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn rune_catalog_is_valid_and_localized() {
        let catalog = get_rune_catalog();
        assert_eq!(catalog.len(), 10);

        let mut ids = HashSet::new();
        for rune in &catalog {
            assert!(ids.insert(rune.id.as_str()), "duplicate rune id: {}", rune.id);
            assert!(
                rune.label.chars().any(|c| ('\u{0400}'..='\u{04FF}').contains(&c)),
                "rune label must contain Cyrillic: {}",
                rune.label
            );
        }

        let perfect = catalog.iter().find(|r| r.id == "perfect_iron").unwrap();
        assert!((perfect.inc_phys_pct - 20.0).abs() < 1e-6);
        let storm = catalog.iter().find(|r| r.id == "greater_storm").unwrap();
        assert_eq!(storm.flat_lightning, DamageRange::new(1.0, 30.0));

        let armor_catalog = get_armor_rune_catalog();
        assert_eq!(armor_catalog.len(), 14);
        let mut armor_ids = HashSet::new();
        for rune in &armor_catalog {
            assert!(
                armor_ids.insert(rune.id.as_str()),
                "duplicate armor rune id: {}",
                rune.id
            );
            assert!(
                rune.label.chars().any(|c| ('\u{0400}'..='\u{04FF}').contains(&c)),
                "armor rune label must contain Cyrillic: {}",
                rune.label
            );
        }
    }
}

/// Каталог рун и ядер души для брони и бижутерии (тиры +10% / +12% / +14%).
pub fn get_armor_rune_catalog() -> Vec<ArmorRuneSpec> {
    vec![
        ArmorRuneSpec {
            id: "empty".into(),
            label: "Пустое гнездо".into(),
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "lesser_desert_armor".into(),
            label: "Малая руна пустыни (+10% огня)".into(),
            fire_res: 10.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "desert_armor".into(),
            label: "Руна пустыни (+12% огня)".into(),
            fire_res: 12.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_desert_armor".into(),
            label: "Большая руна пустыни (+14% огня)".into(),
            fire_res: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "lesser_glacial_armor".into(),
            label: "Малая ледниковая руна (+10% холода)".into(),
            cold_res: 10.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "glacial_armor".into(),
            label: "Ледниковая руна (+12% холода)".into(),
            cold_res: 12.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_glacial_armor".into(),
            label: "Большая ледниковая руна (+14% холода)".into(),
            cold_res: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "lesser_storm_armor".into(),
            label: "Малая руна шторма (+10% молнии)".into(),
            lightning_res: 10.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "storm_armor".into(),
            label: "Руна шторма (+12% молнии)".into(),
            lightning_res: 12.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_storm_armor".into(),
            label: "Большая руна шторма (+14% молнии)".into(),
            lightning_res: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "iron_armor".into(),
            label: "Железная руна (+20% защиты)".into(),
            inc_defense_pct: 20.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "body_armor".into(),
            label: "Руна тела (+25 ХП)".into(),
            flat_life: 25.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "mind_armor".into(),
            label: "Руна разума (+25 маны)".into(),
            flat_mana: 25.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "chaos_core".into(),
            label: "Ядро души (+7% хаоса)".into(),
            chaos_res: 7.0,
            ..ArmorRuneSpec::default()
        },
    ]
}
