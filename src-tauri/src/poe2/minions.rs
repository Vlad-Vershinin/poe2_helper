use serde::{Deserialize, Serialize};

use super::calculator::pct_delta;
use super::models::{ComparisonVerdict, WeaponStats};

/// Типы скелетов в Path of Exile 2.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SkeletonType {
    Warrior,
    Arsonist,
    Sniper,
    Reaver,
    Brute,
    FrostMage,
    StormMage,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonCatalogEntry {
    pub kind: SkeletonType,
    pub label: String,
    pub role: String,
    pub element: String,
    pub is_spell: bool,
    pub base_spirit: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonSelection {
    pub kind: SkeletonType,
    pub count: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonArmyInput {
    pub gem_level: u32,
    pub base_spirit: f64,
    pub gear_spirit: f64,
    pub extra_minion_damage_pct: f64,
    pub extra_minion_speed_pct: f64,
    pub extra_minion_levels: u32,
    pub selections: Vec<SkeletonSelection>,
}

impl Default for SkeletonArmyInput {
    fn default() -> Self {
        Self {
            gem_level: 12,
            base_spirit: 100.0,
            gear_spirit: 0.0,
            extra_minion_damage_pct: 0.0,
            extra_minion_speed_pct: 0.0,
            extra_minion_levels: 0,
            selections: vec![],
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonDpsRow {
    pub kind: SkeletonType,
    pub label: String,
    pub element: String,
    pub is_spell: bool,
    pub count: u32,
    pub dps_each: f64,
    pub total_dps: f64,
    pub spirit_each: f64,
    pub spirit_total: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkeletonArmyDpsResult {
    pub effective_gem_level: u32,
    pub total_dps: f64,
    pub phys_dps: f64,
    pub fire_dps: f64,
    pub cold_dps: f64,
    pub lightning_dps: f64,
    pub chaos_dps: f64,
    pub total_minions: u32,
    pub spirit_used: f64,
    pub spirit_available: f64,
    pub spirit_remaining: f64,
    pub over_spirit: bool,
    pub free_warriors: u32,
    pub rows: Vec<SkeletonDpsRow>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CasterWeaponComparison {
    pub current_army: SkeletonArmyDpsResult,
    pub candidate_army: SkeletonArmyDpsResult,
    pub delta_army_dps: f64,
    pub delta_army_pct: f64,
    pub delta_spirit: f64,
    pub delta_minion_levels: i32,
    pub delta_spell_levels: i32,
    pub delta_spell_damage_pct: f64,
    pub delta_cast_speed_pct: f64,
    pub verdict: ComparisonVerdict,
}

struct SkeletonBaseProfile {
    kind: SkeletonType,
    label: &'static str,
    role: &'static str,
    element: &'static str,
    is_spell: bool,
    base_spirit: f64,
    /// Базовый средний урон за удар на 1-м уровне камня.
    base_hit_lvl1: f64,
    /// Базовая скорость атаки / каста (ударов в секунду).
    base_speed: f64,
    /// Базовый шанс крита (%).
    base_crit: f64,
}

const PROFILES: [SkeletonBaseProfile; 7] = [
    SkeletonBaseProfile {
        kind: SkeletonType::Warrior,
        label: "Скелет-воин",
        role: "Ближний бой · танк",
        element: "phys",
        is_spell: false,
        base_spirit: 25.0,
        base_hit_lvl1: 11.0,
        base_speed: 1.05,
        base_crit: 5.0,
    },
    SkeletonBaseProfile {
        kind: SkeletonType::Arsonist,
        label: "Скелет-поджигатель",
        role: "Огонь · AoE-бомбы",
        element: "fire",
        is_spell: false,
        base_spirit: 39.0,
        base_hit_lvl1: 24.0,
        base_speed: 0.92,
        base_crit: 5.0,
    },
    SkeletonBaseProfile {
        kind: SkeletonType::Sniper,
        label: "Скелет-снайпер",
        role: "Дальний бой · соло-цель",
        element: "phys",
        is_spell: false,
        base_spirit: 36.0,
        base_hit_lvl1: 21.0,
        base_speed: 1.15,
        base_crit: 6.5,
    },
    SkeletonBaseProfile {
        kind: SkeletonType::Reaver,
        label: "Скелет-жнец",
        role: "Ближний бой · быстрый урон",
        element: "phys",
        is_spell: false,
        base_spirit: 32.0,
        base_hit_lvl1: 19.0,
        base_speed: 1.32,
        base_crit: 6.0,
    },
    SkeletonBaseProfile {
        kind: SkeletonType::Brute,
        label: "Скелет-громила",
        role: "Тяжёлый удар · оглушение",
        element: "phys",
        is_spell: false,
        base_spirit: 52.0,
        base_hit_lvl1: 35.0,
        base_speed: 0.72,
        base_crit: 5.0,
    },
    SkeletonBaseProfile {
        kind: SkeletonType::FrostMage,
        label: "Скелет-маг холода",
        role: "Чары · охлаждение и заморозка",
        element: "cold",
        is_spell: true,
        base_spirit: 38.0,
        base_hit_lvl1: 22.0,
        base_speed: 1.0,
        base_crit: 7.0,
    },
    SkeletonBaseProfile {
        kind: SkeletonType::StormMage,
        label: "Скелет-маг бури",
        role: "Чары · быстрый шок",
        element: "lightning",
        is_spell: true,
        base_spirit: 38.0,
        base_hit_lvl1: 23.0,
        base_speed: 1.08,
        base_crit: 7.0,
    },
];

pub fn get_skeleton_catalog() -> Vec<SkeletonCatalogEntry> {
    PROFILES
        .iter()
        .map(|p| SkeletonCatalogEntry {
            kind: p.kind,
            label: p.label.to_string(),
            role: p.role.to_string(),
            element: p.element.to_string(),
            is_spell: p.is_spell,
            base_spirit: p.base_spirit,
        })
        .collect()
}

fn spirit_cost_for_level(base_spirit: f64, effective_level: u32) -> f64 {
    // В PoE2 с ростом уровня камня резерв духа на одного скелета постепенно снижается.
    let discount = 1.0 - (effective_level.saturating_sub(1) as f64) * 0.015;
    (base_spirit * discount.max(0.62)).round()
}

/// Вычисляет оценочный DPS выбранной армии скелетов с учётом модов жезла/скипетра.
pub fn calculate_skeleton_army_dps(
    weapon: &WeaponStats,
    input: &SkeletonArmyInput,
) -> SkeletonArmyDpsResult {
    let c = &weapon.caster;
    let effective_gem_level = input
        .gem_level
        .max(1)
        .saturating_add(c.minion_skill_levels)
        .saturating_add(input.extra_minion_levels);

    // Экспоненциальный рост урона приспешников по уровням камня (~14% за уровень).
    let level_mult = 1.14_f64.powi((effective_gem_level.saturating_sub(1)) as i32);

    let inc_dmg_mult =
        1.0 + (c.minion_inc_damage_pct + c.ally_inc_damage_pct + input.extra_minion_damage_pct) / 100.0;
    let extra_fire = c.ally_extra_fire_pct / 100.0;
    let extra_cold = c.ally_extra_cold_pct / 100.0;
    let extra_light = c.ally_extra_lightning_pct / 100.0;
    let extra_chaos = c.ally_extra_chaos_pct / 100.0;

    let flat_phys = c.ally_added_phys.average();
    let flat_fire = c.ally_added_fire.average();
    let flat_cold = c.ally_added_cold.average();
    let flat_light = c.ally_added_lightning.average();
    let flat_chaos = c.ally_added_chaos.average();

    let crit_mult_bonus = 1.0 + c.ally_crit_damage_bonus_pct.max(0.0) / 100.0;

    let mut phys_dps = 0.0;
    let mut fire_dps = 0.0;
    let mut cold_dps = 0.0;
    let mut lightning_dps = 0.0;
    let mut chaos_dps = 0.0;
    let mut total_minions = 0u32;
    let mut spirit_used = 0.0;
    let mut free_warriors = 0u32;

    let mut rows = Vec::with_capacity(PROFILES.len());

    for profile in &PROFILES {
        let count = input
            .selections
            .iter()
            .find(|s| s.kind == profile.kind)
            .map(|s| s.count)
            .unwrap_or(0);

        let spirit_each = spirit_cost_for_level(profile.base_spirit, effective_gem_level);

        // Если скипетр дарует «Скелет-воин», до 2 воинов не тратят Дух.
        let (billable_count, free_here) = if profile.kind == SkeletonType::Warrior && c.grants_skeletal_warrior {
            let free = count.min(2);
            (count.saturating_sub(free), free)
        } else {
            (count, 0)
        };
        free_warriors += free_here;
        let spirit_total = (billable_count as f64) * spirit_each;

        let base_hit = profile.base_hit_lvl1 * level_mult;
        let (mut p_hit, mut f_hit, mut c_hit, mut l_hit, mut ch_hit) = match profile.element {
            "fire" => (0.0, base_hit, 0.0, 0.0, 0.0),
            "cold" => (0.0, 0.0, base_hit, 0.0, 0.0),
            "lightning" => (0.0, 0.0, 0.0, base_hit, 0.0),
            "chaos" => (0.0, 0.0, 0.0, 0.0, base_hit),
            _ => (base_hit, 0.0, 0.0, 0.0, 0.0),
        };

        // Плоский урон «к атакам» в присутствии работает на атакующих скелетах.
        if !profile.is_spell {
            p_hit += flat_phys;
            f_hit += flat_fire;
            c_hit += flat_cold;
            l_hit += flat_light;
            ch_hit += flat_chaos;
        }

        let base_sum = p_hit + f_hit + c_hit + l_hit + ch_hit;
        f_hit += base_sum * extra_fire;
        c_hit += base_sum * extra_cold;
        l_hit += base_sum * extra_light;
        ch_hit += base_sum * extra_chaos;

        let speed_bonus = if profile.is_spell {
            c.ally_inc_cast_speed_pct + input.extra_minion_speed_pct
        } else {
            c.ally_inc_attack_speed_pct + input.extra_minion_speed_pct
        };
        let speed = profile.base_speed * (1.0 + speed_bonus / 100.0).max(0.1);
        let crit_chance = (profile.base_crit * (1.0 + c.ally_inc_crit_chance_pct / 100.0))
            .clamp(0.0, 100.0);
        let crit_factor = 1.0 + (crit_chance / 100.0) * crit_mult_bonus;
        let total_mult = inc_dmg_mult * speed * crit_factor;

        let p_one = p_hit * total_mult;
        let f_one = f_hit * total_mult;
        let c_one = c_hit * total_mult;
        let l_one = l_hit * total_mult;
        let ch_one = ch_hit * total_mult;
        let dps_each = p_one + f_one + c_one + l_one + ch_one;
        let group_dps = dps_each * (count as f64);

        phys_dps += p_one * (count as f64);
        fire_dps += f_one * (count as f64);
        cold_dps += c_one * (count as f64);
        lightning_dps += l_one * (count as f64);
        chaos_dps += ch_one * (count as f64);
        total_minions += count;
        spirit_used += spirit_total;

        rows.push(SkeletonDpsRow {
            kind: profile.kind,
            label: profile.label.to_string(),
            element: profile.element.to_string(),
            is_spell: profile.is_spell,
            count,
            dps_each,
            total_dps: group_dps,
            spirit_each,
            spirit_total,
        });
    }

    let total_dps = phys_dps + fire_dps + cold_dps + lightning_dps + chaos_dps;
    let spirit_available = input.base_spirit + input.gear_spirit + c.spirit;
    let spirit_remaining = spirit_available - spirit_used;

    SkeletonArmyDpsResult {
        effective_gem_level,
        total_dps,
        phys_dps,
        fire_dps,
        cold_dps,
        lightning_dps,
        chaos_dps,
        total_minions,
        spirit_used,
        spirit_available,
        spirit_remaining,
        over_spirit: spirit_used > spirit_available + 0.05,
        free_warriors,
        rows,
    }
}

/// Сравнение двух жезлов / скипетров / посохов по армии скелетов и статам чар.
pub fn compare_caster_weapons(
    current: &WeaponStats,
    candidate: &WeaponStats,
    input: &SkeletonArmyInput,
) -> CasterWeaponComparison {
    let current_army = calculate_skeleton_army_dps(current, input);
    let candidate_army = calculate_skeleton_army_dps(candidate, input);

    let delta_army_dps = candidate_army.total_dps - current_army.total_dps;
    let delta_army_pct = pct_delta(current_army.total_dps, candidate_army.total_dps);
    let delta_spirit = candidate.caster.spirit - current.caster.spirit;
    let delta_minion_levels =
        candidate.caster.minion_skill_levels as i32 - current.caster.minion_skill_levels as i32;
    let delta_spell_levels =
        candidate.caster.spell_skill_levels as i32 - current.caster.spell_skill_levels as i32;
    let delta_spell_damage_pct =
        candidate.caster.inc_spell_damage_pct - current.caster.inc_spell_damage_pct;
    let delta_cast_speed_pct =
        candidate.caster.inc_cast_speed_pct - current.caster.inc_cast_speed_pct;

    let verdict = if delta_army_dps.abs() > 0.5 || delta_army_pct.abs() > 0.5 {
        if delta_army_pct > 0.5 {
            ComparisonVerdict::Upgrade
        } else if delta_army_pct < -0.5 {
            ComparisonVerdict::Downgrade
        } else {
            ComparisonVerdict::Sidegrade
        }
    } else if delta_spell_levels > 0 || delta_spell_damage_pct > 5.0 || delta_spirit > 10.0 {
        ComparisonVerdict::Upgrade
    } else if delta_spell_levels < 0 || delta_spell_damage_pct < -5.0 || delta_spirit < -10.0 {
        ComparisonVerdict::Downgrade
    } else {
        ComparisonVerdict::Sidegrade
    };

    CasterWeaponComparison {
        current_army,
        candidate_army,
        delta_army_dps,
        delta_army_pct,
        delta_spirit,
        delta_minion_levels,
        delta_spell_levels,
        delta_spell_damage_pct,
        delta_cast_speed_pct,
        verdict,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::poe2::models::{CasterWeaponStats, DamageRange};

    #[test]
    fn skeleton_army_scales_with_minion_levels_and_presence_mods() {
        let input = SkeletonArmyInput {
            gem_level: 10,
            base_spirit: 100.0,
            gear_spirit: 0.0,
            extra_minion_damage_pct: 0.0,
            extra_minion_speed_pct: 0.0,
            extra_minion_levels: 0,
            selections: vec![
                SkeletonSelection {
                    kind: SkeletonType::Arsonist,
                    count: 4,
                },
                SkeletonSelection {
                    kind: SkeletonType::Warrior,
                    count: 2,
                },
            ],
        };

        let plain = WeaponStats::default();
        let res_plain = calculate_skeleton_army_dps(&plain, &input);
        assert_eq!(res_plain.total_minions, 6);
        assert_eq!(res_plain.free_warriors, 0);

        let sceptre = WeaponStats {
            caster: CasterWeaponStats {
                spirit: 140.0,
                grants_skeletal_warrior: true,
                minion_skill_levels: 2,
                ally_inc_damage_pct: 40.0,
                ally_inc_attack_speed_pct: 15.0,
                ally_added_fire: DamageRange::new(10.0, 20.0),
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };
        let res_buffed = calculate_skeleton_army_dps(&sceptre, &input);
        assert_eq!(res_buffed.effective_gem_level, 12);
        assert_eq!(res_buffed.free_warriors, 2);
        assert!(res_buffed.spirit_available >= 240.0);
        assert!(res_buffed.spirit_used < res_plain.spirit_used);
        assert!(res_buffed.total_dps > res_plain.total_dps * 1.8);
        assert!(res_buffed.fire_dps > res_plain.fire_dps);
    }

    #[test]
    fn cast_speed_boosts_mage_skeletons_not_warriors() {
        let weapon = WeaponStats {
            caster: CasterWeaponStats {
                ally_inc_cast_speed_pct: 50.0,
                ..CasterWeaponStats::default()
            },
            ..WeaponStats::default()
        };
        let mages = SkeletonArmyInput {
            selections: vec![SkeletonSelection {
                kind: SkeletonType::FrostMage,
                count: 2,
            }],
            ..SkeletonArmyInput::default()
        };
        let plain_mages = calculate_skeleton_army_dps(&WeaponStats::default(), &mages);
        let buffed_mages = calculate_skeleton_army_dps(&weapon, &mages);
        assert!((buffed_mages.total_dps / plain_mages.total_dps - 1.5).abs() < 1e-4);

        let warriors = SkeletonArmyInput {
            selections: vec![SkeletonSelection {
                kind: SkeletonType::Warrior,
                count: 2,
            }],
            ..SkeletonArmyInput::default()
        };
        let plain_w = calculate_skeleton_army_dps(&WeaponStats::default(), &warriors);
        let buffed_w = calculate_skeleton_army_dps(&weapon, &warriors);
        assert!((buffed_w.total_dps - plain_w.total_dps).abs() < 1e-6);
    }
}
