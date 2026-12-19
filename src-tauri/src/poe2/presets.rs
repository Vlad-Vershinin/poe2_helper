use super::models::{DamageRange, SamplePreset, SocketableSpec};

/// Каталог рун для Martial Weapons в PoE2 (используется в симуляторе апгрейдов).
pub fn get_rune_catalog() -> Vec<SocketableSpec> {
    vec![
        SocketableSpec {
            id: "empty".into(),
            label: "Пустой сокет".into(),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "lesser_iron".into(),
            label: "Lesser Iron Rune (+14% Phys)".into(),
            inc_phys_pct: 14.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "iron".into(),
            label: "Iron Rune (+16% Phys)".into(),
            inc_phys_pct: 16.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_iron".into(),
            label: "Greater Iron Rune (+18% Phys)".into(),
            inc_phys_pct: 18.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "perfect_iron".into(),
            label: "Perfect Iron Rune (+20% Phys)".into(),
            inc_phys_pct: 20.0,
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "desert".into(),
            label: "Desert Rune (+7–11 Fire)".into(),
            flat_fire: DamageRange::new(7.0, 11.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "glacial".into(),
            label: "Glacial Rune (+6–10 Cold)".into(),
            flat_cold: DamageRange::new(6.0, 10.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_glacial".into(),
            label: "Greater Glacial Rune (+9–15 Cold)".into(),
            flat_cold: DamageRange::new(9.0, 15.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "storm".into(),
            label: "Storm Rune (+1–20 Lightning)".into(),
            flat_lightning: DamageRange::new(1.0, 20.0),
            ..SocketableSpec::default()
        },
        SocketableSpec {
            id: "greater_storm".into(),
            label: "Greater Storm Rune (+1–30 Lightning)".into(),
            flat_lightning: DamageRange::new(1.0, 30.0),
            ..SocketableSpec::default()
        },
    ]
}

/// 4 реалистичных примера предметов PoE2 для тестирования и быстрого старта.
pub fn get_sample_presets() -> Vec<SamplePreset> {
    vec![
        SamplePreset {
            id: "phys_quarterstaff".into(),
            label: "Rare Quarterstaff (Phys, Q0)".into(),
            description: "Чистый физ. посох без качества с 2 пустыми сокетами — идеально для симуляции Q20 + 2× Iron Rune.".into(),
            raw_text: "\
Item Class: Quarterstaves
Rarity: Rare
Apocalypse Etcher
Advanced Gothic Quarterstaff
--------
Physical Damage: 124-268 (augmented)
Critical Hit Chance: 11.50%
Attacks per Second: 1.54 (augmented)
--------
Requirements:
Level: 65
Dex: 84
Int: 84
--------
Sockets: S S
--------
Item Level: 79
--------
112% increased Physical Damage
Adds 24 to 42 Physical Damage
10% increased Attack Speed
+28 to Dexterity
+1.5% to Critical Hit Chance".into(),
        },
        SamplePreset {
            id: "tri_ele_bow".into(),
            label: "Dualstring Bow (Tri-Ele, Ctrl+Alt+C)".into(),
            description: "Лук с 3 стихиями и вставленной руной в расширенном формате Ctrl+Alt+C.".into(),
            raw_text: "\
Item Class: Bows
Rarity: Rare
Gale Horizon
Expert Dualstring Bow
--------
Quality: +20% (augmented)
Physical Damage: 58-106 (augmented)
Fire Damage: 46-78 (augmented)
Cold Damage: 34-62 (augmented)
Lightning Damage: 12-118 (augmented)
Elemental Damage: 46-78 (augmented), 34-62 (augmented), 12-118 (augmented)
Critical Hit Chance: 5.00%
Attacks per Second: 1.38 (augmented)
--------
Requirements:
Level: 72
Dex: 162
--------
Sockets: S S
--------
Item Level: 82
--------
{ Rune }
Adds 1 to 30 Lightning Damage (rune)
--------
{ Prefix Modifier \"Incinerating\" (Tier: 2) — Damage, Elemental, Fire }
Adds 46(42-51) to 78(71-85) Fire Damage
{ Prefix Modifier \"Glaciated\" (Tier: 3) — Damage, Elemental, Cold }
Adds 34 to 62 Cold Damage
{ Prefix Modifier \"Electrocution\" (Tier: 1) — Damage, Elemental, Lightning }
Adds 11 to 88 Lightning Damage
{ Suffix Modifier \"of Celebration\" (Tier: 2) — Attack, Speed }
15% increased Attack Speed".into(),
        },
        SamplePreset {
            id: "phys_chaos_crossbow".into(),
            label: "Crossbow (Phys + Chaos)".into(),
            description: "Арбалет с физическим и хаос-уроном для проверки расчёта cDPS.".into(),
            raw_text: "\
Item Class: Crossbows
Rarity: Rare
Blight Repeater
Dyad Crossbow
--------
Quality: +20% (augmented)
Physical Damage: 88-204 (augmented)
Chaos Damage: 32-58 (augmented)
Critical Hit Chance: 7.40%
Attacks per Second: 1.65 (augmented)
Reload Time: 0.75
--------
Requirements:
Level: 68
Str: 95
Dex: 95
--------
Sockets: S S
--------
Item Level: 80
--------
95% increased Physical Damage
Adds 18 to 31 Physical Damage
Adds 32 to 58 Chaos Damage
14% increased Attack Speed".into(),
        },
        SamplePreset {
            id: "ru_mace".into(),
            label: "Булава (RU клиент)".into(),
            description: "Пример скопированного предмета из русскоязычного клиента PoE2.".into(),
            raw_text: "\
Класс предмета: Двуручные булавы
Редкость: Редкий
Молот Пепла
Разрушительный молот
--------
Качество: +12% (augmented)
Физический урон: 185-315 (augmented)
Урон от огня: 42-84 (augmented)
Шанс критического удара: 5.50%
Атак в секунду: 1.18 (augmented)
--------
Требования:
Уровень: 70
Сила: 168
--------
Гнёзда: S S
--------
Уровень предмета: 78
--------
105% увеличение физического урона
Добавляет от 42 до 84 урона от огня
12% повышение скорости атаки".into(),
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::poe2::calculator::calculate_dps;
    use crate::poe2::parser::parse_poe2_weapon;

    #[test]
    fn all_sample_presets_parse_cleanly() {
        for preset in get_sample_presets() {
            let stats = parse_poe2_weapon(&preset.raw_text)
                .unwrap_or_else(|e| panic!("preset '{}' failed: {}", preset.id, e));
            let dps = calculate_dps(&stats);
            assert!(dps.total_dps > 0.0, "preset '{}' had 0 DPS", preset.id);
            if preset.id == "tri_ele_bow" {
                assert!(
                    stats.elemental_untyped.is_zero(),
                    "tri_ele_bow should not double-count Elemental Damage summary"
                );
                assert_eq!(stats.detected_runes.len(), 1);
            }
        }
    }
}

