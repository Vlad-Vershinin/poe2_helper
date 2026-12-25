use serde::{Deserialize, Serialize};

use super::calculator::pct_delta;
use super::models::{ComparisonVerdict, WeaponStats};

/// Стихия / тип урона заклинания в Path of Exile 2.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum SpellElement {
    #[default]
    Cold,
    Fire,
    Lightning,
    Chaos,
    Physical,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellCatalogEntry {
    pub id: String,
    pub label: String,
    pub element: SpellElement,
    pub role: String,
    pub base_cast_time: f64,
    pub base_crit: f64,
    pub base_hit_lvl1: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellDpsInput {
    pub spell_id: String,
    #[serde(default)]
    pub element: SpellElement,
    pub gem_level: u32,
    pub tree_inc_damage_pct: f64,
    pub tree_cast_speed_pct: f64,
    pub tree_crit_chance_pct: f64,
    pub tree_crit_bonus_pct: f64,
    pub extra_spell_levels: u32,
    pub custom_base_hit: f64,
    pub custom_cast_time: f64,
    pub custom_crit_chance: f64,
}

impl Default for SpellDpsInput {
    fn default() -> Self {
        Self {
            spell_id: "frostbolt".into(),
            element: SpellElement::Cold,
            gem_level: 12,
            tree_inc_damage_pct: 100.0,
            tree_cast_speed_pct: 15.0,
            tree_crit_chance_pct: 0.0,
            tree_crit_bonus_pct: 0.0,
            extra_spell_levels: 0,
            custom_base_hit: 150.0,
            custom_cast_time: 0.85,
            custom_crit_chance: 9.0,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellDpsResult {
    pub spell_label: String,
    pub element: SpellElement,
    pub effective_gem_level: u32,
    pub total_dps: f64,
    pub hit_dps_no_crit: f64,
    pub avg_hit: f64,
    pub casts_per_second: f64,
    pub crit_chance: f64,
    pub crit_damage_bonus_pct: f64,
    pub phys_dps: f64,
    pub fire_dps: f64,
    pub cold_dps: f64,
    pub lightning_dps: f64,
    pub chaos_dps: f64,
    pub weapon_applied_levels: u32,
    pub weapon_applied_inc_dmg_pct: f64,
    pub weapon_extra_dmg_pct: f64,
    pub weapon_cast_speed_pct: f64,
    pub weapon_dps_gain_pct: f64,
    pub ignored_mod_notes: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellWeaponComparison {
    pub current: SpellDpsResult,
    pub candidate: SpellDpsResult,
    pub delta_dps: f64,
    pub delta_dps_pct: f64,
    pub delta_avg_hit: f64,
    pub delta_casts_per_sec: f64,
    pub delta_crit_chance: f64,
    pub delta_applied_levels: i32,
    pub delta_applied_inc_dmg_pct: f64,
    pub delta_extra_dmg_pct: f64,
    pub delta_mana: f64,
    pub verdict: ComparisonVerdict,
}

struct SpellBaseProfile {
    id: &'static str,
    label: &'static str,
    element: SpellElement,
    role: &'static str,
    base_cast_time: f64,
    base_crit: f64,
    base_hit_lvl1: f64,
}

const SPELL_PROFILES: [SpellBaseProfile; 14] = [
    // Холод
    SpellBaseProfile {
        id: "frostbolt",
        label: "Ледяная стрела",
        element: SpellElement::Cold,
        role: "Холод · снаряд",
        base_cast_time: 0.85,
        base_crit: 9.0,
        base_hit_lvl1: 18.0,
    },
    SpellBaseProfile {
        id: "ice_nova",
        label: "Кольцо льда",
        element: SpellElement::Cold,
        role: "Холод · AoE вокруг",
        base_cast_time: 0.80,
        base_crit: 9.0,
        base_hit_lvl1: 17.5,
    },
    SpellBaseProfile {
        id: "comet",
        label: "Комета",
        element: SpellElement::Cold,
        role: "Холод · тяжёлый удар",
        base_cast_time: 1.50,
        base_crit: 11.0,
        base_hit_lvl1: 46.0,
    },
    SpellBaseProfile {
        id: "eye_of_winter",
        label: "Око зимы",
        element: SpellElement::Cold,
        role: "Холод · залп снарядов",
        base_cast_time: 0.85,
        base_crit: 10.0,
        base_hit_lvl1: 20.0,
    },
    SpellBaseProfile {
        id: "frost_bomb",
        label: "Морозная бомба",
        element: SpellElement::Cold,
        role: "Холод · взрыв и срез резиста",
        base_cast_time: 0.75,
        base_crit: 8.0,
        base_hit_lvl1: 21.0,
    },
    // Огонь
    SpellBaseProfile {
        id: "fireball",
        label: "Огненный шар",
        element: SpellElement::Fire,
        role: "Огонь · снаряд и взрыв",
        base_cast_time: 0.85,
        base_crit: 9.0,
        base_hit_lvl1: 19.0,
    },
    SpellBaseProfile {
        id: "ember_fusillade",
        label: "Залп углей",
        element: SpellElement::Fire,
        role: "Огонь · серия снарядов",
        base_cast_time: 0.70,
        base_crit: 9.0,
        base_hit_lvl1: 16.5,
    },
    SpellBaseProfile {
        id: "flameblast",
        label: "Пламенный взрыв",
        element: SpellElement::Fire,
        role: "Огонь · потоковый AoE",
        base_cast_time: 1.10,
        base_crit: 10.0,
        base_hit_lvl1: 32.0,
    },
    // Молния
    SpellBaseProfile {
        id: "spark",
        label: "Искра",
        element: SpellElement::Lightning,
        role: "Молния · быстрые снаряды",
        base_cast_time: 0.70,
        base_crit: 9.0,
        base_hit_lvl1: 16.0,
    },
    SpellBaseProfile {
        id: "arc",
        label: "Дуга",
        element: SpellElement::Lightning,
        role: "Молния · цепной разряд",
        base_cast_time: 0.80,
        base_crit: 9.0,
        base_hit_lvl1: 19.5,
    },
    SpellBaseProfile {
        id: "ball_lightning",
        label: "Шаровая молния",
        element: SpellElement::Lightning,
        role: "Молния · медленная сфера",
        base_cast_time: 0.85,
        base_crit: 8.0,
        base_hit_lvl1: 18.5,
    },
    // Хаос
    SpellBaseProfile {
        id: "essence_drain",
        label: "Похищение сущности",
        element: SpellElement::Chaos,
        role: "Хаос · снаряд + DoT",
        base_cast_time: 0.75,
        base_crit: 7.0,
        base_hit_lvl1: 17.0,
    },
    SpellBaseProfile {
        id: "hexblast",
        label: "Взрыв проклятий",
        element: SpellElement::Chaos,
        role: "Хаос · AoE по проклятиям",
        base_cast_time: 0.85,
        base_crit: 9.0,
        base_hit_lvl1: 23.0,
    },
    // Физика
    SpellBaseProfile {
        id: "bonestorm",
        label: "Костяной шторм",
        element: SpellElement::Physical,
        role: "Физика · залп шипов",
        base_cast_time: 0.75,
        base_crit: 11.0,
        base_hit_lvl1: 18.5,
    },
];

pub fn get_spell_catalog() -> Vec<SpellCatalogEntry> {
    SPELL_PROFILES
        .iter()
        .map(|p| SpellCatalogEntry {
            id: p.id.to_string(),
            label: p.label.to_string(),
            element: p.element,
            role: p.role.to_string(),
            base_cast_time: p.base_cast_time,
            base_crit: p.base_crit,
            base_hit_lvl1: p.base_hit_lvl1,
        })
        .collect()
}

fn element_genitive_ru(el: SpellElement) -> &'static str {
    match el {
        SpellElement::Cold => "холода",
        SpellElement::Fire => "огня",
        SpellElement::Lightning => "молнии",
        SpellElement::Chaos => "хаоса",
        SpellElement::Physical => "физики",
    }
}

fn calc_spell_core(weapon: &WeaponStats, input: &SpellDpsInput) -> SpellDpsResult {
    let c = &weapon.caster;
    let is_custom = input.spell_id == "custom";
    let profile = if is_custom {
        None
    } else {
        SPELL_PROFILES
            .iter()
            .find(|p| p.id == input.spell_id)
            .or_else(|| SPELL_PROFILES.first())
    };

    let (spell_label, element, base_cast_time, base_crit) = match profile {
        Some(p) => (p.label.to_string(), p.element, p.base_cast_time, p.base_crit),
        None => (
            "Своё заклинание".to_string(),
            input.element,
            input.custom_cast_time.clamp(0.1, 10.0),
            input.custom_crit_chance.clamp(0.0, 100.0),
        ),
    };

    let matching_ele_levels = match element {
        SpellElement::Cold => c.cold_skill_levels,
        SpellElement::Fire => c.fire_skill_levels,
        SpellElement::Lightning => c.lightning_skill_levels,
        SpellElement::Chaos => c.chaos_skill_levels,
        SpellElement::Physical => c.phys_skill_levels,
    };
    let weapon_applied_levels = c.spell_skill_levels.saturating_add(matching_ele_levels);
    let effective_gem_level = input
        .gem_level
        .max(1)
        .saturating_add(weapon_applied_levels)
        .saturating_add(input.extra_spell_levels);

    // Масштабирование чар по уровням камня в PoE2 (~15% за уровень).
    let base_hit = match profile {
        Some(p) => p.base_hit_lvl1 * 1.15_f64.powi(effective_gem_level.saturating_sub(1) as i32),
        None => {
            let bonus_levels = weapon_applied_levels.saturating_add(input.extra_spell_levels);
            input.custom_base_hit.max(0.0) * 1.15_f64.powi(bonus_levels as i32)
        }
    };

    let typed_extra_sum =
        c.extra_fire_pct + c.extra_cold_pct + c.extra_lightning_pct + c.extra_chaos_pct;
    let untyped_extra_pct = (c.extra_damage_pct - typed_extra_sum).max(0.0);
    let weapon_extra_dmg_pct = typed_extra_sum + untyped_extra_pct;

    let (mut p_hit, mut f_hit, mut c_hit, mut l_hit, mut ch_hit) = match element {
        SpellElement::Physical => (base_hit, 0.0, 0.0, 0.0, 0.0),
        SpellElement::Fire => (0.0, base_hit, 0.0, 0.0, 0.0),
        SpellElement::Cold => (0.0, 0.0, base_hit, 0.0, 0.0),
        SpellElement::Lightning => (0.0, 0.0, 0.0, base_hit, 0.0),
        SpellElement::Chaos => (0.0, 0.0, 0.0, 0.0, base_hit),
    };

    f_hit += base_hit * (c.extra_fire_pct / 100.0);
    c_hit += base_hit * (c.extra_cold_pct / 100.0);
    l_hit += base_hit * (c.extra_lightning_pct / 100.0);
    ch_hit += base_hit * (c.extra_chaos_pct / 100.0);

    if untyped_extra_pct > 0.0 {
        let extra_u = base_hit * (untyped_extra_pct / 100.0);
        match element {
            SpellElement::Physical => p_hit += extra_u,
            SpellElement::Fire => f_hit += extra_u,
            SpellElement::Cold => c_hit += extra_u,
            SpellElement::Lightning => l_hit += extra_u,
            SpellElement::Chaos => ch_hit += extra_u,
        }
    }

    let inc_base = c.inc_spell_damage_pct + input.tree_inc_damage_pct;
    let phys_mult = (1.0 + (inc_base + c.inc_phys_spell_damage_pct) / 100.0).max(0.1);
    let fire_mult =
        (1.0 + (inc_base + c.inc_ele_damage_pct + c.inc_fire_damage_pct) / 100.0).max(0.1);
    let cold_mult =
        (1.0 + (inc_base + c.inc_ele_damage_pct + c.inc_cold_damage_pct) / 100.0).max(0.1);
    let light_mult =
        (1.0 + (inc_base + c.inc_ele_damage_pct + c.inc_lightning_damage_pct) / 100.0).max(0.1);
    let chaos_mult = (1.0 + (inc_base + c.inc_chaos_damage_pct) / 100.0).max(0.1);

    let p_scaled = p_hit * phys_mult;
    let f_scaled = f_hit * fire_mult;
    let c_scaled = c_hit * cold_mult;
    let l_scaled = l_hit * light_mult;
    let ch_scaled = ch_hit * chaos_mult;

    let avg_hit_no_crit = p_scaled + f_scaled + c_scaled + l_scaled + ch_scaled;
    let casts_per_second = (1.0 / base_cast_time.max(0.1))
        * (1.0 + (c.inc_cast_speed_pct + input.tree_cast_speed_pct) / 100.0).max(0.1);

    let crit_chance =
        (base_crit * (1.0 + (c.inc_spell_crit_chance_pct + input.tree_crit_chance_pct) / 100.0))
            .clamp(0.0, 100.0);
    let crit_damage_bonus_pct =
        (100.0 + c.spell_crit_damage_bonus_pct + input.tree_crit_bonus_pct).max(0.0);
    let crit_factor = 1.0 + (crit_chance / 100.0) * (crit_damage_bonus_pct / 100.0);

    let avg_hit = avg_hit_no_crit * crit_factor;
    let hit_dps_no_crit = avg_hit_no_crit * casts_per_second;

    let phys_dps = p_scaled * crit_factor * casts_per_second;
    let fire_dps = f_scaled * crit_factor * casts_per_second;
    let cold_dps = c_scaled * crit_factor * casts_per_second;
    let lightning_dps = l_scaled * crit_factor * casts_per_second;
    let chaos_dps = ch_scaled * crit_factor * casts_per_second;
    let total_dps = phys_dps + fire_dps + cold_dps + lightning_dps + chaos_dps;

    let weapon_applied_inc_dmg_pct = match element {
        SpellElement::Cold => c.inc_spell_damage_pct + c.inc_ele_damage_pct + c.inc_cold_damage_pct,
        SpellElement::Fire => c.inc_spell_damage_pct + c.inc_ele_damage_pct + c.inc_fire_damage_pct,
        SpellElement::Lightning => {
            c.inc_spell_damage_pct + c.inc_ele_damage_pct + c.inc_lightning_damage_pct
        }
        SpellElement::Chaos => c.inc_spell_damage_pct + c.inc_chaos_damage_pct,
        SpellElement::Physical => c.inc_spell_damage_pct + c.inc_phys_spell_damage_pct,
    };

    // Подсвечиваем чужие стихийные моды на посохе/жезле, которые не работают на выбранное заклинание.
    let mut ignored_mod_notes = Vec::new();
    let target_name = element_genitive_ru(element);
    let off_levels: [(SpellElement, u32, &str); 5] = [
        (SpellElement::Cold, c.cold_skill_levels, "холода"),
        (SpellElement::Fire, c.fire_skill_levels, "огня"),
        (SpellElement::Lightning, c.lightning_skill_levels, "молнии"),
        (SpellElement::Chaos, c.chaos_skill_levels, "хаоса"),
        (SpellElement::Physical, c.phys_skill_levels, "физики"),
    ];
    for (el, lvls, name) in off_levels {
        if el != element && lvls > 0 {
            ignored_mod_notes.push(format!(
                "+{lvls} к умениям {name} на предмете не влияет на заклинание {target_name}"
            ));
        }
    }
    let off_inc: [(SpellElement, f64, &str); 4] = [
        (SpellElement::Cold, c.inc_cold_damage_pct, "холода"),
        (SpellElement::Fire, c.inc_fire_damage_pct, "огня"),
        (SpellElement::Lightning, c.inc_lightning_damage_pct, "молнии"),
        (SpellElement::Chaos, c.inc_chaos_damage_pct, "хаоса"),
    ];
    for (el, pct, name) in off_inc {
        let has_extra_of_el = match el {
            SpellElement::Cold => c.extra_cold_pct > 0.0,
            SpellElement::Fire => c.extra_fire_pct > 0.0,
            SpellElement::Lightning => c.extra_lightning_pct > 0.0,
            SpellElement::Chaos => c.extra_chaos_pct > 0.0,
            SpellElement::Physical => false,
        };
        if el != element && pct > 0.0 && !has_extra_of_el {
            ignored_mod_notes.push(format!(
                "+{}% урона от {name} не влияет на заклинание {target_name}",
                pct.round() as i64
            ));
        }
    }

    SpellDpsResult {
        spell_label,
        element,
        effective_gem_level,
        total_dps,
        hit_dps_no_crit,
        avg_hit,
        casts_per_second,
        crit_chance,
        crit_damage_bonus_pct,
        phys_dps,
        fire_dps,
        cold_dps,
        lightning_dps,
        chaos_dps,
        weapon_applied_levels,
        weapon_applied_inc_dmg_pct,
        weapon_extra_dmg_pct,
        weapon_cast_speed_pct: c.inc_cast_speed_pct,
        weapon_dps_gain_pct: 0.0,
        ignored_mod_notes,
    }
}

/// Вычисляет оценочный DPS выбранного заклинания с учётом модов посоха / жезла.
pub fn calculate_spell_dps(weapon: &WeaponStats, input: &SpellDpsInput) -> SpellDpsResult {
    let mut res = calc_spell_core(weapon, input);
    let baseline = calc_spell_core(&WeaponStats::default(), input);
    res.weapon_dps_gain_pct = pct_delta(baseline.total_dps, res.total_dps);
    res
}

/// Сравнение двух посохов / жезлов для заклинателя по DPS выбранного заклинания.
pub fn compare_spell_weapons(
    current: &WeaponStats,
    candidate: &WeaponStats,
    input: &SpellDpsInput,
) -> SpellWeaponComparison {
    let cur = calculate_spell_dps(current, input);
    let cand = calculate_spell_dps(candidate, input);

    let delta_dps = cand.total_dps - cur.total_dps;
    let delta_dps_pct = pct_delta(cur.total_dps, cand.total_dps);
    let delta_avg_hit = cand.avg_hit - cur.avg_hit;
    let delta_casts_per_sec = cand.casts_per_second - cur.casts_per_second;
    let delta_crit_chance = cand.crit_chance - cur.crit_chance;
    let delta_applied_levels =
        cand.weapon_applied_levels as i32 - cur.weapon_applied_levels as i32;
    let delta_applied_inc_dmg_pct =
        cand.weapon_applied_inc_dmg_pct - cur.weapon_applied_inc_dmg_pct;
    let delta_extra_dmg_pct = cand.weapon_extra_dmg_pct - cur.weapon_extra_dmg_pct;
    let delta_mana = candidate.caster.flat_mana - current.caster.flat_mana;

    let verdict = if delta_dps_pct > 0.5 {
        ComparisonVerdict::Upgrade
    } else if delta_dps_pct < -0.5 {
        ComparisonVerdict::Downgrade
    } else {
        ComparisonVerdict::Sidegrade
    };

    SpellWeaponComparison {
        current: cur,
        candidate: cand,
        delta_dps,
        delta_dps_pct,
        delta_avg_hit,
        delta_casts_per_sec,
        delta_crit_chance,
        delta_applied_levels,
        delta_applied_inc_dmg_pct,
        delta_extra_dmg_pct,
        delta_mana,
        verdict,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::poe2::models::{CasterWeaponStats, WeaponKind};

    #[test]
    fn cold_staff_boosts_cold_spell_and_computes_weapon_gain() {
        let input = SpellDpsInput::default(); // frostbolt (Cold), lvl 12, +100% tree inc, +15% tree cast
        let plain = WeaponStats::default();
        let res_plain = calculate_spell_dps(&plain, &input);
        assert!((res_plain.weapon_dps_gain_pct).abs() < 1e-6);

        let cold_staff = WeaponStats {
            kind: WeaponKind::Staff,
            caster: CasterWeaponStats {
                cold_skill_levels: 3,
                inc_cold_damage_pct: 80.0,
                inc_spell_damage_pct: 40.0,
                inc_cast_speed_pct: 20.0,
                extra_cold_pct: 15.0,
                extra_damage_pct: 15.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };

        let res = calculate_spell_dps(&cold_staff, &input);
        assert_eq!(res.effective_gem_level, 15);
        assert_eq!(res.weapon_applied_levels, 3);
        assert!((res.weapon_applied_inc_dmg_pct - 120.0).abs() < 1e-6);
        assert!(res.total_dps > res_plain.total_dps * 2.5);
        assert!(res.weapon_dps_gain_pct > 150.0);
        assert!(res.ignored_mod_notes.is_empty());
    }

    #[test]
    fn fire_staff_mods_are_ignored_for_cold_spell_with_notes() {
        let input = SpellDpsInput::default(); // Cold frostbolt
        let plain = calculate_spell_dps(&WeaponStats::default(), &input);
        let fire_staff = WeaponStats {
            kind: WeaponKind::Staff,
            caster: CasterWeaponStats {
                fire_skill_levels: 4,
                inc_fire_damage_pct: 90.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };

        let res = calculate_spell_dps(&fire_staff, &input);
        assert_eq!(res.weapon_applied_levels, 0);
        assert!((res.total_dps - plain.total_dps).abs() < 1e-6);
        assert_eq!(res.ignored_mod_notes.len(), 2);
    }

    #[test]
    fn gain_as_extra_element_splits_dps_breakdown() {
        let input = SpellDpsInput::default(); // Cold
        let staff = WeaponStats {
            kind: WeaponKind::Staff,
            caster: CasterWeaponStats {
                extra_lightning_pct: 25.0,
                extra_damage_pct: 25.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };
        let res = calculate_spell_dps(&staff, &input);
        assert!(res.cold_dps > 0.0);
        assert!(res.lightning_dps > 0.0);
        assert!((res.lightning_dps / res.cold_dps - 0.25).abs() < 1e-6);
    }

    #[test]
    fn compare_spell_weapons_identifies_upgrade_and_deltas() {
        let input = SpellDpsInput::default();
        let staff_a = WeaponStats {
            kind: WeaponKind::Staff,
            caster: CasterWeaponStats {
                inc_cold_damage_pct: 70.0,
                inc_cast_speed_pct: 12.0,
                flat_mana: 40.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };
        let staff_b = WeaponStats {
            kind: WeaponKind::Staff,
            caster: CasterWeaponStats {
                cold_skill_levels: 3,
                inc_spell_damage_pct: 60.0,
                inc_cast_speed_pct: 18.0,
                flat_mana: 85.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };

        let cmp = compare_spell_weapons(&staff_a, &staff_b, &input);
        assert_eq!(cmp.verdict, ComparisonVerdict::Upgrade);
        assert!(cmp.delta_dps > 0.0);
        assert_eq!(cmp.delta_applied_levels, 3);
        assert!((cmp.delta_mana - 45.0).abs() < 1e-6);
    }

    #[test]
    fn custom_spell_scales_with_weapon_levels_and_cast_speed() {
        let input = SpellDpsInput {
            spell_id: "custom".into(),
            element: SpellElement::Cold,
            gem_level: 14,
            tree_inc_damage_pct: 100.0,
            tree_cast_speed_pct: 0.0,
            tree_crit_chance_pct: 0.0,
            tree_crit_bonus_pct: 0.0,
            extra_spell_levels: 0,
            custom_base_hit: 200.0,
            custom_cast_time: 1.0,
            custom_crit_chance: 10.0,
        };
        let bare = calculate_spell_dps(&WeaponStats::default(), &input);
        // 200 * 2.0 (100% tree inc) * 1.0 cps * (1 + 0.1 * 1.0 crit) = 440 DPS
        assert!((bare.total_dps - 440.0).abs() < 1e-6);

        let staff = WeaponStats {
            kind: WeaponKind::Staff,
            caster: CasterWeaponStats {
                cold_skill_levels: 2,
                inc_cast_speed_pct: 25.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };
        let boosted = calculate_spell_dps(&staff, &input);
        let expected = 440.0 * 1.15_f64.powi(2) * 1.25;
        assert!((boosted.total_dps - expected).abs() < 1e-4);
    }
}
