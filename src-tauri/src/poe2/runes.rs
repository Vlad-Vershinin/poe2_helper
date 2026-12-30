use super::models::{ArmorRuneSpec, DamageRange, SocketableSpec};

/// Полный каталог рун и ключевых ядер души для боевого оружия в PoE2
/// (все тиры: Малая / Обычная / Большая / Идеальная + утилити-руны).
pub fn get_rune_catalog() -> Vec<SocketableSpec> {
    vec![
        SocketableSpec {
            id: "empty".into(),
            label: "Пустое гнездо".into(),
            ..SocketableSpec::default()
        },
        // --- Железные руны (+% локального физического урона) ---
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
        // --- Закалённые руны (плоский физический урон) ---
        SocketableSpec {
            id: "lesser_tempered".into(),
            label: "Малая закалённая руна (+3–4 физ.)".into(),
            flat_phys: DamageRange::new(3.0, 4.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "tempered".into(),
            label: "Закалённая руна (+6–9 физ.)".into(),
            flat_phys: DamageRange::new(6.0, 9.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_tempered".into(),
            label: "Большая закалённая руна (+9–12 физ.)".into(),
            flat_phys: DamageRange::new(9.0, 12.0),
            ..SocketableSpec::default()
        },
        // --- Руны пустыни (плоский урон огнём) ---
        SocketableSpec {
            id: "lesser_desert".into(),
            label: "Малая руна пустыни (+4–6 огонь)".into(),
            flat_fire: DamageRange::new(4.0, 6.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "desert".into(),
            label: "Руна пустыни (+7–11 огонь)".into(),
            flat_fire: DamageRange::new(7.0, 11.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_desert".into(),
            label: "Большая руна пустыни (+13–16 огонь)".into(),
            flat_fire: DamageRange::new(13.0, 16.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "perfect_desert".into(),
            label: "Идеальная руна пустыни (+17–20 огонь)".into(),
            flat_fire: DamageRange::new(17.0, 20.0),
            ..SocketableSpec::default()
        },
        // --- Ледниковые руны (плоский урон холодом) ---
        SocketableSpec {
            id: "lesser_glacial".into(),
            label: "Малая ледниковая руна (+3–5 холод)".into(),
            flat_cold: DamageRange::new(3.0, 5.0),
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
            id: "perfect_glacial".into(),
            label: "Идеальная ледниковая руна (+16–20 холод)".into(),
            flat_cold: DamageRange::new(16.0, 20.0),
            ..SocketableSpec::default()
        },
        // --- Руны шторма (плоский урон молнией) ---
        SocketableSpec {
            id: "lesser_storm".into(),
            label: "Малая руна шторма (+1–10 молния)".into(),
            flat_lightning: DamageRange::new(1.0, 10.0),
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
        SocketableSpec {
            id: "perfect_storm".into(),
            label: "Идеальная руна шторма (+1–40 молния)".into(),
            flat_lightning: DamageRange::new(1.0, 40.0),
            ..SocketableSpec::default()
        },
        // --- Скорость атаки и хаос (спецруны и ядра души) ---
        SocketableSpec {
            id: "soul_core_quipolatl".into(),
            label: "Ядро души Киполатля (+5% скор. атаки)".into(),
            inc_aps_pct: 5.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_alacrity".into(),
            label: "Большая руна проворства (+8% скор. умений)".into(),
            inc_aps_pct: 8.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "soul_core_foulness".into(),
            label: "Ядро души Ситкуалотля (+19–29 хаос)".into(),
            flat_chaos: DamageRange::new(19.0, 29.0),
            ..SocketableSpec::default()
        },
        // --- Утилити и атрибутные руны (не меняют прямой DPS, но занимают гнездо) ---
        SocketableSpec {
            id: "body_weapon".into(),
            label: "Руна тела (похищение ХП)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "mind_weapon".into(),
            label: "Руна разума (похищение маны)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "rebirth_weapon".into(),
            label: "Руна возрождения (ХП за убийство)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "inspiration_weapon".into(),
            label: "Руна вдохновения (мана / стоимость)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "vision_weapon".into(),
            label: "Руна зрения (меткость)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "stone_weapon".into(),
            label: "Каменная руна (накопление оглушения)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "robust_weapon".into(),
            label: "Руна стойкости (+сила)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "adept_weapon".into(),
            label: "Руна искусности (+ловкость)".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "resolve_weapon".into(),
            label: "Руна решимости (+интеллект)".into(),
            ..SocketableSpec::default()
        },
    ]
}

/// Полный каталог рун и ядер души для брони и бижутерии в PoE2.
pub fn get_armor_rune_catalog() -> Vec<ArmorRuneSpec> {
    vec![
        ArmorRuneSpec {
            id: "empty".into(),
            label: "Пустое гнездо".into(),
            ..ArmorRuneSpec::default()
        },
        // --- Сопротивление огню (Руны пустыни) ---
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
            label: "Руна пустыни (+14% огня)".into(),
            fire_res: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_desert_armor_18".into(),
            label: "Большая руна пустыни (+18% огня)".into(),
            fire_res: 18.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "perfect_desert_armor".into(),
            label: "Идеальная руна пустыни (+22% огня)".into(),
            fire_res: 22.0,
            ..ArmorRuneSpec::default()
        },
        // --- Сопротивление холоду (Ледниковые руны) ---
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
            label: "Ледниковая руна (+14% холода)".into(),
            cold_res: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_glacial_armor_18".into(),
            label: "Большая ледниковая руна (+18% холода)".into(),
            cold_res: 18.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "perfect_glacial_armor".into(),
            label: "Идеальная ледниковая руна (+22% холода)".into(),
            cold_res: 22.0,
            ..ArmorRuneSpec::default()
        },
        // --- Сопротивление молнии (Руны шторма) ---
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
            label: "Руна шторма (+14% молнии)".into(),
            lightning_res: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_storm_armor_18".into(),
            label: "Большая руна шторма (+18% молнии)".into(),
            lightning_res: 18.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "perfect_storm_armor".into(),
            label: "Идеальная руна шторма (+22% молнии)".into(),
            lightning_res: 22.0,
            ..ArmorRuneSpec::default()
        },
        // --- Все стихии и Хаос (Ядра души) ---
        ArmorRuneSpec {
            id: "soul_core_citaqualotl".into(),
            label: "Ядро души Ситкуалотля (+6% ко всем стихиям)".into(),
            fire_res: 6.0,
            cold_res: 6.0,
            lightning_res: 6.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "chaos_core".into(),
            label: "Ядро души Такати (+7% хаоса)".into(),
            chaos_res: 7.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "soul_core_tacati_13".into(),
            label: "Ядро души Такати (+13% хаоса)".into(),
            chaos_res: 13.0,
            ..ArmorRuneSpec::default()
        },
        // --- Защита (Железные руны) ---
        ArmorRuneSpec {
            id: "lesser_iron_armor".into(),
            label: "Малая железная руна (+14% защиты)".into(),
            inc_defense_pct: 14.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "iron_armor_16".into(),
            label: "Железная руна (+16% защиты)".into(),
            inc_defense_pct: 16.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_iron_armor".into(),
            label: "Большая железная руна (+18% защиты)".into(),
            inc_defense_pct: 18.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "iron_armor".into(),
            label: "Идеальная железная руна (+20% защиты)".into(),
            inc_defense_pct: 20.0,
            ..ArmorRuneSpec::default()
        },
        // --- Здоровье (Руны тела) ---
        ArmorRuneSpec {
            id: "lesser_body_armor".into(),
            label: "Малая руна тела (+20 ХП)".into(),
            flat_life: 20.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "body_armor".into(),
            label: "Руна тела (+25 ХП)".into(),
            flat_life: 25.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "body_armor_60".into(),
            label: "Руна тела (+60 ХП)".into(),
            flat_life: 60.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_body_armor".into(),
            label: "Большая руна тела (+75 ХП)".into(),
            flat_life: 75.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "perfect_body_armor".into(),
            label: "Идеальная руна тела (+90 ХП)".into(),
            flat_life: 90.0,
            ..ArmorRuneSpec::default()
        },
        // --- Мана (Руны разума) ---
        ArmorRuneSpec {
            id: "lesser_mind_armor".into(),
            label: "Малая руна разума (+20 маны)".into(),
            flat_mana: 20.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "mind_armor".into(),
            label: "Руна разума (+25 маны)".into(),
            flat_mana: 25.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "mind_armor_30".into(),
            label: "Руна разума (+30 маны)".into(),
            flat_mana: 30.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_mind_armor".into(),
            label: "Большая руна разума (+40 маны)".into(),
            flat_mana: 40.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "perfect_mind_armor".into(),
            label: "Идеальная руна разума (+50 маны)".into(),
            flat_mana: 50.0,
            ..ArmorRuneSpec::default()
        },
        // --- Атрибуты (Стойкость / Искусность / Решимость) ---
        ArmorRuneSpec {
            id: "lesser_robust_armor".into(),
            label: "Малая руна стойкости (+6 силы)".into(),
            strength: 6.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "robust_armor".into(),
            label: "Руна стойкости (+9 силы)".into(),
            strength: 9.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_robust_armor".into(),
            label: "Большая руна стойкости (+12 силы)".into(),
            strength: 12.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "lesser_adept_armor".into(),
            label: "Малая руна искусности (+6 ловкости)".into(),
            dexterity: 6.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "adept_armor".into(),
            label: "Руна искусности (+9 ловкости)".into(),
            dexterity: 9.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_adept_armor".into(),
            label: "Большая руна искусности (+12 ловкости)".into(),
            dexterity: 12.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "lesser_resolve_armor".into(),
            label: "Малая руна решимости (+6 интеллекта)".into(),
            intelligence: 6.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "resolve_armor".into(),
            label: "Руна решимости (+9 интеллекта)".into(),
            intelligence: 9.0,
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "greater_resolve_armor".into(),
            label: "Большая руна решимости (+12 интеллекта)".into(),
            intelligence: 12.0,
            ..ArmorRuneSpec::default()
        },
        // --- Прочие руны брони (утилити) ---
        ArmorRuneSpec {
            id: "rebirth_armor".into(),
            label: "Руна возрождения (регенерация ХП)".into(),
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "inspiration_armor".into(),
            label: "Руна вдохновения (регенерация маны)".into(),
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "vision_armor".into(),
            label: "Руна зрения (заряды флаконов)".into(),
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "stone_armor".into(),
            label: "Каменная руна (порог оглушения)".into(),
            ..ArmorRuneSpec::default()
        },
        ArmorRuneSpec {
            id: "tempered_armor".into(),
            label: "Закалённая руна (шипы)".into(),
            ..ArmorRuneSpec::default()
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
        assert!(catalog.len() >= 30);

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
        let storm = catalog.iter().find(|r| r.id == "perfect_storm").unwrap();
        assert_eq!(storm.flat_lightning, DamageRange::new(1.0, 40.0));
        let tempered = catalog.iter().find(|r| r.id == "greater_tempered").unwrap();
        assert_eq!(tempered.flat_phys, DamageRange::new(9.0, 12.0));

        let armor_catalog = get_armor_rune_catalog();
        assert!(armor_catalog.len() >= 40);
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
