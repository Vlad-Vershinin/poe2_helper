import {
  ClipboardPaste,
  Layers,
  Minimize2,
  Pin,
  PinOff,
  RefreshCw,
  Scale,
  Shield,
  Swords,
  UserRound,
  X,
} from "lucide-react";
import type { CharacterPreset, UpdateInfo } from "../types/poe2";

export type AppTab = "calculator" | "character" | "compare";

interface TopBarProps {
  tab: AppTab;
  onTabChange: (tab: AppTab) => void;
  watchEnabled: boolean;
  onToggleWatch: () => void;
  alwaysOnTop: boolean;
  onToggleAlwaysOnTop: () => void;
  overlayMode: boolean;
  onToggleOverlayMode: () => void;
  onHideWindow: () => void;
  onEnterCompactMode: () => void;
  hotkey: string;
  onReadClipboard: () => void;
  isTauri: boolean;
  appVersion: string;
  updateInfo: UpdateInfo | null;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  onOpenUpdateBanner: () => void;
  presets: CharacterPreset[];
  activePresetId: string;
  onSelectPreset: (id: string) => void;
}

export function TopBar({
  tab,
  onTabChange,
  watchEnabled,
  onToggleWatch,
  alwaysOnTop,
  onToggleAlwaysOnTop,
  overlayMode,
  onToggleOverlayMode,
  onHideWindow,
  onEnterCompactMode,
  hotkey,
  onReadClipboard,
  isTauri,
  appVersion,
  updateInfo,
  checkingUpdate,
  onCheckUpdate,
  onOpenUpdateBanner,
  presets,
  activePresetId,
  onSelectPreset,
}: TopBarProps) {
  return (
    <header
      className={`topbar ${overlayMode ? "is-overlay" : ""}`}
      data-tauri-drag-region={overlayMode ? "" : undefined}
    >
      <div className="topbar-inner" data-tauri-drag-region={overlayMode ? "" : undefined}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
              <path
                d="M12 2L20 12L12 22L4 12L12 2Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M12 6.5V17.5M8.5 13H15.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="brand-title">PoE2 Helper</span>
          {updateInfo?.updateAvailable ? (
            <button
              type="button"
              className="version-pill has-update tabular"
              onClick={onOpenUpdateBanner}
              title={`Доступно обновление v${updateInfo.latestVersion} — нажми, чтобы открыть`}
            >
              ↑ v{updateInfo.latestVersion}
            </button>
          ) : (
            <button
              type="button"
              className="version-pill tabular"
              onClick={onCheckUpdate}
              disabled={checkingUpdate}
              title="Проверить обновления на GitHub"
            >
              {checkingUpdate && <RefreshCw size={10} className="spin" aria-hidden="true" />}
              v{appVersion}
            </button>
          )}
        </div>

        <nav className="nav-tabs" aria-label="Режимы работы">
          <button
            type="button"
            className={`nav-tab ${tab === "calculator" ? "active" : ""}`}
            onClick={() => onTabChange("calculator")}
          >
            <Swords size={13} />
            Кузница
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === "character" ? "active" : ""}`}
            onClick={() => onTabChange("character")}
          >
            <Shield size={13} />
            Персонаж
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === "compare" ? "active" : ""}`}
            onClick={() => onTabChange("compare")}
          >
            <Scale size={13} />
            Сравнение
          </button>
        </nav>

        {presets.length > 1 && (
          <label className="preset-quick-wrap" title="Быстрое переключение активного персонажа">
            <UserRound size={12} className="preset-quick-icon" aria-hidden="true" />
            <select
              className="preset-quick-select"
              value={activePresetId}
              onChange={(e) => onSelectPreset(e.target.value)}
              aria-label="Активный персонаж"
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.profile.config.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="topbar-controls">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onReadClipboard}
            title="Вставить оружие из буфера обмена"
          >
            <ClipboardPaste size={12} />
            Из буфера
          </button>

          <button
            type="button"
            className={`btn btn-sm ${watchEnabled ? "btn-active" : ""}`}
            onClick={onToggleWatch}
            title={
              isTauri
                ? "Автоматически подхватывать предметы при Ctrl+C в PoE2"
                : "Авто-перехват работает в десктопной версии Tauri"
            }
          >
            <span className={`pulse-dot ${watchEnabled ? "on" : ""}`} />
            Авто Ctrl+C
          </button>

          <button
            type="button"
            className={`btn btn-sm ${overlayMode ? "btn-active" : ""}`}
            onClick={onToggleOverlayMode}
            title={`Режим оверлея без рамки поверх игры (${hotkey} — показать/скрыть, Esc — скрыть). В PoE2 выбери «Оконный на весь экран».`}
          >
            <Layers size={12} />
            Оверлей
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={onEnterCompactMode}
            title={`Компактный мини-HUD поверх игры (${hotkey} — скрыть/показать)`}
          >
            <Minimize2 size={12} />
            Мини
          </button>

          <button
            type="button"
            className={`btn btn-sm ${alwaysOnTop ? "btn-active" : ""}`}
            onClick={onToggleAlwaysOnTop}
            title="Закрепить окно поверх игры и других окон"
            aria-label={alwaysOnTop ? "Открепить окно" : "Закрепить поверх окон"}
          >
            {alwaysOnTop ? <Pin size={12} /> : <PinOff size={12} />}
            Поверх
          </button>

          {overlayMode && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onHideWindow}
              title="Скрыть оверлей (Esc / Alt+D)"
              aria-label="Скрыть оверлей"
              style={{ padding: "3px 6px" }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
