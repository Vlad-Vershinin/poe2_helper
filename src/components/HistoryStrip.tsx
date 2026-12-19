import { Clock } from "lucide-react";
import { fmtDps, rarityColor } from "../lib/format";
import type { WeaponHistoryEntry } from "../types/poe2";

interface HistoryStripProps {
  entries: WeaponHistoryEntry[];
  onLoad: (entry: WeaponHistoryEntry) => void;
  onAssignCurrent: (entry: WeaponHistoryEntry) => void;
  onAssignCandidate: (entry: WeaponHistoryEntry) => void;
}

export function HistoryStrip({
  entries,
  onLoad,
  onAssignCurrent,
  onAssignCandidate,
}: HistoryStripProps) {
  if (entries.length === 0) return null;

  return (
    <section className="panel" aria-label="История предметов">
      <div className="panel-header">
        <h2 className="panel-title">
          <Clock size={13} />
          История сессии ({entries.length})
        </h2>
        <span className="text-muted" style={{ fontSize: 11 }}>
          Клик по названию открывает в калькуляторе
        </span>
      </div>
      <div className="panel-body" style={{ paddingBottom: 10 }}>
        <div className="history-strip">
          {entries.map((entry) => (
            <div key={entry.id} className="history-card">
              <div
                className="history-card-title"
                style={{ color: rarityColor(entry.stats.rarity) }}
                title={`${entry.stats.name} — ${entry.stats.baseType}`}
                onClick={() => onLoad(entry)}
              >
                {entry.stats.name || entry.stats.baseType}
              </div>
              <div className="history-card-meta tabular">
                <strong style={{ color: "var(--text-primary)" }}>
                  {fmtDps(entry.dps.totalDps)} DPS
                </strong>
                <span>Q{entry.stats.quality}%</span>
              </div>
              <div className="history-card-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ flex: 1, justifyContent: "center" }}
                  onClick={() => onAssignCurrent(entry)}
                >
                  В A
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ flex: 1, justifyContent: "center" }}
                  onClick={() => onAssignCandidate(entry)}
                >
                  В B
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
