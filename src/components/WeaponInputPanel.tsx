import { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FilePlus2,
  Trash2,
} from "lucide-react";
import { rarityColor, rarityLabel } from "../lib/format";
import type { WeaponStats } from "../types/poe2";

interface WeaponInputPanelProps {
  stats: WeaponStats;
  rawText: string;
  parseError: string | null;
  onRawTextChange: (text: string) => void;
  onParseSubmit: (text: string) => void;
  onReadClipboard: () => void;
  onClearToManual: () => void;
  onAssignCurrent: () => void;
  onAssignCandidate: () => void;
}

export function WeaponInputPanel({
  stats,
  rawText,
  parseError,
  onRawTextChange,
  onParseSubmit,
  onReadClipboard,
  onClearToManual,
  onAssignCurrent,
  onAssignCandidate,
}: WeaponInputPanelProps) {
  const [modsOpen, setModsOpen] = useState(false);

  return (
    <section className="panel" aria-label="Предмет и вставка">
      <div className="panel-header">
        <h2 className="panel-title">Предмет (Ctrl+C / Ctrl+V)</h2>
        <div className="inline-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onReadClipboard}
            title="Прочитать предмет из буфера обмена"
          >
            <ClipboardPaste size={12} />
            Из буфера
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClearToManual}
            title="Создать пустое оружие для ручного ввода"
          >
            <FilePlus2 size={12} />
            Вручную
          </button>
        </div>
      </div>

      <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {/* Карточка распознанного оружия */}
        <div className="identity-card" style={{ borderTopColor: rarityColor(stats.rarity) }}>
          <div className="identity-top">
            <div style={{ minWidth: 0 }}>
              <h3 className="identity-name" style={{ color: rarityColor(stats.rarity) }}>
                {stats.name || "Без названия"}
              </h3>
              <div className="identity-base">
                {stats.baseType}
                {stats.itemClass ? ` · ${stats.itemClass}` : ""}
              </div>
            </div>
            <div className="identity-badges">
              <span className="chip">{rarityLabel(stats.rarity)}</span>
              {stats.itemLevel !== null && <span className="chip tabular">iLvl {stats.itemLevel}</span>}
              <span className="chip gold tabular">Q {stats.quality}%</span>
              {stats.sockets > 0 && (
                <span className="socket-pips" title={`Сокетов: ${stats.sockets}`}>
                  {Array.from({ length: Math.min(stats.sockets, 6) }).map((_, i) => (
                    <span key={i} className="socket-pip" />
                  ))}
                </span>
              )}
              {stats.corrupted && <span className="chip corrupted">Corrupted</span>}
            </div>
          </div>

          <div className="inline-actions">
            <button type="button" className="btn btn-sm" onClick={onAssignCurrent}>
              В «Текущее» (A)
            </button>
            <button type="button" className="btn btn-sm" onClick={onAssignCandidate}>
              В «Кандидат» (B)
            </button>
            {stats.localIncPhysPct > 0 && (
              <span className="chip tabular" title="Локальный % increased Physical Damage">
                Local +{stats.localIncPhysPct.toFixed(0)}% Phys
                {stats.localIncPhysFromRunesPct > 0
                  ? ` (из них ${stats.localIncPhysFromRunesPct.toFixed(0)}% руны)`
                  : ""}
              </span>
            )}
            {stats.localIncApsPct > 0 && (
              <span className="chip tabular">+{stats.localIncApsPct.toFixed(0)}% APS</span>
            )}
          </div>

          {stats.warnings.map((w, idx) => (
            <div key={idx} className="warning-box">
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{w}</span>
            </div>
          ))}

          {stats.mods.length > 0 && (
            <div>
              <button
                type="button"
                className="mods-toggle"
                onClick={() => setModsOpen((o) => !o)}
              >
                {modsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                Распознанные моды ({stats.mods.length})
              </button>
              {modsOpen && (
                <ul className="mods-list">
                  {stats.mods.map((m, i) => (
                    <li
                      key={i}
                      className={m.includes("(rune)") || m.includes("(руна)") ? "is-rune" : ""}
                    >
                      {m}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Текстовое поле для вставки */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <textarea
            className="raw-textarea"
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (pasted && pasted.includes("--------")) {
                // Позволяем вставке обновиться и сразу парсим
                setTimeout(() => onParseSubmit(pasted), 0);
              }
            }}
            placeholder="Наведи на оружие в PoE2, нажми Ctrl+C (или Ctrl+Alt+C) и вставь сюда через Ctrl+V…"
            aria-label="Текст предмета из PoE2"
          />
          <div className="inline-actions" style={{ justifyContent: "space-between" }}>
            <div className="inline-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onParseSubmit(rawText)}
                disabled={!rawText.trim()}
              >
                Рассчитать текст
              </button>
              {rawText && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onRawTextChange("")}
                >
                  <Trash2 size={12} />
                  Очистить поле
                </button>
              )}
            </div>
            <span className="text-muted" style={{ fontSize: 11 }}>
              Поддержка EN и RU клиентов
            </span>
          </div>
          {parseError && <div className="error-box">{parseError}</div>}
        </div>
      </div>
    </section>
  );
}
