import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Minus, Plus, Skull, Sparkles } from "lucide-react";
import { fmtDps, fmtNum } from "../lib/format";
import type {
  CasterMode,
  SkeletonArmyDpsResult,
  SkeletonArmyInput,
  SkeletonCatalogEntry,
  SkeletonType,
  SpellCatalogEntry,
  SpellDpsInput,
  SpellDpsResult,
  SpellElement,
  WeaponStats,
} from "../types/poe2";

interface CasterMinionForgePanelProps {
  weapon: WeaponStats;
  mode: CasterMode;
  onModeChange: (mode: CasterMode) => void;
  spellCatalog: SpellCatalogEntry[];
  spellInput: SpellDpsInput;
  spellResult: SpellDpsResult | null;
  onSpellInputChange: (next: SpellDpsInput) => void;
  catalog: SkeletonCatalogEntry[];
  input: SkeletonArmyInput;
  result: SkeletonArmyDpsResult | null;
  gearSpirit: number;
  onChange: (next: SkeletonArmyInput) => void;
}

const ELE_COLOR: Record<string, string> = {
  phys: "var(--dmg-phys)",
  physical: "var(--dmg-phys)",
  fire: "var(--dmg-fire)",
  cold: "var(--dmg-cold)",
  lightning: "var(--dmg-lightning)",
  chaos: "var(--dmg-chaos)",
};

const ELEMENT_TABS: Array<{ key: SpellElement; label: string; color: string }> = [
  { key: "cold", label: "Холод", color: "var(--dmg-cold)" },
  { key: "fire", label: "Огонь", color: "var(--dmg-fire)" },
  { key: "lightning", label: "Молния", color: "var(--dmg-lightning)" },
  { key: "chaos", label: "Хаос", color: "var(--dmg-chaos)" },
  { key: "physical", label: "Физика", color: "var(--dmg-phys)" },
];

export function CasterMinionForgePanel({
  weapon,
  mode,
  onModeChange,
  spellCatalog,
  spellInput,
  spellResult,
  onSpellInputChange,
  catalog,
  input,
  result,
  gearSpirit,
  onChange,
}: CasterMinionForgePanelProps) {
  const [treeOpen, setTreeOpen] = useState(false);
  const [spellTreeOpen, setSpellTreeOpen] = useState(false);
  const c = weapon.caster;

  const isCustomSpell = spellInput.spellId === "custom";
  const activeElement: SpellElement = isCustomSpell
    ? spellInput.element
    : spellCatalog.find((s) => s.id === spellInput.spellId)?.element ?? spellInput.element;
  const elementSpells = spellCatalog.filter((s) => s.element === activeElement);

  const handleSelectElement = (el: SpellElement) => {
    if (isCustomSpell) {
      onSpellInputChange({ ...spellInput, element: el });
      return;
    }
    const first = spellCatalog.find((s) => s.element === el);
    onSpellInputChange({
      ...spellInput,
      element: el,
      spellId: first ? first.id : spellInput.spellId,
    });
  };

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

  const spellTotal = Math.max(spellResult?.totalDps ?? 0, 0.0001);
  const spellSegments = spellResult
    ? [
        { key: "cold", label: "Холод", value: spellResult.coldDps, color: "var(--dmg-cold)" },
        { key: "fire", label: "Огонь", value: spellResult.fireDps, color: "var(--dmg-fire)" },
        { key: "light", label: "Молния", value: spellResult.lightningDps, color: "var(--dmg-lightning)" },
        { key: "chaos", label: "Хаос", value: spellResult.chaosDps, color: "var(--dmg-chaos)" },
        { key: "phys", label: "Физ.", value: spellResult.physDps, color: "var(--dmg-phys)" },
      ].filter((s) => s.value > 0.05)
    : [];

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
      {/* Переключатель режима: Чары (Маг) ↔ Скелеты */}
      <div className="caster-mode-bar">
        <div className="caster-mode-switch" role="tablist" aria-label="Режим расчёта для посохов и жезлов">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "spell"}
            className={`caster-mode-btn ${mode === "spell" ? "active" : ""}`}
            onClick={() => onModeChange("spell")}
          >
            <Sparkles size={13} />
            Чары (Маг)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "minions"}
            className={`caster-mode-btn ${mode === "minions" ? "active" : ""}`}
            onClick={() => onModeChange("minions")}
          >
            <Skull size={13} />
            Скелеты
          </button>
        </div>
        <span className="text-muted" style={{ fontSize: 11.5 }}>
          {mode === "spell"
            ? "Посохи и жезлы заклинателя"
            : "Скипетры и жезлы некроманта"}
        </span>
      </div>

      {mode === "spell" ? (
        <>
          {/* Сводка DPS заклинания */}
          <section className="forge-section" aria-label="DPS заклинания">
            <div className="dps-readout-row">
              <div className="dps-figures">
                <span className="dps-big tabular">{fmtDps(spellResult?.totalDps ?? 0)}</span>
                <span className="dps-unit">DPS чар</span>
                {spellResult && (
                  <span className="delta-pill flat tabular">
                    {spellResult.spellLabel} · ур. {spellResult.effectiveGemLevel}
                  </span>
                )}
                {spellResult && spellResult.weaponDpsGainPct > 0.5 && (
                  <span
                    className="delta-pill up tabular"
                    title="Прирост урона выбранного заклинания от этого посоха / жезла относительно пустых рук"
                  >
                    вклад оружия +{spellResult.weaponDpsGainPct.toFixed(0)}%
                  </span>
                )}
              </div>
            </div>

            {/* Состав урона */}
            <div className="comp-wrap">
              <div className="comp-bar" role="img" aria-label="Состав урона заклинания">
                {spellSegments.map((seg) => (
                  <div
                    key={seg.key}
                    className="comp-seg"
                    style={{
                      width: `${(seg.value / spellTotal) * 100}%`,
                      backgroundColor: seg.color,
                    }}
                  />
                ))}
              </div>
              <div className="comp-legend">
                {spellSegments.map((seg) => (
                  <span key={seg.key} className="comp-legend-item tabular">
                    <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                    {seg.label} {fmtDps(seg.value)} ({((seg.value / spellTotal) * 100).toFixed(0)}%)
                  </span>
                ))}
              </div>
            </div>

            {/* Ключевые статы посоха / жезла, действующие на выбранное заклинание */}
            <div className="metrics-strip">
              <div className="metric-item">
                <span className="metric-label">Ур. чар</span>
                <span
                  className="metric-val tabular"
                  style={{
                    color: (spellResult?.weaponAppliedLevels ?? 0) > 0 ? "var(--accent-sim)" : undefined,
                  }}
                >
                  +{spellResult?.weaponAppliedLevels ?? 0}
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Урон (подх.)</span>
                <span className="metric-val tabular">
                  +{Math.round(spellResult?.weaponAppliedIncDmgPct ?? 0)}%
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Доп. урон</span>
                <span className="metric-val tabular">
                  +{Math.round(spellResult?.weaponExtraDmgPct ?? 0)}%
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Каст/сек</span>
                <span className="metric-val tabular">
                  {fmtNum(spellResult?.castsPerSecond ?? 0, 2)}
                  {(spellResult?.weaponCastSpeedPct ?? 0) > 0
                    ? ` (+${Math.round(spellResult!.weaponCastSpeedPct)}%)`
                    : ""}
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Крит / Бонус</span>
                <span className="metric-val tabular">
                  {fmtNum(spellResult?.critChance ?? 0, 1)}% / +
                  {Math.round(spellResult?.critDamageBonusPct ?? 100)}%
                </span>
              </div>
              {(c?.flatMana ?? 0) > 0 && (
                <div className="metric-item">
                  <span className="metric-label">Мана</span>
                  <span className="metric-val tabular" style={{ color: "var(--dmg-cold)" }}>
                    +{Math.round(c!.flatMana)}
                  </span>
                </div>
              )}
            </div>

            {spellResult && spellResult.ignoredModNotes.length > 0 && (
              <div className="spell-mismatch-note" role="note">
                <AlertTriangle size={14} className="spell-mismatch-icon" aria-hidden="true" />
                <div>
                  {spellResult.ignoredModNotes.map((note, idx) => (
                    <div key={idx}>{note}</div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Выбор стихии и заклинания */}
          <section className="forge-section" aria-label="Выбор заклинания">
            <div className="section-heading-row">
              <h2 className="section-heading">Заклинание для оценки</h2>
              <button
                type="button"
                className={`btn btn-sm ${isCustomSpell ? "btn-active" : "btn-ghost"}`}
                onClick={() =>
                  onSpellInputChange({
                    ...spellInput,
                    spellId: isCustomSpell
                      ? elementSpells[0]?.id ?? "frostbolt"
                      : "custom",
                  })
                }
              >
                {isCustomSpell ? "← Из списка PoE2" : "Свои цифры из игры"}
              </button>
            </div>

            {/* Стихии */}
            <div className="element-pill-row" role="group" aria-label="Стихия заклинания">
              {ELEMENT_TABS.map((el) => {
                const active = activeElement === el.key;
                return (
                  <button
                    key={el.key}
                    type="button"
                    className={`element-pill ${active ? "active" : ""}`}
                    onClick={() => handleSelectElement(el.key)}
                  >
                    <span className="legend-dot" style={{ backgroundColor: el.color }} />
                    {el.label}
                  </button>
                );
              })}
            </div>

            {!isCustomSpell ? (
              <>
                <div className="spell-pill-row">
                  {elementSpells.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      className={`btn btn-sm ${spellInput.spellId === sp.id ? "btn-active" : ""}`}
                      onClick={() =>
                        onSpellInputChange({
                          ...spellInput,
                          element: sp.element,
                          spellId: sp.id,
                        })
                      }
                      title={`${sp.role} · каст ${sp.baseCastTime}с · крит ${sp.baseCrit}%`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>

                <div className="field-grid">
                  <label className="field-label">
                    Уровень камня (эффект. {spellResult?.effectiveGemLevel ?? spellInput.gemLevel})
                    <input
                      type="number"
                      min={1}
                      max={30}
                      className="num-input"
                      value={spellInput.gemLevel}
                      onChange={(e) =>
                        onSpellInputChange({
                          ...spellInput,
                          gemLevel: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                        })
                      }
                    />
                  </label>
                  <label className="field-label">
                    Средний удар (с критом)
                    <div className="num-readonly tabular">
                      {fmtDps(spellResult?.avgHit ?? 0)} за каст · без крита{" "}
                      {fmtDps(spellResult?.hitDpsNoCrit ?? 0)} DPS
                    </div>
                  </label>
                </div>
              </>
            ) : (
              <div className="field-grid-3">
                <label className="field-label">
                  Баз. урон за удар
                  <input
                    type="number"
                    min={1}
                    className="num-input"
                    value={spellInput.customBaseHit}
                    onChange={(e) =>
                      onSpellInputChange({
                        ...spellInput,
                        customBaseHit: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </label>
                <label className="field-label">
                  Время каста (сек)
                  <input
                    type="number"
                    min={0.1}
                    max={10}
                    step={0.05}
                    className="num-input"
                    value={spellInput.customCastTime}
                    onChange={(e) =>
                      onSpellInputChange({
                        ...spellInput,
                        customCastTime: Math.max(0.1, Number(e.target.value) || 0.85),
                      })
                    }
                  />
                </label>
                <label className="field-label">
                  Базовый крит (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    className="num-input"
                    value={spellInput.customCritChance}
                    onChange={(e) =>
                      onSpellInputChange({
                        ...spellInput,
                        customCritChance: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                  />
                </label>
              </div>
            )}

            <div>
              <button
                type="button"
                className="tt-expand-btn"
                style={{ paddingLeft: 0 }}
                onClick={() => setSpellTreeOpen((v) => !v)}
              >
                {spellTreeOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                База с дерева и других вещей (+{Math.round(spellInput.treeIncDamagePct)}% урон · +
                {Math.round(spellInput.treeCastSpeedPct)}% каст)
              </button>
              {spellTreeOpen && (
                <div className="field-grid-3" style={{ marginTop: 8 }}>
                  <label className="field-label">
                    +% урон с дерева
                    <input
                      type="number"
                      className="num-input"
                      value={spellInput.treeIncDamagePct}
                      onChange={(e) =>
                        onSpellInputChange({
                          ...spellInput,
                          treeIncDamagePct: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="field-label">
                    +% скорость каста
                    <input
                      type="number"
                      className="num-input"
                      value={spellInput.treeCastSpeedPct}
                      onChange={(e) =>
                        onSpellInputChange({
                          ...spellInput,
                          treeCastSpeedPct: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="field-label">
                    +ур. с др. слотов
                    <input
                      type="number"
                      min={0}
                      className="num-input"
                      value={spellInput.extraSpellLevels}
                      onChange={(e) =>
                        onSpellInputChange({
                          ...spellInput,
                          extraSpellLevels: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                    />
                  </label>
                  <label className="field-label">
                    +% шанс крита
                    <input
                      type="number"
                      className="num-input"
                      value={spellInput.treeCritChancePct}
                      onChange={(e) =>
                        onSpellInputChange({
                          ...spellInput,
                          treeCritChancePct: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="field-label">
                    +% бонус крита
                    <input
                      type="number"
                      className="num-input"
                      value={spellInput.treeCritBonusPct}
                      onChange={(e) =>
                        onSpellInputChange({
                          ...spellInput,
                          treeCritBonusPct: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                </div>
              )}
            </div>

            <p className="text-muted" style={{ fontSize: 11.5, margin: 0 }}>
              Оценочный расчёт DPS заклинания с учётом +уровней нужной стихии, % урона, Gain as Extra,
              скорости каста и крита — удобно сравнивать посохи и жезлы на вкладке «Сравнение».
            </p>
          </section>
        </>
      ) : (
        <>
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
                  onClick={() =>
                    applyPreset([
                      { kind: "arsonist", count: 4 },
                      { kind: "warrior", count: 2 },
                    ])
                  }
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
                    onChange({
                      ...input,
                      gemLevel: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                    })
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
                      <span
                        className="legend-dot"
                        style={{ backgroundColor: ELE_COLOR[sk.element] ?? "var(--dmg-phys)" }}
                      />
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
                        onChange({
                          ...input,
                          extraMinionLevels: Math.max(0, Number(e.target.value) || 0),
                        })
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
        </>
      )}
    </div>
  );
}
