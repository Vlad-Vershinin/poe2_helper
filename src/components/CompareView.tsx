import { useEffect, useState } from "react";
import { ArrowLeftRight, ClipboardPaste, Sparkles } from "lucide-react";
import { compareWeapons, simulateUpgrade } from "../lib/api";
import {
  deltaClass,
  fmtDps,
  fmtNum,
  fmtSignedDps,
  fmtSignedPct,
  rarityColor,
} from "../lib/format";
import type { SocketableSpec, WeaponComparison, WeaponStats } from "../types/poe2";

interface CompareViewProps {
  current: WeaponStats;
  candidate: WeaponStats;
  runes: SocketableSpec[];
  onSwap: () => void;
  onPasteToSlot: (slot: "current" | "candidate") => void;
  onPasteTextToSlot: (slot: "current" | "candidate", text: string) => void;
}

interface SlotCardProps {
  label: string;
  stats: WeaponStats;
  dps: number;
  isSimActive: boolean;
  onClipboard: () => void;
  onTextPaste: (text: string) => void;
}

function SlotCard({
  label,
  stats,
  dps,
  isSimActive,
  onClipboard,
  onTextPaste,
}: SlotCardProps) {
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <div
      className="panel"
      style={{
        borderTop: `2px solid ${rarityColor(stats.rarity)}`,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div className="panel-header">
        <h3 className="panel-title">{label}</h3>
        <div className="inline-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={onClipboard}>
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
        </div>
      </div>

      <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: rarityColor(stats.rarity),
            }}
          >
            {stats.name || "Без названия"}
          </div>
          <div className="text-muted" style={{ fontSize: 12 }}>
            {stats.baseType} · Q{stats.quality}% · Сокетов {stats.sockets}
            {isSimActive ? " (с учётом Q20 + 2× Iron)" : ""}
          </div>
        </div>

        <div className="tabular" style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)" }}>
          {fmtDps(dps)}{" "}
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>DPS</span>
        </div>

        {pasteBoxOpen && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <textarea
              className="raw-textarea"
              style={{ minHeight: 84 }}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Вставь сюда текст предмета из PoE2…"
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
    </div>
  );
}

export function CompareView({
  current,
  candidate,
  runes,
  onSwap,
  onPasteToSlot,
  onPasteTextToSlot,
}: CompareViewProps) {
  const [fairMode, setFairMode] = useState(false);
  const [comparison, setComparison] = useState<WeaponComparison | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let left = current;
      let right = candidate;

      if (fairMode && runes.length > 0) {
        const iron = runes.find((r) => r.id === "perfect_iron") ?? runes[0];
        const [simLeft, simRight] = await Promise.all([
          simulateUpgrade(current, {
            targetQuality: Math.max(current.quality, 20),
            replaceExistingRunes: false,
            sockets:
              current.detectedRunes.length === 0
                ? Array.from({ length: Math.max(current.sockets, 2) }, () => iron)
                : [],
            extraIncPhysPct: 0,
            extraIncApsPct: 0,
          }),
          simulateUpgrade(candidate, {
            targetQuality: Math.max(candidate.quality, 20),
            replaceExistingRunes: false,
            sockets:
              candidate.detectedRunes.length === 0
                ? Array.from({ length: Math.max(candidate.sockets, 2) }, () => iron)
                : [],
            extraIncPhysPct: 0,
            extraIncApsPct: 0,
          }),
        ]);
        left = simLeft.simulatedStats;
        right = simRight.simulatedStats;
      }

      const res = await compareWeapons(left, right);
      if (!cancelled) setComparison(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [current, candidate, fairMode, runes]);

  const verdictText =
    comparison?.verdict === "upgrade"
      ? "Апгрейд"
      : comparison?.verdict === "downgrade"
      ? "Хуже текущего"
      : "Примерно равно";

  const rows = comparison
    ? [
        {
          label: "Total DPS",
          a: comparison.current.totalDps,
          b: comparison.candidate.totalDps,
          delta: comparison.deltaTotalDps,
          pct: comparison.deltaTotalPct,
          fmt: fmtDps,
          color: "var(--gold)",
        },
        {
          label: "pDPS (Phys)",
          a: comparison.current.physDps,
          b: comparison.candidate.physDps,
          delta: comparison.deltaPhysDps,
          pct: comparison.deltaPhysPct,
          fmt: fmtDps,
          color: "var(--dmg-phys)",
        },
        {
          label: "eDPS (Ele)",
          a: comparison.current.eleDps,
          b: comparison.candidate.eleDps,
          delta: comparison.deltaEleDps,
          pct: comparison.deltaElePct,
          fmt: fmtDps,
          color: "var(--dmg-fire)",
        },
        {
          label: "cDPS (Chaos)",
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
          color: "var(--gold-bright)",
        },
        {
          label: "Avg Hit",
          a: comparison.current.avgHitTotal,
          b: comparison.candidate.avgHitTotal,
          delta: comparison.deltaAvgHit,
          pct: comparison.deltaAvgHitPct,
          fmt: fmtDps,
          color: "var(--text-secondary)",
        },
        {
          label: "APS",
          a: comparison.current.attacksPerSecond,
          b: comparison.candidate.attacksPerSecond,
          delta: comparison.deltaAps,
          pct: comparison.deltaApsPct,
          fmt: (v: number) => fmtNum(v, 2),
          color: "var(--dmg-cold)",
        },
        {
          label: "Crit %",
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
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="compare-top-grid">
        <SlotCard
          label="Текущее оружие (A)"
          stats={current}
          dps={comparison?.current.totalDps ?? 0}
          isSimActive={fairMode}
          onClipboard={() => onPasteToSlot("current")}
          onTextPaste={(t) => onPasteTextToSlot("current", t)}
        />
        <div className="compare-swap-col">
          <button
            type="button"
            className="btn"
            onClick={onSwap}
            title="Поменять текущее и кандидата местами"
          >
            <ArrowLeftRight size={15} />
          </button>
        </div>
        <SlotCard
          label="Кандидат (B)"
          stats={candidate}
          dps={comparison?.candidate.totalDps ?? 0}
          isSimActive={fairMode}
          onClipboard={() => onPasteToSlot("candidate")}
          onTextPaste={(t) => onPasteTextToSlot("candidate", t)}
        />
      </div>

      {/* Панель честного сравнения + вердикт */}
      {comparison && (
        <section className={`verdict-banner ${comparison.verdict}`}>
          <div>
            <div className="dps-eyebrow">Вердикт (B против A)</div>
            <div className="verdict-title tabular">
              {verdictText}: {fmtSignedPct(comparison.deltaTotalPct)}
            </div>
            <div className="text-muted tabular" style={{ fontSize: 12 }}>
              Разница: {fmtSignedDps(comparison.deltaTotalDps)} DPS · с критом{" "}
              {fmtSignedDps(comparison.deltaEffectiveCritDps)} (
              {fmtSignedPct(comparison.deltaEffectiveCritPct)})
            </div>
          </div>

          <button
            type="button"
            className={`btn ${fairMode ? "btn-active" : ""}`}
            onClick={() => setFairMode((v) => !v)}
            title="Довести оба оружия до минимум Q20 и заполнить пустые сокеты Perfect Iron Rune для честного сравнения"
          >
            <Sparkles size={14} />
            Сравнить при Q20 + 2× Iron
          </button>
        </section>
      )}

      {/* Таблица сравнения с симметричными полосками */}
      <section className="panel" aria-label="Детальное сравнение">
        <div className="panel-header">
          <h3 className="panel-title">Разбивка метрик (A | B)</h3>
          <span className="text-muted" style={{ fontSize: 11 }}>
            На этой вкладке авто-перехват Ctrl+C загружает предмет сразу в «Кандидат» (B)
          </span>
        </div>
        <div className="panel-body compare-table">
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
                        opacity: row.a >= row.b ? 1 : 0.45,
                      }}
                    />
                  </div>
                  <div className="compare-bar-half">
                    <div
                      className="compare-bar-fill"
                      style={{
                        width: `${(row.b / max) * 100}%`,
                        backgroundColor: row.color,
                        opacity: row.b >= row.a ? 1 : 0.45,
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
        </div>
      </section>
    </div>
  );
}
