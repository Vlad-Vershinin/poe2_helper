use super::models::{
    CombinedDpsResult, ComparisonVerdict, DamageRange, DpsBreakdown, GearAttackBonuses,
    UpgradeSimulationInput, UpgradeSimulationResult, WeaponComparison, WeaponStats,
};

/// Безопасный расчёт относительного изменения в процентах.
pub fn pct_delta(base: f64, next: f64) -> f64 {
    if base.abs() <= f64::EPSILON {
        if next.abs() <= f64::EPSILON {
            0.0
        } else {
            100.0
        }
    } else {
        ((next - base) / base) * 100.0
    }
}

/// Вычисляет pDPS, eDPS, cDPS, Total DPS, средний удар и ориентировочный крит-DPS (+100%).
pub fn calculate_dps(stats: &WeaponStats) -> DpsBreakdown {
    let aps = stats.attacks_per_second.max(0.0);

    let avg_hit_phys = stats.physical.average();
    let avg_hit_fire = stats.fire.average();
    let avg_hit_cold = stats.cold.average();
    let avg_hit_lightning = stats.lightning.average();
    let avg_hit_ele_untyped = stats.elemental_untyped.average();
    let avg_hit_ele = avg_hit_fire + avg_hit_cold + avg_hit_lightning + avg_hit_ele_untyped;
    let avg_hit_chaos = stats.chaos.average();
    let avg_hit_total = avg_hit_phys + avg_hit_ele + avg_hit_chaos;

    let phys_dps = avg_hit_phys * aps;
    let fire_dps = avg_hit_fire * aps;
    let cold_dps = avg_hit_cold * aps;
    let lightning_dps = avg_hit_lightning * aps;
    let elemental_untyped_dps = avg_hit_ele_untyped * aps;
    let ele_dps = avg_hit_ele * aps;
    let chaos_dps = avg_hit_chaos * aps;
    let total_dps = avg_hit_total * aps;

    // В PoE2 базовый бонус критического урона — +100% (то есть крит наносит 2x урон).
    let crit_mult = 1.0 + (stats.crit_chance.max(0.0) / 100.0);
    let effective_crit_dps_100 = total_dps * crit_mult;

    DpsBreakdown {
        phys_dps,
        fire_dps,
        cold_dps,
        lightning_dps,
        elemental_untyped_dps,
        ele_dps,
        chaos_dps,
        total_dps,
        avg_hit_phys,
        avg_hit_ele,
        avg_hit_chaos,
        avg_hit_total,
        attacks_per_second: aps,
        crit_chance: stats.crit_chance.max(0.0),
        effective_crit_dps_100,
    }
}

/// Вычисляет DPS оружия с учётом плоского урона к атакам, % APS и % крита
/// с надетого колчана, колец, перчаток и амулета.
pub fn calculate_dps_with_gear(
    weapon: &WeaponStats,
    bonuses: &GearAttackBonuses,
) -> CombinedDpsResult {
    let base = calculate_dps(weapon);
    let aps = (weapon.attacks_per_second.max(0.0)
        * (1.0 + bonuses.inc_attack_speed_pct / 100.0))
        .max(0.0);

    let avg_hit_phys = weapon.physical.add(&bonuses.added_phys).average();
    let avg_hit_fire = weapon.fire.add(&bonuses.added_fire).average();
    let avg_hit_cold = weapon.cold.add(&bonuses.added_cold).average();
    let avg_hit_lightning = weapon.lightning.add(&bonuses.added_lightning).average();
    let avg_hit_ele_untyped = weapon.elemental_untyped.average();
    let avg_hit_ele = avg_hit_fire + avg_hit_cold + avg_hit_lightning + avg_hit_ele_untyped;
    let avg_hit_chaos = weapon.chaos.add(&bonuses.added_chaos).average();
    let avg_hit_total = avg_hit_phys + avg_hit_ele + avg_hit_chaos;

    let phys_dps = avg_hit_phys * aps;
    let fire_dps = avg_hit_fire * aps;
    let cold_dps = avg_hit_cold * aps;
    let lightning_dps = avg_hit_lightning * aps;
    let elemental_untyped_dps = avg_hit_ele_untyped * aps;
    let ele_dps = avg_hit_ele * aps;
    let chaos_dps = avg_hit_chaos * aps;
    let total_dps = avg_hit_total * aps;

    let crit_chance = (weapon.crit_chance.max(0.0)
        * (1.0 + bonuses.inc_crit_chance_pct / 100.0))
        .clamp(0.0, 100.0);
    // Базовый крит-бонус в PoE2 — +100% + бонусы с колчана/бижутерии.
    let crit_damage_mult = 1.0 + bonuses.crit_damage_bonus_pct.max(0.0) / 100.0;
    let effective_crit_dps_100 = total_dps * (1.0 + (crit_chance / 100.0) * crit_damage_mult);

    let combined = DpsBreakdown {
        phys_dps,
        fire_dps,
        cold_dps,
        lightning_dps,
        elemental_untyped_dps,
        ele_dps,
        chaos_dps,
        total_dps,
        avg_hit_phys,
        avg_hit_ele,
        avg_hit_chaos,
        avg_hit_total,
        attacks_per_second: aps,
        crit_chance,
        effective_crit_dps_100,
    };

    CombinedDpsResult {
        delta_dps: combined.total_dps - base.total_dps,
        delta_pct: pct_delta(base.total_dps, combined.total_dps),
        proj_skill_levels: bonuses.proj_skill_levels,
        sources: bonuses.sources.clone(),
        base,
        combined,
    }
}

/// Точная симуляция апгрейда оружия по правилам PoE2:
/// - Iron Runes складываются АДДИТИВНО с локальным `% increased Physical Damage` оружия.
/// - Quality умножается МУЛЬТИПЛИКАТИВНО поверх `(Base + Flat) * (1 + LocalIncPhys%)`.
pub fn simulate_upgrade(
    stats: &WeaponStats,
    input: &UpgradeSimulationInput,
) -> UpgradeSimulationResult {
    let original = calculate_dps(stats);
    let mut sim_stats = stats.clone();
    let mut notes = Vec::new();

    // Суммируем бонусы со всех симулируемых сокетов.
    let mut sim_inc_phys = 0.0;
    let mut sim_inc_aps = 0.0;
    let mut sim_flat_phys = DamageRange::zero();
    let mut sim_flat_fire = DamageRange::zero();
    let mut sim_flat_cold = DamageRange::zero();
    let mut sim_flat_lightning = DamageRange::zero();
    let mut sim_flat_chaos = DamageRange::zero();

    for socket in &input.sockets {
        sim_inc_phys += socket.inc_phys_pct;
        sim_inc_aps += socket.inc_aps_pct;
        sim_flat_phys = sim_flat_phys.add(&socket.flat_phys);
        sim_flat_fire = sim_flat_fire.add(&socket.flat_fire);
        sim_flat_cold = sim_flat_cold.add(&socket.flat_cold);
        sim_flat_lightning = sim_flat_lightning.add(&socket.flat_lightning);
        sim_flat_chaos = sim_flat_chaos.add(&socket.flat_chaos);
    }

    // 1. Восстанавливаем (Base + Flat) физического урона до Quality и локального % inc phys.
    let q0_mult = 1.0 + (stats.quality as f64) / 100.0;
    let p0_mult = 1.0 + stats.local_inc_phys_pct / 100.0;
    let denom = (q0_mult * p0_mult).max(f64::EPSILON);
    let mut base_plus_flat_phys = stats.physical.scaled(1.0 / denom);

    let mut rune_flat_phys = DamageRange::zero();
    let mut rune_inc_aps = 0.0;
    if input.replace_existing_runes {
        for rune in &stats.detected_runes {
            rune_flat_phys = rune_flat_phys.add(&rune.flat_phys);
            rune_inc_aps += rune.inc_aps_pct;
        }
        base_plus_flat_phys = base_plus_flat_phys.sub_clamped(&rune_flat_phys);
    }

    let base_inc_phys = if input.replace_existing_runes {
        (stats.local_inc_phys_pct - stats.local_inc_phys_from_runes_pct).max(0.0)
    } else {
        stats.local_inc_phys_pct
    };

    let new_inc_phys = (base_inc_phys + sim_inc_phys + input.extra_inc_phys_pct).max(0.0);
    let new_q_mult = 1.0 + (input.target_quality as f64) / 100.0;

    let new_phys = base_plus_flat_phys
        .add(&sim_flat_phys)
        .scaled((1.0 + new_inc_phys / 100.0) * new_q_mult);

    sim_stats.physical = new_phys;
    sim_stats.quality = input.target_quality;
    sim_stats.local_inc_phys_pct = new_inc_phys;
    sim_stats.local_inc_phys_from_runes_pct = sim_inc_phys;

    // 2. Стихии и хаос: при замене рун вычитаем плоский урон от старых (rune) строк.
    let mut rune_fire = DamageRange::zero();
    let mut rune_cold = DamageRange::zero();
    let mut rune_lightning = DamageRange::zero();
    let mut rune_chaos = DamageRange::zero();

    if input.replace_existing_runes {
        for rune in &stats.detected_runes {
            rune_fire = rune_fire.add(&rune.fire);
            rune_cold = rune_cold.add(&rune.cold);
            rune_lightning = rune_lightning.add(&rune.lightning);
            rune_chaos = rune_chaos.add(&rune.chaos);
        }
    }

    sim_stats.fire = stats.fire.sub_clamped(&rune_fire).add(&sim_flat_fire);
    sim_stats.cold = stats.cold.sub_clamped(&rune_cold).add(&sim_flat_cold);
    sim_stats.lightning = stats
        .lightning
        .sub_clamped(&rune_lightning)
        .add(&sim_flat_lightning);
    sim_stats.chaos = stats.chaos.sub_clamped(&rune_chaos).add(&sim_flat_chaos);

    // 3. Скорость атаки (учитываем замену рун скорости, если включён replace_existing_runes).
    let base_aps_pct = (stats.local_inc_aps_pct - rune_inc_aps).max(0.0);
    let new_aps_pct = (base_aps_pct + sim_inc_aps + input.extra_inc_aps_pct).max(0.0);
    if (new_aps_pct - stats.local_inc_aps_pct).abs() > f64::EPSILON {
        let base_aps_mult = 1.0 + stats.local_inc_aps_pct / 100.0;
        let base_aps = stats.attacks_per_second / base_aps_mult.max(f64::EPSILON);
        sim_stats.attacks_per_second = base_aps * (1.0 + new_aps_pct / 100.0);
        sim_stats.local_inc_aps_pct = new_aps_pct;
    }

    let simulated = calculate_dps(&sim_stats);

    // Пояснительные заметки по формуле PoE2.
    if input.target_quality != stats.quality {
        notes.push(format!(
            "Качество изменено: {}% → {}% (мультипликативный множитель {:.2}× → {:.2}× поверх физ. урона).",
            stats.quality, input.target_quality, q0_mult, new_q_mult
        ));
    }
    if sim_inc_phys > 0.0 || input.extra_inc_phys_pct.abs() > f64::EPSILON {
        let eff_rel = pct_delta(100.0 + base_inc_phys, 100.0 + new_inc_phys);
        notes.push(format!(
            "Железные руны / +% физ. складываются аддитивно с базовыми {:.0}%: итого {:.0}% (реальная прибавка к физ. урону {:+.1}%).",
            base_inc_phys, new_inc_phys, eff_rel
        ));
    }
    if input.replace_existing_runes && !stats.detected_runes.is_empty() {
        notes.push(format!(
            "Старые руны ({} шт.) вычтены перед подстановкой новых.",
            stats.detected_runes.len()
        ));
    }

    UpgradeSimulationResult {
        delta_total_dps: simulated.total_dps - original.total_dps,
        delta_total_pct: pct_delta(original.total_dps, simulated.total_dps),
        delta_phys_dps: simulated.phys_dps - original.phys_dps,
        delta_ele_dps: simulated.ele_dps - original.ele_dps,
        delta_chaos_dps: simulated.chaos_dps - original.chaos_dps,
        original,
        simulated,
        simulated_stats: sim_stats,
        notes,
    }
}

/// Сравнение двух предметов (Текущее vs Кандидат).
pub fn compare_weapons(current_stats: &WeaponStats, candidate_stats: &WeaponStats) -> WeaponComparison {
    let current = calculate_dps(current_stats);
    let candidate = calculate_dps(candidate_stats);

    let delta_total_dps = candidate.total_dps - current.total_dps;
    let delta_total_pct = pct_delta(current.total_dps, candidate.total_dps);

    let verdict = if delta_total_pct > 0.5 {
        ComparisonVerdict::Upgrade
    } else if delta_total_pct < -0.5 {
        ComparisonVerdict::Downgrade
    } else {
        ComparisonVerdict::Sidegrade
    };

    WeaponComparison {
        delta_total_dps,
        delta_total_pct,
        delta_phys_dps: candidate.phys_dps - current.phys_dps,
        delta_phys_pct: pct_delta(current.phys_dps, candidate.phys_dps),
        delta_ele_dps: candidate.ele_dps - current.ele_dps,
        delta_ele_pct: pct_delta(current.ele_dps, candidate.ele_dps),
        delta_chaos_dps: candidate.chaos_dps - current.chaos_dps,
        delta_chaos_pct: pct_delta(current.chaos_dps, candidate.chaos_dps),
        delta_aps: candidate.attacks_per_second - current.attacks_per_second,
        delta_aps_pct: pct_delta(current.attacks_per_second, candidate.attacks_per_second),
        delta_crit_chance: candidate.crit_chance - current.crit_chance,
        delta_crit_pct: pct_delta(current.crit_chance, candidate.crit_chance),
        delta_avg_hit: candidate.avg_hit_total - current.avg_hit_total,
        delta_avg_hit_pct: pct_delta(current.avg_hit_total, candidate.avg_hit_total),
        delta_effective_crit_dps: candidate.effective_crit_dps_100 - current.effective_crit_dps_100,
        delta_effective_crit_pct: pct_delta(
            current.effective_crit_dps_100,
            candidate.effective_crit_dps_100,
        ),
        current,
        candidate,
        verdict,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::poe2::models::SocketableSpec;

    fn iron_rune(pct: f64) -> SocketableSpec {
        SocketableSpec {
            id: "iron".into(),
            label: "Iron Rune".into(),
            inc_phys_pct: pct,
            ..SocketableSpec::default()
        }
    }

    #[test]
    fn exact_poe2_quality_and_iron_rune_formula() {
        // База+флэт: 50-150, локальный префикс +100% -> 100-300 при Q0, APS 1.5 -> 300 pDPS.
        // После 2x Iron Rune (+20% каждая -> итого +140%) и 20% Quality (мультипликативно):
        // 50 * 2.40 * 1.20 = 144, 150 * 2.40 * 1.20 = 432 -> avg = 288 -> 288 * 1.5 = 432.0 pDPS!
        let weapon = WeaponStats {
            physical: DamageRange::new(100.0, 300.0),
            attacks_per_second: 1.5,
            quality: 0,
            local_inc_phys_pct: 100.0,
            ..WeaponStats::default()
        };

        let result = simulate_upgrade(
            &weapon,
            &UpgradeSimulationInput {
                target_quality: 20,
                replace_existing_runes: false,
                sockets: vec![iron_rune(20.0), iron_rune(20.0)],
                extra_inc_phys_pct: 0.0,
                extra_inc_aps_pct: 0.0,
            },
        );

        assert!((result.original.phys_dps - 300.0).abs() < 1e-6);
        assert!((result.simulated_stats.physical.min - 144.0).abs() < 1e-6);
        assert!((result.simulated_stats.physical.max - 432.0).abs() < 1e-6);
        assert!((result.simulated.phys_dps - 432.0).abs() < 1e-6);
        assert!((result.delta_total_dps - 132.0).abs() < 1e-6);
        assert!((result.delta_total_pct - 44.0).abs() < 1e-6);
    }

    #[test]
    fn comparison_detects_upgrade_downgrade_and_sidegrade() {
        let a = WeaponStats {
            physical: DamageRange::new(100.0, 200.0),
            attacks_per_second: 1.5,
            ..WeaponStats::default()
        };
        let b = WeaponStats {
            physical: DamageRange::new(120.0, 240.0),
            attacks_per_second: 1.5,
            ..WeaponStats::default()
        };
        let cmp_up = compare_weapons(&a, &b);
        assert_eq!(cmp_up.verdict, ComparisonVerdict::Upgrade);
        assert!((cmp_up.delta_total_pct - 20.0).abs() < 1e-6);

        let cmp_down = compare_weapons(&b, &a);
        assert_eq!(cmp_down.verdict, ComparisonVerdict::Downgrade);

        let cmp_same = compare_weapons(&a, &a);
        assert_eq!(cmp_same.verdict, ComparisonVerdict::Sidegrade);
        assert!(cmp_same.delta_total_pct.abs() < 1e-6);
    }

    #[test]
    fn pct_delta_handles_zero_safely() {
        assert_eq!(pct_delta(0.0, 0.0), 0.0);
        assert_eq!(pct_delta(0.0, 50.0), 100.0);
        assert!((pct_delta(200.0, 250.0) - 25.0).abs() < 1e-6);
    }

    #[test]
    fn quiver_and_gear_bonuses_increase_weapon_dps() {
        let bow = WeaponStats {
            physical: DamageRange::new(50.0, 100.0),
            attacks_per_second: 1.2,
            crit_chance: 5.0,
            ..WeaponStats::default()
        };
        let bonuses = GearAttackBonuses {
            added_phys: DamageRange::new(10.0, 20.0),
            inc_attack_speed_pct: 10.0,
            inc_crit_chance_pct: 20.0,
            crit_damage_bonus_pct: 25.0,
            proj_skill_levels: 2,
            sources: vec!["Колчан".into()],
            ..GearAttackBonuses::default()
        };

        let res = calculate_dps_with_gear(&bow, &bonuses);
        // base avg = 75 * 1.2 = 90.0
        assert!((res.base.total_dps - 90.0).abs() < 1e-6);
        // combined avg = 90 * (1.2 * 1.1 = 1.32) = 118.8
        assert!((res.combined.total_dps - 118.8).abs() < 1e-6);
        assert!((res.combined.crit_chance - 6.0).abs() < 1e-6);
        assert_eq!(res.proj_skill_levels, 2);
        // effective crit dps = 118.8 * (1 + 0.06 * 1.25) = 118.8 * 1.075 = 127.71
        assert!((res.combined.effective_crit_dps_100 - 127.71).abs() < 1e-6);
    }
}
