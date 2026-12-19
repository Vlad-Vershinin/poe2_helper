import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, FilePenLine, FileText, Trash2 } from "lucide-react";
import { fmtNum, fmtRange, rarityColor } from "../lib/format";
import type { DamageRange, SocketableSpec, WeaponStats } from "../types/poe2";

interface PoeTooltipCardProps {
  stats: WeaponStats;
  simulatedStats: WeaponStats | null;
  simulatedSockets: SocketableSpec[];
  isSimulated: boolean;
  rawText: string;
  parseError: string | null;
  manualOpen: boolean;
  onToggleManual: () => void;
  onRawTextChange: (text: string) => void;
  onParseSubmit: (text: string) => void;
  onSocketClick: (index: number) => void;
  onAssignCurrent: () => void;
  onAssignCandidate: () => void;
  onOpenTrade: () => void;
  onClear: () => void;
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

function rangeChanged(a: DamageRange, b: DamageRange): boolean {
  return Math.abs(a.min - b.min) > 0.4 || Math.abs(a.max - b.max) > 0.4;
}

function isNonZero(r: DamageRange): boolean {
  return r.min > 0.05 || r.max > 0.05;
}

export function PoeTooltipCard({
  stats,
  simulatedStats,
  simulatedSockets,
  isSimulated,
  rawText,
  parseError,
  manualOpen,
  onToggleManual,
  onRawTextChange,
  onParseSubmit,
  onSocketClick,
  onAssignCurrent,
  onAssignCandidate,
  onOpenTrade,
  onClear,
}: PoeTooltipCardProps) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [modsExpanded, setModsExpanded] = useState(false);

  const shown = isSimulated && simulatedStats ? simulatedStats : stats;
  const rColor = rarityColor(stats.rarity);

  const renderRangeProp = (
    label: string,
    orig: DamageRange,
    sim: DamageRange,
    toneClass: string
  ) => {
    const changed = isSimulated && simulatedStats !== null && rangeChanged(orig, sim);
    const active = changed ? sim : orig;
    if (!isNonZero(active) && !isNonZero(orig)) return null;

    return (
      <div className="tt-prop tabular">
        {label}:{" "}
        {changed && <span className="tt-old">{fmtRange(orig.min, orig.max)}</span>}
        <span className={`tt-val ${changed ? "sim" : toneClass}`}>
          {fmtRange(active.min, active.max)}
        </span>
      </div>
    );
  };

  const qualityChanged = isSimulated && simulatedStats !== null && shown.quality !== stats.quality;
  const apsChanged =
    isSimulated &&
    simulatedStats !== null &&
    Math.abs(shown.attacksPerSecond - stats.attacksPerSecond) > 0.005;

  const visibleSocketCount = Math.max(simulatedSockets.length, stats.sockets, 0);
  const hasAnyDamageRow =
    isNonZero(shown.physical) ||
    isNonZero(shown.fire) ||
    isNonZero(shown.cold) ||
    isNonZero(shown.lightning) ||
    isNonZero(shown.elementalUntyped) ||
    isNonZero(shown.chaos);

  const visibleMods = modsExpanded ? stats.mods : stats.mods.slice(0, 6);
  const hiddenModsCount = Math.max(0, stats.mods.length - visibleMods.length);

  return (
    <div className="tooltip-col">
      <article className={`poe-tooltip rarity-${stats.rarity}`} aria-label="Тултип оружия">
        <div className="tt-header">
          <h1 className="tt-item-name" style={{ color: rColor }}>
            {stats.name || "Без названия"}
          </h1>
          {stats.baseType && stats.baseType !== stats.name && (
            <div className="tt-base-type" style={{ color: rColor }}>
              {stats.baseType}
            </div>
          )}
        </div>

        <div className="tt-body">
          {stats.itemClass && <div className="tt-class">{stats.itemClass}</div>}

          {(shown.quality > 0 || stats.quality > 0) && (
            <div className="tt-prop tabular">
              Качество:{" "}
              {qualityChanged && <span className="tt-old">+{stats.quality}%</span>}
              <span className={`tt-val ${qualityChanged ? "sim" : "aug"}`}>
                +{shown.quality}%
              </span>
            </div>
          )}

          {stats.kind && stats.kind !== "martial" ? (
            <>
              {(stats.caster?.spirit ?? 0) > 0 && (
                <div className="tt-prop tabular">
                  Дух: <span className="tt-val aug">+{Math.round(stats.caster?.spirit ?? 0)}</span>
                </div>
              )}
              {(stats.caster?.grantedSkills ?? []).map((skill, idx) => (
                <div key={idx} className="tt-prop">
                  Дарует умение: <span className="tt-val">{skill}</span>
                </div>
              ))}
            </>
          ) : (
            <>
              {renderRangeProp(
                "Физический урон",
                stats.physical,
                shown.physical,
                stats.localIncPhysPct > 0 || stats.quality > 0 ? "aug" : ""
              )}
              {renderRangeProp("Урон от огня", stats.fire, shown.fire, "fire")}
              {renderRangeProp("Урон от холода", stats.cold, shown.cold, "cold")}
              {renderRangeProp("Урон от молнии", stats.lightning, shown.lightning, "light")}
              {renderRangeProp("Урон от стихий", stats.elementalUntyped, shown.elementalUntyped, "ele")}
              {renderRangeProp("Урон хаосом", stats.chaos, shown.chaos, "chaos")}

              {!hasAnyDamageRow && <div className="tt-prop">Урон не указан</div>}

              {stats.critChance > 0 && (
                <div className="tt-prop tabular">
                  Шанс критического удара:{" "}
                  <span className="tt-val">{fmtNum(stats.critChance, 2)}%</span>
                </div>
              )}

              <div className="tt-prop tabular">
                Атак в секунду:{" "}
                {apsChanged && (
                  <span className="tt-old">{fmtNum(stats.attacksPerSecond, 2)}</span>
                )}
                <span
                  className={`tt-val ${
                    apsChanged ? "sim" : stats.localIncApsPct > 0 ? "aug" : ""
                  }`}
                >
                  {fmtNum(shown.attacksPerSecond, 2)}
                </span>
              </div>
            </>
          )}

          {visibleSocketCount > 0 && (
            <>
              <DiamondDivider />
              <div className="tt-sockets" aria-label="Гнёзда рун">
                {Array.from({ length: Math.min(visibleSocketCount, 4) }).map((_, idx) => {
                  const spec = simulatedSockets[idx];
                  const isFilled = spec && spec.id !== "empty";
                  const label = spec ? spec.label : "Пустое гнездо";
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`socket-btn ${isFilled ? "filled" : ""}`}
                      title={`Гнездо ${idx + 1}: ${label} (клик — выбрать руну)`}
                      aria-label={`Гнездо ${idx + 1}: ${label}`}
                      onClick={() => onSocketClick(idx)}
                    >
                      <span className="socket-core" />
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {stats.itemLevel !== null && (
            <>
              <DiamondDivider />
              <div className="tt-prop tabular">
                Уровень предмета: <span className="tt-val">{stats.itemLevel}</span>
              </div>
            </>
          )}

          {stats.affixes?.detected && (
            <div className="tt-affix-line tabular">
              Префиксы {stats.affixes.prefixes}/{stats.affixes.maxPrefixes} · Суффиксы{" "}
              {stats.affixes.suffixes}/{stats.affixes.maxSuffixes}
              {stats.affixes.prefixes < stats.affixes.maxPrefixes ||
              stats.affixes.suffixes < stats.affixes.maxSuffixes
                ? " — есть слот"
                : " — забит"}
            </div>
          )}

          {stats.mods.length > 0 && (
            <>
              <DiamondDivider />
              <ul className="tt-mods">
                {visibleMods.map((mod, idx) => (
                  <li
                    key={idx}
                    className={`tt-mod ${
                      mod.includes("(rune)") || mod.includes("(руна)") ? "is-rune" : ""
                    }`}
                  >
                    {mod}
                  </li>
                ))}
              </ul>
              {hiddenModsCount > 0 && (
                <button
                  type="button"
                  className="tt-expand-btn"
                  onClick={() => setModsExpanded(true)}
                >
                  <ChevronDown size={12} />
                  Показать ещё {hiddenModsCount}
                </button>
              )}
              {modsExpanded && stats.mods.length > 6 && (
                <button
                  type="button"
                  className="tt-expand-btn"
                  onClick={() => setModsExpanded(false)}
                >
                  <ChevronUp size={12} />
                  Свернуть моды
                </button>
              )}
            </>
          )}

          {stats.corrupted && (
            <>
              <DiamondDivider />
              <div className="tt-corrupted">Осквернено</div>
            </>
          )}

          {stats.warnings.map((w, idx) => (
            <div key={idx} className="tt-warning">
              {w}
            </div>
          ))}
        </div>
      </article>

      {/* Плоская панель действий прямо под тултипом */}
      <div className="tooltip-actions">
        <button
          type="button"
          className="btn btn-sm"
          onClick={onAssignCurrent}
          title="Поместить в слот A (Текущее оружие)"
        >
          В A
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onAssignCandidate}
          title="Поместить в слот B (Кандидат)"
        >
          В B
        </button>
        <button
          type="button"
          className={`btn btn-sm ${manualOpen ? "btn-active" : ""}`}
          onClick={onToggleManual}
        >
          <FilePenLine size={12} />
          Править
        </button>
        <button
          type="button"
          className={`btn btn-sm ${pasteOpen ? "btn-active" : ""}`}
          onClick={() => setPasteOpen((v) => !v)}
        >
          <FileText size={12} />
          Текст
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenTrade}
          title="Найти похожие предметы на официальном трейде PoE2"
        >
          <ExternalLink size={12} />
          Трейд
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ marginLeft: "auto" }}
          onClick={onClear}
          title="Очистить текущий предмет"
          aria-label="Очистить текущий предмет"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {pasteOpen && (
        <div className="drawer">
          <textarea
            className="raw-textarea"
            value={rawText}
            onChange={(e) => onRawTextChange(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (pasted && pasted.includes("--------")) {
                setTimeout(() => onParseSubmit(pasted), 0);
              }
            }}
            placeholder="Вставь скопированный текст предмета из PoE2 (Ctrl+V)…"
            aria-label="Текст предмета из PoE2"
          />
          <div className="inline-actions" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!rawText.trim()}
              onClick={() => onParseSubmit(rawText)}
            >
              Разобрать текст
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPasteOpen(false)}
            >
              Скрыть
            </button>
          </div>
          {parseError && <p className="error-line">{parseError}</p>}
        </div>
      )}
    </div>
  );
}
