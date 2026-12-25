import { useEffect, useState } from "react";
import { ArrowLeftRight, ClipboardPaste, Skull, Sparkles } from "lucide-react";
import {
  compareCasterWeapons,
  compareSpellWeapons,
  compareWeapons,
  simulateUpgrade,
} from "../lib/api";
import {
  deltaClass,
  fmtDps,
  fmtNum,
  fmtSignedDps,
  fmtSignedPct,
  rarityColor,
} from "../lib/format";
import type {
  CasterMode,
  CasterWeaponComparison,
  SkeletonArmyInput,
  SocketableSpec,
  SpellDpsInput,
  SpellWeaponComparison,
  WeaponComparison,
  WeaponStats,
} from "../types/poe2";

interface CompareViewProps {
  current: WeaponStats | null;
  candidate: WeaponStats | null;
  activeWeapon: WeaponStats | null;
  runes: SocketableSpec[];
  casterMode: CasterMode;
  onCasterModeChange: (mode: CasterMode) => void;
  spellInput: SpellDpsInput;
  skeletonInput: SkeletonArmyInput;
  onSwap: () => void;
  onPasteToSlot: (slot: "current" | "candidate") => void;
  onPasteTextToSlot: (slot: "current" | "candidate", text: string) => void;
  onTakeActiveToSlot: (slot: "current" | "candidate") => void;
}

interface SlotCardProps {
  label: string;
  stats: WeaponStats | null;
  dps: number | null;
  hasActiveWeapon: boolean;
  isSimActive: boolean;
  onClipboard: () => void;
  onTextPaste: (text: string) => void;
  onTakeActive: () => void;
}

function SlotCard({
  label,
  stats,
  dps,
  hasActiveWeapon,
  isSimActive,
  onClipboard,
  onTextPaste,
  onTakeActive,
}: SlotCardProps) {
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const borderColor = stats ? rarityColor(stats.rarity) : undefined;

  return (
    <div
      className="compare-slot"
      style={borderColor ? { borderColor: `color-mix(in srgb, ${borderColor} 40%, transparent)` } : undefined}
    >
      <div className="compare-slot-head">
        <h3 className="compare-slot-title">{label}</h3>
        <div className="inline-actions">
          <button type="button" className="btn btn-sm" onClick={onClipboard}>
            <ClipboardPaste size={12} />
            Из буфера
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setPasteBoxOpen((v) => !v)}
          >
            Текст
          </button>
          {hasActiveWeapon && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onTakeActive}>
              Из Кузницы
            </button>
          )}
        </div>
      </div>

      {stats ? (
        <>
          <div>
            <div className="compare-item-name" style={{ color: rarityColor(stats.rarity) }}>
              {stats.name || "Без названия"}
            </div>
            <div className="text-muted" style={{ fontSize: 12 }}>
              {stats.baseType} · Q{stats.quality}% · Гнёзд: {stats.sockets}
              {isSimActive ? " (при Q20 + 2× Железная)" : ""}
            </div>
          </div>

          <div className="tabular" style={{ fontSize: 26, fontWeight: 700, color: "var(--text-primary)" }}>
            {dps !== null ? fmtDps(dps) : "—"}{" "}
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>DPS</span>
          </div>
        </>
      ) : (
        <div className="text-muted" style={{ fontSize: 12.5, padding: "10px 0" }}>
          Слот пуст. Скопируй оружие в PoE2 или нажми «Из буфера».
        </div>
      )}

      {pasteBoxOpen && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <textarea
            className="raw-textarea"
            style={{ minHeight: 88 }}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Вставь сюда текст предмета из PoE2…"
            autoFocus
          />
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!draft.trim()}
              onClick={() => {
                onTextPaste(draft);
                setDraft("");
                setPasteBoxOpen(false);
              }}
            >
              Загрузить
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPasteBoxOpen(false)}
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CompareView({
  current,
  candidate,
  activeWeapon,
  runes,
  casterMode,
  onCasterModeChange,
  spellInput,
  skeletonInput,
  onSwap,
  onPasteToSlot,
  onPasteTextToSlot,
  onTakeActiveToSlot,
}: CompareViewProps) {
  const [fairMode, setFairMode] = useState(false);
  const [comparison, setComparison] = useState<WeaponComparison | null>(null);
  const [casterComparison, setCasterComparison] = useState<CasterWeaponComparison | null>(null);
  const [spellComparison, setSpellComparison] = useState<SpellWeaponComparison | null>(null);
  const [slotADps, setSlotADps] = useState<number | null>(null);
  const [slotBDps, setSlotBDps] = useState<number | null>(null);

  const isCasterPair =
    current !== null &&
    candidate !== null &&
    Boolean(current.kind && current.kind !== "martial") &&
    Boolean(candidate.kind && candidate.kind !== "martial");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!current && !candidate) {
        setComparison(null);
        setCasterComparison(null);
        setSpellComparison(null);
        setSlotADps(null);
        setSlotBDps(null);
        return;
      }

      if (isCasterPair && current && candidate) {
        if (casterMode === "spell") {
          const res = await compareSpellWeapons(current, candidate, spellInput);
          if (!cancelled) {
            setComparison(null);
            setCasterComparison(null);
            setSpellComparison(res);
            setSlotADps(res.current.totalDps);
            setSlotBDps(res.candidate.totalDps);
          }
        } else {
          const res = await compareCasterWeapons(current, candidate, skeletonInput);
          if (!cancelled) {
            setComparison(null);
            setSpellComparison(null);
            setCasterComparison(res);
            setSlotADps(res.currentArmy.totalDps);
            setSlotBDps(res.candidateArmy.totalDps);
          }
        }
        return;
      }
      setCasterComparison(null);
      setSpellComparison(null);

      const prepare = async (weapon: WeaponStats): Promise<WeaponStats> => {
        if (!fairMode || runes.length === 0) return weapon;
        const iron = runes.find((r) => r.id === "perfect_iron") ?? runes[0];
        const sim = await simulateUpgrade(weapon, {
          targetQuality: Math.max(weapon.quality, 20),
          replaceExistingRunes: false,
          sockets:
            weapon.detectedRunes.length === 0
              ? Array.from({ length: Math.max(weapon.sockets, 2) }, () => iron)
              : [],
          extraIncPhysPct: 0,
          extraIncApsPct: 0,
        });
        return sim.simulatedStats;
      };

      if (current && candidate) {
        const [left, right] = await Promise.all([prepare(current), prepare(candidate)]);
        const res = await compareWeapons(left, right);
        if (!cancelled) {
          setComparison(res);
          setSlotADps(res.current.totalDps);
          setSlotBDps(res.candidate.totalDps);
        }
      } else {
        const target = current ?? candidate!;
        const prepared = await prepare(target);
        const res = await compareWeapons(prepared, prepared);
        if (!cancelled) {
          setComparison(null);
          setSlotADps(current ? res.current.totalDps : null);
          setSlotBDps(candidate ? res.candidate.totalDps : null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current, candidate, fairMode, runes, isCasterPair, casterMode, spellInput, skeletonInput]);

  const activeVerdict = spellComparison?.verdict ?? casterComparison?.verdict ?? comparison?.verdict;
  const verdictText =
    activeVerdict === "upgrade"
      ? "Апгрейд"
      : activeVerdict === "downgrade"
      ? "Хуже текущего"
      : "Примерно равно";

  const relPct = (a: number, delta: number) =>
    a > 0 ? (delta / a) * 100 : delta > 0 ? 100 : delta < 0 ? -100 : 0;

  const rows = spellComparison
    ? [
        {
          label: `DPS (${spellComparison.current.spellLabel})`,
          a: spellComparison.current.totalDps,
          b: spellComparison.candidate.totalDps,
          delta: spellComparison.deltaDps,
          pct: spellComparison.deltaDpsPct,
          fmt: fmtDps,
          color: "var(--accent-sim)",
        },
        {
          label: "Средний удар",
          a: spellComparison.current.avgHit,
          b: spellComparison.candidate.avgHit,
          delta: spellComparison.deltaAvgHit,
          pct: relPct(spellComparison.current.avgHit, spellComparison.deltaAvgHit),
          fmt: fmtDps,
          color: "var(--dmg-cold)",
        },
        {
          label: "Кастов в секунду",
          a: spellComparison.current.castsPerSecond,
          b: spellComparison.candidate.castsPerSecond,
          delta: spellComparison.deltaCastsPerSec,
          pct: relPct(spellComparison.current.castsPerSecond, spellComparison.deltaCastsPerSec),
          fmt: (v: number) => fmtNum(v, 2),
          color: "var(--dmg-lightning)",
        },
        {
          label: "Шанс крита",
          a: spellComparison.current.critChance,
          b: spellComparison.candidate.critChance,
          delta: spellComparison.deltaCritChance,
          pct: relPct(spellComparison.current.critChance, spellComparison.deltaCritChance),
          fmt: (v: number) => `${fmtNum(v, 1)}%`,
          color: "var(--dmg-chaos)",
        },
        {
          label: "+Ур. к умению",
          a: spellComparison.current.weaponAppliedLevels,
          b: spellComparison.candidate.weaponAppliedLevels,
          delta: spellComparison.deltaAppliedLevels,
          pct: relPct(spellComparison.current.weaponAppliedLevels, spellComparison.deltaAppliedLevels),
          fmt: (v: number) => `+${Math.round(v)}`,
          color: "var(--accent-sim)",
        },
        {
          label: "Урон чар / стихии",
          a: spellComparison.current.weaponAppliedIncDmgPct,
          b: spellComparison.candidate.weaponAppliedIncDmgPct,
          delta: spellComparison.deltaAppliedIncDmgPct,
          pct: relPct(
            spellComparison.current.weaponAppliedIncDmgPct,
            spellComparison.deltaAppliedIncDmgPct
          ),
          fmt: (v: number) => `+${Math.round(v)}%`,
          color: "var(--dmg-fire)",
        },
        {
          label: "Доп. урон (Extra)",
          a: spellComparison.current.weaponExtraDmgPct,
          b: spellComparison.candidate.weaponExtraDmgPct,
          delta: spellComparison.deltaExtraDmgPct,
          pct: relPct(spellComparison.current.weaponExtraDmgPct, spellComparison.deltaExtraDmgPct),
          fmt: (v: number) => `+${Math.round(v)}%`,
          color: "var(--dmg-cold)",
        },
        {
          label: "Мана",
          a: current?.caster?.flatMana ?? 0,
          b: candidate?.caster?.flatMana ?? 0,
          delta: spellComparison.deltaMana,
          pct: relPct(current?.caster?.flatMana ?? 0, spellComparison.deltaMana),
          fmt: (v: number) => `+${Math.round(v)}`,
          color: "var(--dmg-cold)",
        },
      ]
    : casterComparison
    ? [
        {
          label: "DPS скелетов",
          a: casterComparison.currentArmy.totalDps,
          b: casterComparison.candidateArmy.totalDps,
          delta: casterComparison.deltaArmyDps,
          pct: casterComparison.deltaArmyPct,
          fmt: fmtDps,
          color: "var(--accent-sim)",
        },
        {
          label: "Дух",
          a: current?.caster?.spirit ?? 0,
          b: candidate?.caster?.spirit ?? 0,
          delta: casterComparison.deltaSpirit,
          pct:
            (current?.caster?.spirit ?? 0) > 0
              ? (casterComparison.deltaSpirit / (current?.caster?.spirit ?? 1)) * 100
              : casterComparison.deltaSpirit > 0
              ? 100
              : 0,
          fmt: (v: number) => `${Math.round(v)}`,
          color: "var(--dmg-cold)",
        },
        {
          label: "+Ур. приспешников",
          a: current?.caster?.minionSkillLevels ?? 0,
          b: candidate?.caster?.minionSkillLevels ?? 0,
          delta: casterComparison.deltaMinionLevels,
          pct:
            (current?.caster?.minionSkillLevels ?? 0) > 0
              ? (casterComparison.deltaMinionLevels / (current?.caster?.minionSkillLevels ?? 1)) * 100
              : casterComparison.deltaMinionLevels > 0
              ? 100
              : 0,
          fmt: (v: number) => `+${Math.round(v)}`,
          color: "var(--accent-sim)",
        },
        {
          label: "+Ур. чар",
          a: current?.caster?.spellSkillLevels ?? 0,
          b: candidate?.caster?.spellSkillLevels ?? 0,
          delta: casterComparison.deltaSpellLevels,
          pct:
            (current?.caster?.spellSkillLevels ?? 0) > 0
              ? (casterComparison.deltaSpellLevels / (current?.caster?.spellSkillLevels ?? 1)) * 100
              : casterComparison.deltaSpellLevels > 0
              ? 100
              : 0,
          fmt: (v: number) => `+${Math.round(v)}`,
          color: "var(--dmg-chaos)",
        },
        {
          label: "Урон чар %",
          a: current?.caster?.incSpellDamagePct ?? 0,
          b: candidate?.caster?.incSpellDamagePct ?? 0,
          delta: casterComparison.deltaSpellDamagePct,
          pct:
            (current?.caster?.incSpellDamagePct ?? 0) > 0
              ? (casterComparison.deltaSpellDamagePct / (current?.caster?.incSpellDamagePct ?? 1)) * 100
              : casterComparison.deltaSpellDamagePct > 0
              ? 100
              : 0,
          fmt: (v: number) => `${Math.round(v)}%`,
          color: "var(--dmg-fire)",
        },
        {
          label: "Скор. чар %",
          a: current?.caster?.incCastSpeedPct ?? 0,
          b: candidate?.caster?.incCastSpeedPct ?? 0,
          delta: casterComparison.deltaCastSpeedPct,
          pct:
            (current?.caster?.incCastSpeedPct ?? 0) > 0
              ? (casterComparison.deltaCastSpeedPct / (current?.caster?.incCastSpeedPct ?? 1)) * 100
              : casterComparison.deltaCastSpeedPct > 0
              ? 100
              : 0,
          fmt: (v: number) => `${Math.round(v)}%`,
          color: "var(--dmg-lightning)",
        },
      ]
    : comparison
    ? [
        {
          label: "Итого DPS",
          a: comparison.current.totalDps,
          b: comparison.candidate.totalDps,
          delta: comparison.deltaTotalDps,
          pct: comparison.deltaTotalPct,
          fmt: fmtDps,
          color: "var(--accent-sim)",
        },
        {
          label: "Физ. DPS",
          a: comparison.current.physDps,
          b: comparison.candidate.physDps,
          delta: comparison.deltaPhysDps,
          pct: comparison.deltaPhysPct,
          fmt: fmtDps,
          color: "var(--dmg-phys)",
        },
        {
          label: "Стих. DPS",
          a: comparison.current.eleDps,
          b: comparison.candidate.eleDps,
          delta: comparison.deltaEleDps,
          pct: comparison.deltaElePct,
          fmt: fmtDps,
          color: "var(--dmg-fire)",
        },
        {
          label: "Хаос DPS",
          a: comparison.current.chaosDps,
          b: comparison.candidate.chaosDps,
          delta: comparison.deltaChaosDps,
          pct: comparison.deltaChaosPct,
          fmt: fmtDps,
          color: "var(--dmg-chaos)",
        },
        {
          label: "Крит DPS (+100%)",
          a: comparison.current.effectiveCritDps100,
          b: comparison.candidate.effectiveCritDps100,
          delta: comparison.deltaEffectiveCritDps,
          pct: comparison.deltaEffectiveCritPct,
          fmt: fmtDps,
          color: "var(--accent-sim)",
        },
        {
          label: "Средний удар",
          a: comparison.current.avgHitTotal,
          b: comparison.candidate.avgHitTotal,
          delta: comparison.deltaAvgHit,
          pct: comparison.deltaAvgHitPct,
          fmt: fmtDps,
          color: "var(--text-secondary)",
        },
        {
          label: "Атак в секунду",
          a: comparison.current.attacksPerSecond,
          b: comparison.candidate.attacksPerSecond,
          delta: comparison.deltaAps,
          pct: comparison.deltaApsPct,
          fmt: (v: number) => fmtNum(v, 2),
          color: "var(--dmg-cold)",
        },
        {
          label: "Шанс крита",
          a: comparison.current.critChance,
          b: comparison.candidate.critChance,
          delta: comparison.deltaCritChance,
          pct: comparison.deltaCritPct,
          fmt: (v: number) => `${fmtNum(v, 2)}%`,
          color: "var(--dmg-lightning)",
        },
      ]
    : [];

  return (
    <div className="compare-wrap">
      <div className="compare-slots">
        <SlotCard
          label="Текущее оружие (A)"
          stats={current}
          dps={slotADps}
          hasActiveWeapon={activeWeapon !== null}
          isSimActive={fairMode && current !== null}
          onClipboard={() => onPasteToSlot("current")}
          onTextPaste={(t) => onPasteTextToSlot("current", t)}
          onTakeActive={() => onTakeActiveToSlot("current")}
        />
        <div className="compare-swap-col">
          <button
            type="button"
            className="btn"
            onClick={onSwap}
            disabled={!current && !candidate}
            title="Поменять текущее и кандидата местами"
          >
            <ArrowLeftRight size={15} />
          </button>
        </div>
        <SlotCard
          label="Кандидат (B)"
          stats={candidate}
          dps={slotBDps}
          hasActiveWeapon={activeWeapon !== null}
          isSimActive={fairMode && candidate !== null}
          onClipboard={() => onPasteToSlot("candidate")}
          onTextPaste={(t) => onPasteTextToSlot("candidate", t)}
          onTakeActive={() => onTakeActiveToSlot("candidate")}
        />
      </div>

      {spellComparison || casterComparison || comparison ? (
        <>
          <section className="verdict-row" aria-label="Результат сравнения">
            <div>
              <h2 className={`verdict-title tabular ${activeVerdict}`}>
                {verdictText}:{" "}
                {spellComparison
                  ? fmtSignedPct(spellComparison.deltaDpsPct)
                  : casterComparison
                  ? fmtSignedPct(casterComparison.deltaArmyPct)
                  : fmtSignedPct(comparison!.deltaTotalPct)}
              </h2>
              <div className="text-muted tabular" style={{ fontSize: 12.5, marginTop: 2 }}>
                {spellComparison ? (
                  <>
                    {spellComparison.current.spellLabel}: {fmtSignedDps(spellComparison.deltaDps)} DPS ·
                    Ур. {spellComparison.deltaAppliedLevels >= 0 ? "+" : ""}
                    {spellComparison.deltaAppliedLevels} · Урон{" "}
                    {spellComparison.deltaAppliedIncDmgPct >= 0 ? "+" : ""}
                    {Math.round(spellComparison.deltaAppliedIncDmgPct)}%
                  </>
                ) : casterComparison ? (
                  <>
                    Армия скелетов: {fmtSignedDps(casterComparison.deltaArmyDps)} DPS · Дух{" "}
                    {casterComparison.deltaSpirit >= 0 ? "+" : ""}
                    {Math.round(casterComparison.deltaSpirit)} · Ур. приспешников{" "}
                    {casterComparison.deltaMinionLevels >= 0 ? "+" : ""}
                    {casterComparison.deltaMinionLevels}
                  </>
                ) : (
                  <>
                    Разница B к A: {fmtSignedDps(comparison!.deltaTotalDps)} DPS · с критом{" "}
                    {fmtSignedDps(comparison!.deltaEffectiveCritDps)} (
                    {fmtSignedPct(comparison!.deltaEffectiveCritPct)})
                  </>
                )}
              </div>
            </div>

            {isCasterPair ? (
              <div className="caster-mode-switch" role="tablist" aria-label="Режим сравнения">
                <button
                  type="button"
                  role="tab"
                  aria-selected={casterMode === "spell"}
                  className={`caster-mode-btn ${casterMode === "spell" ? "active" : ""}`}
                  onClick={() => onCasterModeChange("spell")}
                >
                  <Sparkles size={12} />
                  Чары
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={casterMode === "minions"}
                  className={`caster-mode-btn ${casterMode === "minions" ? "active" : ""}`}
                  onClick={() => onCasterModeChange("minions")}
                >
                  <Skull size={12} />
                  Скелеты
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={`btn ${fairMode ? "btn-active" : ""}`}
                onClick={() => setFairMode((v) => !v)}
                title="Довести оба оружия до Q20 и заполнить пустые гнёзда идеальными железными рунами"
              >
                <Sparkles size={14} />
                Сравнить при Q20 + 2× Железная
              </button>
            )}
          </section>

          <section className="compare-table" aria-label="Разбивка метрик A и B">
            {rows.map((row) => {
              const max = Math.max(row.a, row.b, 0.0001);
              const tone = deltaClass(row.delta, 0.01);
              return (
                <div key={row.label} className="compare-metric-row">
                  <span className="compare-metric-label">{row.label}</span>
                  <span className="compare-num tabular compare-a">
                    <span className="compare-ab-tag">A</span>
                    {row.fmt(row.a)}
                  </span>
                  <div className="compare-bar-track" aria-hidden="true">
                    <div className="compare-bar-half left">
                      <div
                        className="compare-bar-fill"
                        style={{
                          width: `${(row.a / max) * 100}%`,
                          backgroundColor: row.color,
                          opacity: row.a >= row.b ? 1 : 0.4,
                        }}
                      />
                    </div>
                    <div className="compare-bar-half">
                      <div
                        className="compare-bar-fill"
                        style={{
                          width: `${(row.b / max) * 100}%`,
                          backgroundColor: row.color,
                          opacity: row.b >= row.a ? 1 : 0.4,
                        }}
                      />
                    </div>
                  </div>
                  <span className="compare-num left tabular compare-b">
                    <span className="compare-ab-tag">B</span>
                    {row.fmt(row.b)}
                  </span>
                  <span
                    className={`compare-delta-cell tabular ${
                      tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-muted"
                    }`}
                  >
                    {fmtSignedPct(row.pct)}
                  </span>
                </div>
              );
            })}
          </section>
        </>
      ) : (
        <div className="text-muted" style={{ fontSize: 12.5, textAlign: "center", padding: "18px 0" }}>
          Загрузи оружие в оба слота, чтобы увидеть сравнение. На этой вкладке авто-перехват Ctrl+C
          сразу добавляет предмет в «Кандидат» (B).
        </div>
      )}
    </div>
  );
}
