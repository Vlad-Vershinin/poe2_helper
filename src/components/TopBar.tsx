import { useEffect, useRef, useState } from "react";
import { ChevronDown, Pin, PinOff, Scale, Swords, Sparkles } from "lucide-react";
import type { SamplePreset } from "../types/poe2";

export type AppTab = "calculator" | "compare";

interface TopBarProps {
  tab: AppTab;
  onTabChange: (tab: AppTab) => void;
  watchEnabled: boolean;
  onToggleWatch: () => void;
  alwaysOnTop: boolean;
  onToggleAlwaysOnTop: () => void;
  presets: SamplePreset[];
  onSelectPreset: (preset: SamplePreset) => void;
  isTauri: boolean;
}

export function TopBar({
  tab,
  onTabChange,
  watchEnabled,
  onToggleWatch,
  alwaysOnTop,
  onToggleAlwaysOnTop,
  presets,
  onSelectPreset,
  isTauri,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClick);
    return () => window.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Swords size={15} strokeWidth={2.2} />
          </div>
          <span className="brand-title">
            PoE2 <span className="brand-accent">DPS Forge</span>
          </span>
        </div>

        <nav className="nav-tabs" aria-label="Режимы работы">
          <button
            type="button"
            className={`nav-tab ${tab === "calculator" ? "active" : ""}`}
            onClick={() => onTabChange("calculator")}
          >
            <Swords size={14} />
            Калькулятор
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === "compare" ? "active" : ""}`}
            onClick={() => onTabChange("compare")}
          >
            <Scale size={14} />
            Сравнение
          </button>
        </nav>

        <div className="topbar-controls">
          <button
            type="button"
            className={`btn ${watchEnabled ? "btn-active" : ""}`}
            onClick={onToggleWatch}
            title={
              isTauri
                ? "Автоматически подхватывать предметы при Ctrl+C в PoE2"
                : "Авто-перехват работает в десктоп-версии Tauri"
            }
          >
            <span className={`pulse-dot ${watchEnabled ? "on" : ""}`} />
            Буфер {watchEnabled ? "вкл" : "выкл"}
          </button>

          <button
            type="button"
            className={`btn ${alwaysOnTop ? "btn-active" : ""}`}
            onClick={onToggleAlwaysOnTop}
            title="Закрепить окно поверх игры и других окон"
            aria-label={alwaysOnTop ? "Открепить окно" : "Закрепить поверх окон"}
          >
            {alwaysOnTop ? <Pin size={13} /> : <PinOff size={13} />}
            Поверх окон
          </button>

          <div className="preset-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
            >
              <Sparkles size={13} />
              Примеры
              <ChevronDown size={13} />
            </button>
            {menuOpen && (
              <div className="preset-dropdown" role="menu">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="preset-item"
                    role="menuitem"
                    onClick={() => {
                      onSelectPreset(preset);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="preset-item-title">{preset.label}</span>
                    <span className="preset-item-desc">{preset.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
