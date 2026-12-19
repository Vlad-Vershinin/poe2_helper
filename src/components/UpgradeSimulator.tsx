import { Hammer, RotateCcw } from "lucide-react";
import { deltaClass, fmtDps, fmtSignedDps, fmtSignedPct } from "../lib/format";
import type {
  SocketableSpec,
  UpgradeSimulationInput,
  UpgradeSimulationResult,
  WeaponStats,
} from "../types/poe2";

interface UpgradeSimulatorProps {
  stats: WeaponStats;
  runes: SocketableSpec[];
  simInput: UpgradeSimulationInput;
  result: UpgradeSimulationResult | null;
  onChange: (next: UpgradeSimulationInput) => void;
  onReset: () => void;
}

export function UpgradeSimulator({
  stats,
  runes,
  simInput,
  result,
  onChange,
  onReset,
}: UpgradeSimulatorProps) {
  const findRune = (id: string): SocketableSpec =>
    runes.find((r) => r.id === id) ?? runes[0] ?? simInput.sockets[0];

  const socketCount = Math.max(simInput.sockets.length, 0);

  const handleSocketChange = (index: number, runeId: string) => {
    const nextSockets = [...simInput.sockets];
    nextSockets[index] = findRune(runeId);
    onChange({ ...simInput, sockets: nextSockets });
  };

  const applyQuickBuild = (quality: number, runeId: string, slots: number) => {
    const spec = findRune(runeId);
    onChange({
      ...simInput,
      targetQuality: quality,
      sockets: Array.from({ length: slots }, () => spec),
    });
  };

  const setSlotCount = (count: number) => {
    const clamped = Math.max(0, Math.min(4, count));
    const empty = findRune("empty");
    const next = Array.from({ length: clamped }, (_, i) => simInput.sockets[i] ?? empty);
    onChange({ ...simInput, sockets: next });
  };

  const physTone = result ? deltaClass(result.deltaPhysDps) : "flat";
  const eleTone = result ? deltaClass(result.deltaEleDps) : "flat";
  const totalTone = result ? deltaClass(result.deltaTotalDps) : "flat";

  return (
    <section className="panel" aria-label="Симулятор апгрейдов">
      <div className="panel-header">
        <h2 className="panel-title">
          <Hammer size={13} />
          Симулятор апгрейдов (Quality и руны)
        </h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
          <RotateCcw size={12} />
          Сброс
        </button>
      </div>

      <div className="panel-body sim-stack">
        {/* Быстрые пресеты */}
        <div className="inline-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyQuickBuild(20, "perfect_iron", Math.max(socketCount, 2))}
          >
            Q20 + 2× Perfect Iron
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyQuickBuild(20, "iron", Math.max(socketCount, 2))}
          >
            Q20 + 2× Iron
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => applyQuickBuild(20, "greater_storm", Math.max(socketCount, 2))}
          >
            Q20 + 2× Greater Storm
          </button>
        </div>

        {/* Качество (Quality) */}
        <div className="sim-row">
          <div className="sim-row-head">
            <span className="sim-label tabular">
              Целевое Quality: {simInput.targetQuality}%{" "}
              <span className="text-muted">(сейчас {stats.quality}%)</span>
            </span>
            <div className="inline-actions">
              {[0, 20, 23].map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`btn btn-sm ${simInput.targetQuality === q ? "btn-active" : ""}`}
                  onClick={() => onChange({ ...simInput, targetQuality: q })}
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
            onChange={(e) => onChange({ ...simInput, targetQuality: Number(e.target.value) })}
          />
        </div>

        {/* Сокеты / руны */}
        <div className="sim-row">
          <div className="sim-row-head">
            <span className="sim-label">Руны в сокетах</span>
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
              Нет сокетов — выбери количество выше, чтобы примерить руны.
            </span>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {simInput.sockets.map((sock, idx) => (
                <div key={idx} className="socket-row">
                  <span className="socket-label">
                    <span className="socket-pip" />
                    Сокет {idx + 1}
                  </span>
                  <select
                    className="select-input"
                    value={sock.id}
                    aria-label={`Руна для сокета ${idx + 1}`}
                    onChange={(e) => handleSocketChange(idx, e.target.value)}
                  >
                    {runes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          <label className="checkbox-label" style={{ marginTop: 2 }}>
            <input
              type="checkbox"
              checked={simInput.replaceExistingRunes}
              onChange={(e) =>
                onChange({ ...simInput, replaceExistingRunes: e.target.checked })
              }
            />
            Заменить уже вставленные руны
            {stats.detectedRunes.length > 0 ? ` (найдено: ${stats.detectedRunes.length})` : ""}
          </label>
        </div>

        {/* Дополнительные What-If модификаторы */}
        <div className="field-grid">
          <label className="field-label">
            Доп. локальный +% Phys
            <input
              type="number"
              step={1}
              className="num-input"
              value={simInput.extraIncPhysPct}
              onChange={(e) =>
                onChange({ ...simInput, extraIncPhysPct: Number(e.target.value) || 0 })
              }
            />
          </label>
          <label className="field-label">
            Доп. локальный +% APS
            <input
              type="number"
              step={1}
              className="num-input"
              value={simInput.extraIncApsPct}
              onChange={(e) =>
                onChange({ ...simInput, extraIncApsPct: Number(e.target.value) || 0 })
              }
            />
          </label>
        </div>

        {/* Результат ДО -> ПОСЛЕ */}
        {result && (
          <>
            <div className="sim-delta-strip">
              <div className="sim-delta-cell">
                <span className="stat-tile-label">Total DPS</span>
                <span className={`sim-delta-val tabular text-${totalTone === "flat" ? "muted" : totalTone}`}>
                  {fmtSignedDps(result.deltaTotalDps)} ({fmtSignedPct(result.deltaTotalPct)})
                </span>
                <span className="text-muted tabular" style={{ fontSize: 11 }}>
                  {fmtDps(result.original.totalDps)} → {fmtDps(result.simulated.totalDps)}
                </span>
              </div>
              <div className="sim-delta-cell">
                <span className="stat-tile-label">Phys DPS</span>
                <span className={`sim-delta-val tabular text-${physTone === "flat" ? "muted" : physTone}`}>
                  {fmtSignedDps(result.deltaPhysDps)}
                </span>
                <span className="text-muted tabular" style={{ fontSize: 11 }}>
                  {fmtDps(result.original.physDps)} → {fmtDps(result.simulated.physDps)}
                </span>
              </div>
              <div className="sim-delta-cell">
                <span className="stat-tile-label">Ele DPS</span>
                <span className={`sim-delta-val tabular text-${eleTone === "flat" ? "muted" : eleTone}`}>
                  {fmtSignedDps(result.deltaEleDps)}
                </span>
                <span className="text-muted tabular" style={{ fontSize: 11 }}>
                  {fmtDps(result.original.eleDps)} → {fmtDps(result.simulated.eleDps)}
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
      </div>
    </section>
  );
}
