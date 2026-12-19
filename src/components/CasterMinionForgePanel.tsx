import { useState } from "react";
import { ChevronDown, ChevronUp, Minus, Plus } from "lucide-react";
import { fmtDps } from "../lib/format";
import type {
  SkeletonArmyDpsResult,
  SkeletonArmyInput,
  SkeletonCatalogEntry,
  SkeletonType,
  WeaponStats,
} from "../types/poe2";

interface CasterMinionForgePanelProps {
  weapon: WeaponStats;
  catalog: SkeletonCatalogEntry[];
  input: SkeletonArmyInput;
  result: SkeletonArmyDpsResult | null;
  gearSpirit: number;
  onChange: (next: SkeletonArmyInput) => void;
}

const ELE_COLOR: Record<string, string> = {
  phys: "var(--dmg-phys)",
  fire: "var(--dmg-fire)",
  cold: "var(--dmg-cold)",
  lightning: "var(--dmg-lightning)",
  chaos: "var(--dmg-chaos)",
};

export function CasterMinionForgePanel({
  weapon,
  catalog,
  input,
  result,
  gearSpirit,
  onChange,
}: CasterMinionForgePanelProps) {
  const [treeOpen, setTreeOpen] = useState(false);
  const c = weapon.caster;

  const getCount = (kind: SkeletonType) =>
    input.selections.find((s) => s.kind === kind)?.count ?? 0;

  const setCount = (kind: SkeletonType, nextCount: number) => {
    const clamped = Math.max(0, Math.min(20, Math.round(nextCount)));
    const others = input.selections.filter((s) => s.kind !== kind);
    const selections = clamped > 0 ? [...others, { kind, count: clamped }] : others;
    onChange({ ...input, selections });
  };

  const applyPreset = (selections: Array<{ kind: SkeletonType; count: number }>) => {
    onChange({ ...input, selections });
  };

  const total = Math.max(result?.totalDps ?? 0, 0.0001);
  const segments = result
    ? [
        { key: "phys", label: "Физ.", value: result.physDps, color: "var(--dmg-phys)" },
        { key: "fire", label: "Огонь", value: result.fireDps, color: "var(--dmg-fire)" },
        { key: "cold", label: "Холод", value: result.coldDps, color: "var(--dmg-cold)" },
        { key: "light", label: "Молния", value: result.lightningDps, color: "var(--dmg-lightning)" },
        { key: "chaos", label: "Хаос", value: result.chaosDps, color: "var(--dmg-chaos)" },
      ].filter((s) => s.value > 0.05)
    : [];

  const allyIncDmg = (c?.minionIncDamagePct ?? 0) + (c?.allyIncDamagePct ?? 0);
  const allyIncSpd = Math.max(c?.allyIncAttackSpeedPct ?? 0, c?.allyIncCastSpeedPct ?? 0);
  const spiritPct =
    result && result.spiritAvailable > 0
      ? Math.min(100, (result.spiritUsed / result.spiritAvailable) * 100)
      : 0;

  return (
    <div className="forge-pane">
      {/* Сводка армии скелетов */}
      <section className="forge-section" aria-label="DPS армии скелетов">
        <div className="dps-readout-row">
          <div className="dps-figures">
            <span className="dps-big tabular">{fmtDps(result?.totalDps ?? 0)}</span>
            <span className="dps-unit">DPS скелетов</span>
            {result && result.totalMinions > 0 && (
              <span className="delta-pill flat tabular">
                {result.totalMinions} шт. · ур. {result.effectiveGemLevel}
              </span>
            )}
          </div>
        </div>

        {/* Полоса духа */}
        {result && (
          <div className="spirit-meter">
            <div className="spirit-meter-head tabular">
              <span>
                Дух:{" "}
                <strong className={result.overSpirit ? "text-down" : ""}>
                  {Math.round(result.spiritUsed)}
                </strong>{" "}
                / {Math.round(result.spiritAvailable)}
                {c?.spirit ? ` (предмет +${Math.round(c.spirit)})` : ""}
                {gearSpirit > 0 ? ` (броня +${Math.round(gearSpirit)})` : ""}
              </span>
              <span className={result.overSpirit ? "text-down" : "text-muted"}>
                {result.overSpirit
                  ? `Не хватает ${Math.round(Math.abs(result.spiritRemaining))}`
                  : `Свободно ${Math.round(result.spiritRemaining)}`}
                {result.freeWarriors > 0 ? ` · ${result.freeWarriors} воина бесплатно` : ""}
              </span>
            </div>
            <div className="comp-bar">
              <div
                className="comp-seg"
                style={{
                  width: `${spiritPct}%`,
                  backgroundColor: result.overSpirit ? "var(--downgrade)" : "var(--accent-sim)",
                }}
              />
            </div>
          </div>
        )}

        {/* Состав урона */}
        <div className="comp-wrap">
          <div className="comp-bar" role="img" aria-label="Состав урона скелетов">
            {segments.map((seg) => (
              <div
                key={seg.key}
                className="comp-seg"
                style={{ width: `${(seg.value / total) * 100}%`, backgroundColor: seg.color }}
              />
            ))}
          </div>
          <div className="comp-legend">
            {segments.length === 0 ? (
              <span className="text-muted">Выбери количество скелетов ниже</span>
            ) : (
              segments.map((seg) => (
                <span key={seg.key} className="comp-legend-item tabular">
                  <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                  {seg.label} {fmtDps(seg.value)} ({((seg.value / total) * 100).toFixed(0)}%)
                </span>
              ))
            )}
          </div>
        </div>

        {/* Ключевые статы жезла / скипетра */}
        <div className="metrics-strip">
          <div className="metric-item">
            <span className="metric-label">Ур. присп.</span>
            <span className="metric-val tabular" style={{ color: "var(--accent-sim)" }}>
              +{c?.minionSkillLevels ?? 0}
            </span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Урон присп.</span>
            <span className="metric-val tabular">+{Math.round(allyIncDmg)}%</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Скор. союзн.</span>
            <span className="metric-val tabular">+{Math.round(allyIncSpd)}%</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Урон чар</span>
            <span className="metric-val tabular">+{Math.round(c?.incSpellDamagePct ?? 0)}%</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Скор. чар / Ур.</span>
            <span className="metric-val tabular">
              +{Math.round(c?.incCastSpeedPct ?? 0)}% / +{c?.spellSkillLevels ?? 0}
            </span>
          </div>
        </div>
      </section>

      {/* Выбор армии скелетов */}
      <section className="forge-section" aria-label="Выбор скелетов">
        <div className="section-heading-row">
          <h2 className="section-heading">Армия скелетов</h2>
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => applyPreset([{ kind: "arsonist", count: 4 }, { kind: "warrior", count: 2 }])}
            >
              4 Поджиг. + 2 Воина
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => applyPreset([{ kind: "sniper", count: 4 }])}
            >
              4 Снайпера
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => applyPreset([{ kind: "frostMage", count: 4 }])}
            >
              4 Мага холода
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => applyPreset([])}
            >
              Сброс
            </button>
          </div>
        </div>

        <div className="field-grid">
          <label className="field-label">
            Уровень камней скелетов (эффект. {result?.effectiveGemLevel ?? input.gemLevel})
            <input
              type="number"
              min={1}
              max={30}
              className="num-input"
              value={input.gemLevel}
              onChange={(e) =>
                onChange({ ...input, gemLevel: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })
              }
            />
          </label>
          <label className="field-label">
            Базовый дух персонажа (без предмета и брони)
            <input
              type="number"
              min={0}
              className="num-input"
              value={input.baseSpirit}
              onChange={(e) =>
                onChange({ ...input, baseSpirit: Math.max(0, Number(e.target.value) || 0) })
              }
            />
          </label>
        </div>

        <div className="skeleton-list">
          {catalog.map((sk) => {
            const count = getCount(sk.kind);
            const row = result?.rows.find((r) => r.kind === sk.kind);
            return (
              <div key={sk.kind} className={`skeleton-row ${count > 0 ? "active" : ""}`}>
                <div className="skeleton-meta">
                  <span className="legend-dot" style={{ backgroundColor: ELE_COLOR[sk.element] ?? "var(--dmg-phys)" }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="skeleton-name">{sk.label}</div>
                    <div className="skeleton-role">
                      {sk.role}
                      {row ? ` · ${Math.round(row.spiritEach)} духа` : ""}
                    </div>
                  </div>
                </div>

                <div className="skeleton-stepper">
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ padding: "2px 6px" }}
                    onClick={() => setCount(sk.kind, count - 1)}
                    disabled={count === 0}
                    aria-label={`Уменьшить ${sk.label}`}
                  >
                    <Minus size={12} />
                  </button>
                  <span className="skeleton-count tabular">{count}</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ padding: "2px 6px" }}
                    onClick={() => setCount(sk.kind, count + 1)}
                    aria-label={`Увеличить ${sk.label}`}
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <div className="skeleton-dps tabular">
                  <strong>{row && count > 0 ? fmtDps(row.totalDps) : "—"}</strong>
                  <span className="text-muted" style={{ fontSize: 10.5 }}>
                    {row ? `${fmtDps(row.dpsEach)} / шт.` : ""}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <button
            type="button"
            className="tt-expand-btn"
            style={{ paddingLeft: 0 }}
            onClick={() => setTreeOpen((v) => !v)}
          >
            {treeOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            Бонусы с дерева и других вещей
          </button>
          {treeOpen && (
            <div className="field-grid-3" style={{ marginTop: 8 }}>
              <label className="field-label">
                +% урон присп.
                <input
                  type="number"
                  className="num-input"
                  value={input.extraMinionDamagePct}
                  onChange={(e) =>
                    onChange({ ...input, extraMinionDamagePct: Number(e.target.value) || 0 })
                  }
                />
              </label>
              <label className="field-label">
                +% скорость присп.
                <input
                  type="number"
                  className="num-input"
                  value={input.extraMinionSpeedPct}
                  onChange={(e) =>
                    onChange({ ...input, extraMinionSpeedPct: Number(e.target.value) || 0 })
                  }
                />
              </label>
              <label className="field-label">
                +ур. с др. слотов
                <input
                  type="number"
                  min={0}
                  className="num-input"
                  value={input.extraMinionLevels}
                  onChange={(e) =>
                    onChange({ ...input, extraMinionLevels: Math.max(0, Number(e.target.value) || 0) })
                  }
                />
              </label>
            </div>
          )}
        </div>

        <p className="text-muted" style={{ fontSize: 11.5, margin: 0 }}>
          Оценочный расчёт DPS по масштабированию уровней PoE2 и модам предмета/присутствия —
          удобно сравнивать жезлы и скипетры между собой.
        </p>
      </section>
    </div>
  );
}
