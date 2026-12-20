import { ExternalLink, Sparkles, X } from "lucide-react";
import type { ChangelogEntry } from "../lib/changelog";

interface WhatsNewModalProps {
  currentVersion: string;
  previousVersion: string | null;
  entries: ChangelogEntry[];
  onOpenRelease: () => void;
  onClose: () => void;
}

export function WhatsNewModal({
  currentVersion,
  previousVersion,
  entries,
  onOpenRelease,
  onClose,
}: WhatsNewModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="whats-new-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="whats-new-header">
          <div className="whats-new-heading">
            <Sparkles size={16} className="whats-new-icon" aria-hidden="true" />
            <h2 id="whats-new-title" className="whats-new-title">
              Что нового в PoE2 Helper
            </h2>
            <span className="version-pill has-update tabular">
              {previousVersion ? `v${previousVersion} → v${currentVersion}` : `v${currentVersion}`}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Закрыть список изменений"
            style={{ padding: "3px 6px" }}
          >
            <X size={14} />
          </button>
        </header>

        <div className="whats-new-body">
          {entries.map((entry) => (
            <section key={entry.version} className="whats-new-entry">
              <div className="whats-new-entry-head">
                <h3 className="whats-new-entry-title">{entry.title}</h3>
                {(entries.length > 1 || entry.date) && (
                  <span className="whats-new-entry-meta tabular">
                    {entries.length > 1 ? `v${entry.version}` : ""}
                    {entries.length > 1 && entry.date ? " · " : ""}
                    {entry.date}
                  </span>
                )}
              </div>
              <ul className="whats-new-list">
                {entry.changes.map((line, idx) => (
                  <li key={`${entry.version}-${idx}`}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <footer className="whats-new-footer">
          <button type="button" className="btn btn-sm" onClick={onOpenRelease}>
            <ExternalLink size={12} />
            Релиз на GitHub
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Отлично
          </button>
        </footer>
      </div>
    </div>
  );
}
