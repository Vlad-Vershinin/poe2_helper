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
    <section
      className="forge-section"
      style={{ paddingTop: 14, borderTop: "1px solid var(--line-subtle)" }}
      aria-label="История сессии"
    >
      <div className="section-heading-row">
        <h2 className="section-heading" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          История сессии ({entries.length})
        </h2>
      </div>
      <div className="history-row">
        {entries.map((entry) => (
          <div key={entry.id} className="history-chip">
            <button
              type="button"
              className="history-chip-name"
              style={{ color: rarityColor(entry.stats.rarity) }}
              title={`${entry.stats.name} — ${entry.stats.baseType}`}
              onClick={() => onLoad(entry)}
            >
              {entry.stats.name || entry.stats.baseType}
            </button>
            <span className="history-chip-dps tabular">
              {entry.stats.kind && entry.stats.kind !== "martial"
                ? [
                    (entry.stats.caster?.spirit ?? 0) > 0
                      ? `+${Math.round(entry.stats.caster?.spirit ?? 0)} духа`
                      : null,
                    (entry.stats.caster?.minionSkillLevels ?? 0) > 0
                      ? `+${entry.stats.caster?.minionSkillLevels} присп.`
                      : null,
                    (entry.stats.caster?.incSpellDamagePct ?? 0) > 0
                      ? `+${Math.round(entry.stats.caster?.incSpellDamagePct ?? 0)}% чар`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || (entry.stats.kind === "sceptre" ? "Скипетр" : entry.stats.kind === "wand" ? "Жезл" : "Посох")
                : fmtDps(entry.dps.totalDps)}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: "1px 5px", fontSize: 10.5 }}
              onClick={() => onAssignCurrent(entry)}
              title="Поместить в слот A"
            >
              A
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: "1px 5px", fontSize: 10.5 }}
              onClick={() => onAssignCandidate(entry)}
              title="Поместить в слот B"
            >
              B
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
