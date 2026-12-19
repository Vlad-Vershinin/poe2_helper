import { useState } from "react";
import { ClipboardPaste, FilePenLine, FileText } from "lucide-react";

interface EmptyWorkbenchProps {
  parseError: string | null;
  onReadClipboard: () => void;
  onParseText: (text: string) => void;
  onStartManual: () => void;
}

function DiamondDivider() {
  return (
    <div className="poe-divider" aria-hidden="true">
      <div className="poe-divider-line" />
      <svg className="poe-divider-diamond" viewBox="0 0 10 10" fill="currentColor">
        <path d="M5 0L10 5L5 10L0 5Z" />
      </svg>
      <div className="poe-divider-line" />
    </div>
  );
}

export function EmptyWorkbench({
  parseError,
  onReadClipboard,
  onParseText,
  onStartManual,
}: EmptyWorkbenchProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <section className="empty-stage" aria-label="Нет загруженного оружия">
      <div className="empty-tooltip-frame">
        <h1 className="empty-title">Нет предмета</h1>
        <DiamondDivider />
        <p className="empty-desc">
          Скопируй оружие в Path of Exile 2 через <kbd>Ctrl+C</kbd> — оно появится автоматически —
          или нажми <kbd>Ctrl+V</kbd> прямо в этом окне.
        </p>

        <div className="empty-actions">
          <button type="button" className="btn btn-primary" onClick={onReadClipboard}>
            <ClipboardPaste size={14} />
            Вставить из буфера
          </button>
          <button
            type="button"
            className={`btn ${pasteOpen ? "btn-active" : ""}`}
            onClick={() => setPasteOpen((v) => !v)}
          >
            <FileText size={14} />
            Вставить текстом
          </button>
          <button type="button" className="btn" onClick={onStartManual}>
            <FilePenLine size={14} />
            Заполнить вручную
          </button>
        </div>

        {pasteOpen && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
            <textarea
              className="raw-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text");
                if (pasted && pasted.includes("--------")) {
                  setTimeout(() => onParseText(pasted), 0);
                }
              }}
              placeholder="Вставь скопированный текст предмета из PoE2 (поддерживаются RU и EN клиенты)…"
              aria-label="Текст предмета из PoE2"
              autoFocus
            />
            <div className="inline-actions" style={{ justifyContent: "center" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!draft.trim()}
                onClick={() => onParseText(draft)}
              >
                Разобрать предмет
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setDraft("");
                  setPasteOpen(false);
                }}
              >
                Закрыть
              </button>
            </div>
          </div>
        )}

        {parseError && <p className="error-line">{parseError}</p>}
      </div>
    </section>
  );
}
