import { ArrowRight } from "lucide-react";
import { deltaClass, fmtDps, fmtNum, fmtSignedDps, fmtSignedPct } from "../lib/format";
import type { DpsBreakdown, UpgradeSimulationResult } from "../types/poe2";

interface DpsSummaryCardProps {
  dps: DpsBreakdown;
  simulation: UpgradeSimulationResult | null;
}

export function DpsSummaryCard({ dps, simulation }: DpsSummaryCardProps) {
  const activeSim =
    simulation && Math.abs(simulation.deltaTotalDps) > 0.05 ? simulation : null;
  const shown = activeSim ? activeSim.simulated : dps;
  const total = Math.max(shown.totalDps, 0.0001);

  const segments = [
    { key: "phys", label: "Phys", value: shown.physDps, color: "var(--dmg-phys)" },
    { key: "fire", label: "Fire", value: shown.fireDps, color: "var(--dmg-fire)" },
    { key: "cold", label: "Cold", value: shown.coldDps, color: "var(--dmg-cold)" },
    { key: "light", label: "Lightning", value: shown.lightningDps, color: "var(--dmg-lightning)" },
    {
      key: "eleU",
      label: "Elemental",
      value: shown.elementalUntypedDps,
      color: "var(--dmg-ele-untyped)",
    },
    { key: "chaos", label: "Chaos", value: shown.chaosDps, color: "var(--dmg-chaos)" },
  ].filter((s) => s.value > 0.05);

  const eleSubParts = [
    shown.fireDps > 0.05 ? `F ${fmtDps(shown.fireDps)}` : null,
    shown.coldDps > 0.05 ? `C ${fmtDps(shown.coldDps)}` : null,
    shown.lightningDps > 0.05 ? `L ${fmtDps(shown.lightningDps)}` : null,
    shown.elementalUntypedDps > 0.05 ? `E ${fmtDps(shown.elementalUntypedDps)}` : null,
  ].filter(Boolean);

  const simDeltaTone = activeSim ? deltaClass(activeSim.deltaTotalDps) : "flat";

  return (
    <section className="dps-summary" aria-label="Сводка DPS">
      <div className="dps-hero-row">
        <div className="dps-main-block">
          <span className="dps-eyebrow">
            {activeSim ? "Total DPS (текущий → симуляция)" : "Total DPS"}
          </span>
          <div className="dps-figure-row">
            <span className="dps-total tabular">{fmtDps(dps.totalDps)}</span>
            {activeSim && (
              <>
                <span className="dps-sim-arrow" aria-hidden="true">
                  <ArrowRight size={20} style={{ verticalAlign: "middle" }} />
                </span>
                <span className="dps-total-sim tabular">{fmtDps(activeSim.simulated.totalDps)}</span>
                <span className={`delta-badge tabular ${simDeltaTone}`}>
                  {fmtSignedDps(activeSim.deltaTotalDps)} ({fmtSignedPct(activeSim.deltaTotalPct)})
                </span>
              </>
            )}
          </div>
        </div>

        <div className="dps-crit-callout">
          <span className="dps-eyebrow">Крит DPS (+100% база)</span>
          <span className="dps-crit-value tabular">{fmtDps(shown.effectiveCritDps100)}</span>
          <span className="text-muted" style={{ fontSize: 11 }}>
            Crit {fmtNum(shown.critChance, 2)}% · ×{(1 + shown.critChance / 100).toFixed(2)}
          </span>
        </div>
      </div>

      {/* Пропорциональная полоса состава урона */}
      <div className="comp-bar-wrap">
        <div className="comp-bar" role="img" aria-label="Состав урона по стихиям">
          {segments.map((seg) => (
            <div
              key={seg.key}
              className="comp-seg"
              style={{
                width: `${(seg.value / total) * 100}%`,
                backgroundColor: seg.color,
              }}
              title={`${seg.label}: ${fmtDps(seg.value)} (${((seg.value / total) * 100).toFixed(1)}%)`}
            />
          ))}
        </div>
        <div className="comp-legend">
          {segments.length === 0 ? (
            <span className="text-muted">Урон не задан</span>
          ) : (
            segments.map((seg) => (
              <span key={seg.key} className="comp-legend-item tabular">
                <span className="legend-swatch" style={{ backgroundColor: seg.color }} />
                {seg.label} {fmtDps(seg.value)} ({((seg.value / total) * 100).toFixed(0)}%)
              </span>
            ))
          )}
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-tile phys">
          <span className="stat-tile-label">pDPS</span>
          <span className="stat-tile-val tabular">{fmtDps(shown.physDps)}</span>
          <span className="stat-tile-sub tabular">avg {fmtDps(shown.avgHitPhys)}</span>
        </div>

        <div className="stat-tile ele">
          <span className="stat-tile-label">eDPS</span>
          <span className="stat-tile-val tabular">{fmtDps(shown.eleDps)}</span>
          <span className="stat-tile-sub tabular" title={eleSubParts.join(" · ")}>
            {eleSubParts.length > 0 ? eleSubParts.join(" · ") : "—"}
          </span>
        </div>

        <div className="stat-tile chaos">
          <span className="stat-tile-label">cDPS</span>
          <span className="stat-tile-val tabular">{fmtDps(shown.chaosDps)}</span>
          <span className="stat-tile-sub tabular">avg {fmtDps(shown.avgHitChaos)}</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile-label">APS</span>
          <span className="stat-tile-val tabular">{fmtNum(shown.attacksPerSecond, 2)}</span>
          <span className="stat-tile-sub">атак / сек</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile-label">Crit %</span>
          <span className="stat-tile-val tabular">{fmtNum(shown.critChance, 2)}%</span>
          <span className="stat-tile-sub">шанс крита</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile-label">Avg Hit</span>
          <span className="stat-tile-val tabular">{fmtDps(shown.avgHitTotal)}</span>
          <span className="stat-tile-sub">за удар</span>
        </div>
      </div>
    </section>
  );
}
