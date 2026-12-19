import { ClipboardPaste, Minimize2, Pin, PinOff, Scale, Shield, Swords } from "lucide-react";

export type AppTab = "calculator" | "character" | "compare";

interface TopBarProps {
  tab: AppTab;
  onTabChange: (tab: AppTab) => void;
  watchEnabled: boolean;
  onToggleWatch: () => void;
  alwaysOnTop: boolean;
  onToggleAlwaysOnTop: () => void;
  onEnterCompactMode: () => void;
  hotkey: string;
  onReadClipboard: () => void;
  isTauri: boolean;
}

export function TopBar({
  tab,
  onTabChange,
  watchEnabled,
  onToggleWatch,
  alwaysOnTop,
  onToggleAlwaysOnTop,
  onEnterCompactMode,
  hotkey,
  onReadClipboard,
  isTauri,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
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
          <span className="brand-title">PoE2 DPS</span>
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
            Поверх окон
          </button>
        </div>
      </div>
    </header>
  );
}
