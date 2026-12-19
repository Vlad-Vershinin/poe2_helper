import { ArrowRight, RotateCcw } from "lucide-react";
import { deltaClass, fmtDps, fmtNum, fmtSignedDps, fmtSignedPct } from "../lib/format";
import type {
  CombinedDpsResult,
  DpsBreakdown,
  SocketableSpec,
  UpgradeSimulationInput,
  UpgradeSimulationResult,
  WeaponStats,
} from "../types/poe2";

interface DpsForgePanelProps {
  stats: WeaponStats;
  dps: DpsBreakdown;
  combinedDps: CombinedDpsResult | null;
  includeGearInDps: boolean;
  onToggleIncludeGear: () => void;
  runes: SocketableSpec[];
  simInput: UpgradeSimulationInput;
  result: UpgradeSimulationResult | null;
  focusedSocketIndex: number | null;
  socketRefs: React.MutableRefObject<Array<HTMLSelectElement | null>>;
  onSimChange: (next: UpgradeSimulationInput) => void;
  onSimReset: () => void;
}

export function DpsForgePanel({
  stats,
  dps,
  combinedDps,
  includeGearInDps,
  onToggleIncludeGear,
  runes,
  simInput,
  result,
  focusedSocketIndex,
  socketRefs,
  onSimChange,
  onSimReset,
}: DpsForgePanelProps) {
  const hasSimDelta = result !== null && Math.abs(result.deltaTotalDps) > 0.05;
  const hasGearBonus =
    combinedDps !== null &&
    (combinedDps.sources.length > 0 || combinedDps.projSkillLevels > 0);
  const showGearDps = includeGearInDps && hasGearBonus && combinedDps !== null && !hasSimDelta;
  const shown = showGearDps && combinedDps ? combinedDps.combined : hasSimDelta && result ? result.simulated : dps;
  const total = Math.max(shown.totalDps, 0.0001);

  const segments = [
    { key: "phys", label: "Физ.", value: shown.physDps, color: "var(--dmg-phys)" },
    { key: "fire", label: "Огонь", value: shown.fireDps, color: "var(--dmg-fire)" },
    { key: "cold", label: "Холод", value: shown.coldDps, color: "var(--dmg-cold)" },
    { key: "light", label: "Молния", value: shown.lightningDps, color: "var(--dmg-lightning)" },
    {
      key: "eleU",
      label: "Стихии",
      value: shown.elementalUntypedDps,
      color: "var(--dmg-ele-untyped)",
    },
    { key: "chaos", label: "Хаос", value: shown.chaosDps, color: "var(--dmg-chaos)" },
  ].filter((s) => s.value > 0.05);

  const eleSubParts = [
    shown.fireDps > 0.05 ? `Ог ${fmtDps(shown.fireDps)}` : null,
    shown.coldDps > 0.05 ? `Хо ${fmtDps(shown.coldDps)}` : null,
    shown.lightningDps > 0.05 ? `Мо ${fmtDps(shown.lightningDps)}` : null,
    shown.elementalUntypedDps > 0.05 ? `Ст ${fmtDps(shown.elementalUntypedDps)}` : null,
  ].filter(Boolean);

  const findRune = (id: string): SocketableSpec =>
    runes.find((r) => r.id === id) ?? runes[0];

  const socketCount = simInput.sockets.length;
  const isDirty =
    simInput.targetQuality !== stats.quality ||
    simInput.extraIncPhysPct !== 0 ||
    simInput.extraIncApsPct !== 0 ||
    hasSimDelta;

  const applyQuickBuild = (quality: number, runeId: string, slots: number) => {
    const spec = findRune(runeId);
    if (!spec) return;
    onSimChange({
      ...simInput,
      targetQuality: quality,
      sockets: Array.from({ length: slots }, () => spec),
    });
  };

  const setSlotCount = (count: number) => {
    const empty = findRune("empty");
    if (!empty) return;
    const clamped = Math.max(0, Math.min(4, count));
    const next = Array.from({ length: clamped }, (_, i) => simInput.sockets[i] ?? empty);
    onSimChange({ ...simInput, sockets: next });
  };

  const handleSocketChange = (index: number, runeId: string) => {
    const nextSockets = [...simInput.sockets];
    nextSockets[index] = findRune(runeId);
    onSimChange({ ...simInput, sockets: nextSockets });
  };

  const totalTone = result ? deltaClass(result.deltaTotalDps) : "flat";
  const physTone = result ? deltaClass(result.deltaPhysDps) : "flat";
  const eleTone = result ? deltaClass(result.deltaEleDps) : "flat";

  return (
    <div className="forge-pane">
      {/* Секция расчёта DPS */}
      <section className="forge-section" aria-label="Расчёт DPS">
        <div className="dps-readout-row">
          <div className="dps-figures">
            <span className="dps-big tabular">{fmtDps(dps.totalDps)}</span>
            <span className="dps-unit">DPS</span>
            {hasSimDelta && result && (
              <>
                <ArrowRight size={20} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
                <span className="dps-sim-value tabular">{fmtDps(result.simulated.totalDps)}</span>
                <span className={`delta-pill tabular ${totalTone}`}>
                  {fmtSignedDps(result.deltaTotalDps)} ({fmtSignedPct(result.deltaTotalPct)})
                </span>
              </>
            )}
            {showGearDps && combinedDps && Math.abs(combinedDps.deltaDps) > 0.05 && (
              <>
                <ArrowRight size={20} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
                <span className="dps-sim-value tabular">{fmtDps(combinedDps.combined.totalDps)}</span>
                <span className="delta-pill tabular up">
                  {fmtSignedDps(combinedDps.deltaDps)} ({fmtSignedPct(combinedDps.deltaPct)})
                </span>
              </>
            )}
          </div>

          {hasGearBonus && combinedDps && (
            <button
              type="button"
              className={`btn btn-sm ${includeGearInDps ? "btn-active" : ""}`}
              aria-pressed={includeGearInDps}
              onClick={onToggleIncludeGear}
              title={`Источники: ${combinedDps.sources.join(", ")}`}
            >
              + Экипировка ({combinedDps.sources.join(", ")})
              {combinedDps.projSkillLevels > 0 ? ` · +${combinedDps.projSkillLevels} ур. снар.` : ""}
            </button>
          )}
        </div>

        <div className="comp-wrap">
          <div className="comp-bar" role="img" aria-label="Доля типов урона">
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
                  <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                  {seg.label} {fmtDps(seg.value)} ({((seg.value / total) * 100).toFixed(0)}%)
                </span>
              ))
            )}
          </div>
        </div>

        <div className="metrics-strip">
          <div className="metric-item">
            <span className="metric-label">Физ. DPS</span>
            <span className="metric-val tabular" style={{ color: "var(--dmg-phys)" }}>
              {fmtDps(shown.physDps)}
            </span>
            <span className="metric-sub tabular">уд. {fmtDps(shown.avgHitPhys)}</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Стих. DPS</span>
            <span className="metric-val tabular" style={{ color: "var(--accent-sim)" }}>
              {fmtDps(shown.eleDps)}
            </span>
            <span className="metric-sub tabular" title={eleSubParts.join(" · ")}>
              {eleSubParts.length > 0 ? eleSubParts.join(" · ") : "—"}
            </span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Хаос DPS</span>
            <span className="metric-val tabular" style={{ color: "var(--dmg-chaos)" }}>
              {fmtDps(shown.chaosDps)}
            </span>
            <span className="metric-sub tabular">уд. {fmtDps(shown.avgHitChaos)}</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Средний удар</span>
            <span className="metric-val tabular">{fmtDps(shown.avgHitTotal)}</span>
            <span className="metric-sub tabular">{fmtNum(shown.attacksPerSecond, 2)} ат./с</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Крит DPS (+100%)</span>
            <span className="metric-val tabular">{fmtDps(shown.effectiveCritDps100)}</span>
            <span className="metric-sub tabular">крит {fmtNum(shown.critChance, 2)}%</span>
          </div>
        </div>
      </section>

      {/* Секция симулятора апгрейдов */}
      <section className="forge-section" aria-label="Симулятор апгрейдов">
        <div className="section-heading-row">
          <h2 className="section-heading">Симулятор апгрейдов</h2>
          {isDirty && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onSimReset}>
              <RotateCcw size={12} />
              Сброс
            </button>
          )}
        </div>

        <div className="inline-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyQuickBuild(20, "perfect_iron", Math.max(socketCount, 2))}
          >
            Q20 + 2× Идеальная железная
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyQuickBuild(20, "iron", Math.max(socketCount, 2))}
          >
            Q20 + 2× Железная
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyQuickBuild(20, "greater_storm", Math.max(socketCount, 2))}
          >
            Q20 + 2× Большая руна шторма
          </button>
        </div>

        <div className="sim-row">
          <div className="sim-row-head">
            <span className="sim-label tabular">
              Качество: {simInput.targetQuality}%{" "}
              <span className="text-muted">(сейчас {stats.quality}%)</span>
            </span>
            <div className="inline-actions">
              {[0, 20, 23].map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`btn btn-sm ${simInput.targetQuality === q ? "btn-active" : ""}`}
                  onClick={() => onSimChange({ ...simInput, targetQuality: q })}
                >
                  {q}%
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            className="range-slider"
            min={0}
            max={30}
            step={1}
            value={simInput.targetQuality}
            aria-label="Целевое качество оружия"
            onChange={(e) => onSimChange({ ...simInput, targetQuality: Number(e.target.value) })}
          />
        </div>

        <div className="sim-row">
          <div className="sim-row-head">
            <span className="sim-label">Руны в гнёздах</span>
            <div className="inline-actions">
              {[0, 1, 2, 3].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  className={`btn btn-sm ${socketCount === cnt ? "btn-active" : ""}`}
                  onClick={() => setSlotCount(cnt)}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          {socketCount === 0 ? (
            <span className="text-muted" style={{ fontSize: 12 }}>
              Гнёзд нет — выбери количество выше, чтобы примерить руны.
            </span>
          ) : (
            <div className="socket-list">
              {simInput.sockets.map((sock, idx) => {
                const isFilled = sock.id !== "empty";
                return (
                  <div key={idx} className="socket-row">
                    <span
                      className="socket-row-label"
                      style={{
                        color:
                          focusedSocketIndex === idx ? "var(--accent-sim)" : undefined,
                      }}
                    >
                      <span className={`socket-dot ${isFilled ? "filled" : ""}`} />
                      Гнездо {idx + 1}
                    </span>
                    <select
                      ref={(el) => {
                        socketRefs.current[idx] = el;
                      }}
                      className="select-input"
                      value={sock.id}
                      aria-label={`Руна для гнезда ${idx + 1}`}
                      onChange={(e) => handleSocketChange(idx, e.target.value)}
                    >
                      {sock.id.startsWith("detected_") && (
                        <option key={sock.id} value={sock.id}>
                          {sock.label}
                        </option>
                      )}
                      {runes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}

          <label className="checkbox-label" style={{ marginTop: 2 }}>
            <input
              type="checkbox"
              checked={simInput.replaceExistingRunes}
              onChange={(e) =>
                onSimChange({ ...simInput, replaceExistingRunes: e.target.checked })
              }
            />
            Заменить уже вставленные руны
            {stats.detectedRunes.length > 0 ? ` (найдено: ${stats.detectedRunes.length})` : ""}
          </label>
        </div>

        <div className="field-grid">
          <label className="field-label">
            Доп. локальный +% физ.
            <input
              type="number"
              step={1}
              className="num-input"
              value={simInput.extraIncPhysPct}
              onChange={(e) =>
                onSimChange({ ...simInput, extraIncPhysPct: Number(e.target.value) || 0 })
              }
            />
          </label>
          <label className="field-label">
            Доп. локальный +% скорости
            <input
              type="number"
              step={1}
              className="num-input"
              value={simInput.extraIncApsPct}
              onChange={(e) =>
                onSimChange({ ...simInput, extraIncApsPct: Number(e.target.value) || 0 })
              }
            />
          </label>
        </div>

        {hasSimDelta && result && (
          <>
            <div className="sim-summary-row">
              <div className="metric-item">
                <span className="metric-label">Итого DPS</span>
                <span
                  className={`sim-summary-val tabular text-${
                    totalTone === "flat" ? "muted" : totalTone
                  }`}
                >
                  {fmtSignedDps(result.deltaTotalDps)} ({fmtSignedPct(result.deltaTotalPct)})
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Физ. DPS</span>
                <span
                  className={`sim-summary-val tabular text-${
                    physTone === "flat" ? "muted" : physTone
                  }`}
                >
                  {fmtSignedDps(result.deltaPhysDps)}
                </span>
              </div>
              <div className="metric-item">
                <span className="metric-label">Стих. DPS</span>
                <span
                  className={`sim-summary-val tabular text-${
                    eleTone === "flat" ? "muted" : eleTone
                  }`}
                >
                  {fmtSignedDps(result.deltaEleDps)}
                </span>
              </div>
            </div>

            {result.notes.length > 0 && (
              <ul className="sim-notes">
                {result.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}
