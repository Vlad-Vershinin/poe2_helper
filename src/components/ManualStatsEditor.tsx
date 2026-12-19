import type { DamageRange, WeaponStats } from "../types/poe2";

interface ManualStatsEditorProps {
  stats: WeaponStats;
  onChange: (next: WeaponStats) => void;
}

type RangeKey = "physical" | "fire" | "cold" | "lightning" | "chaos";

const DAMAGE_ROWS: Array<{ key: RangeKey; label: string; color: string }> = [
  { key: "physical", label: "Физический", color: "var(--dmg-phys)" },
  { key: "fire", label: "Огонь", color: "var(--dmg-fire)" },
  { key: "cold", label: "Холод", color: "var(--dmg-cold)" },
  { key: "lightning", label: "Молния", color: "var(--dmg-lightning)" },
  { key: "chaos", label: "Хаос", color: "var(--dmg-chaos)" },
];

function toNum(raw: string): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function roundForInput(value: number): number {
  return Math.round(value * 100) / 100;
}

export function ManualStatsEditor({ stats, onChange }: ManualStatsEditorProps) {
  const updateRange = (key: RangeKey, side: "min" | "max", value: string) => {
    const current: DamageRange = stats[key];
    onChange({
      ...stats,
      [key]: { ...current, [side]: toNum(value) },
    });
  };

  return (
    <section className="drawer" aria-label="Ручное редактирование характеристик">
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {DAMAGE_ROWS.map((row) => (
          <div key={row.key} className="dmg-row">
            <span className="dmg-row-label">
              <span className="legend-dot" style={{ backgroundColor: row.color }} />
              {row.label}
            </span>
            <input
              type="number"
              min={0}
              step={1}
              className="num-input"
              aria-label={`${row.label} мин.`}
              value={roundForInput(stats[row.key].min)}
              onChange={(e) => updateRange(row.key, "min", e.target.value)}
            />
            <span className="dmg-dash">–</span>
            <input
              type="number"
              min={0}
              step={1}
              className="num-input"
              aria-label={`${row.label} макс.`}
              value={roundForInput(stats[row.key].max)}
              onChange={(e) => updateRange(row.key, "max", e.target.value)}
            />
          </div>
        ))}
      </div>

      <div
        className="field-grid-3"
        style={{ paddingTop: 10, borderTop: "1px solid var(--line-subtle)" }}
      >
        <label className="field-label">
          Атак/сек
          <input
            type="number"
            min={0}
            step={0.01}
            className="num-input"
            value={roundForInput(stats.attacksPerSecond)}
            onChange={(e) => onChange({ ...stats, attacksPerSecond: toNum(e.target.value) })}
          />
        </label>
        <label className="field-label">
          Крит %
          <input
            type="number"
            min={0}
            max={100}
            step={0.1}
            className="num-input"
            value={roundForInput(stats.critChance)}
            onChange={(e) => onChange({ ...stats, critChance: toNum(e.target.value) })}
          />
        </label>
        <label className="field-label">
          Качество %
          <input
            type="number"
            min={0}
            max={30}
            step={1}
            className="num-input"
            value={stats.quality}
            onChange={(e) =>
              onChange({ ...stats, quality: Math.min(30, Math.round(toNum(e.target.value))) })
            }
          />
        </label>
        <label className="field-label" title="Локальный % увеличения физического урона (моды + руны)">
          Лок. +% физ.
          <input
            type="number"
            min={0}
            step={1}
            className="num-input"
            value={roundForInput(stats.localIncPhysPct)}
            onChange={(e) => onChange({ ...stats, localIncPhysPct: toNum(e.target.value) })}
          />
        </label>
        <label className="field-label" title="Локальный % повышения скорости атаки">
          Лок. +% скор.
          <input
            type="number"
            min={0}
            step={1}
            className="num-input"
            value={roundForInput(stats.localIncApsPct)}
            onChange={(e) => onChange({ ...stats, localIncApsPct: toNum(e.target.value) })}
          />
        </label>
        <label className="field-label">
          Гнёзда
          <input
            type="number"
            min={0}
            max={4}
            step={1}
            className="num-input"
            value={stats.sockets}
            onChange={(e) =>
              onChange({ ...stats, sockets: Math.min(4, Math.round(toNum(e.target.value))) })
            }
          />
        </label>
      </div>
    </section>
  );
}
