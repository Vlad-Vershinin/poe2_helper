import { useCallback, useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import {
  calculateDps,
  emptyWeaponStats,
  getAppSettings,
  getPresets,
  getRuneCatalog,
  isTauriRuntime,
  onClipboardNotice,
  onClipboardWeapon,
  parseWeapon,
  readClipboardWeapon,
  setAlwaysOnTop,
  setClipboardWatch,
  simulateUpgrade,
} from "./lib/api";
import { TopBar, type AppTab } from "./components/TopBar";
import { DpsSummaryCard } from "./components/DpsSummaryCard";
import { WeaponInputPanel } from "./components/WeaponInputPanel";
import { ManualStatsEditor } from "./components/ManualStatsEditor";
import { UpgradeSimulator } from "./components/UpgradeSimulator";
import { HistoryStrip } from "./components/HistoryStrip";
import { CompareView } from "./components/CompareView";
import type {
  DpsBreakdown,
  SamplePreset,
  SocketableSpec,
  UpgradeSimulationInput,
  UpgradeSimulationResult,
  WeaponHistoryEntry,
  WeaponStats,
} from "./types/poe2";

const EMPTY_DPS: DpsBreakdown = {
  physDps: 0,
  fireDps: 0,
  coldDps: 0,
  lightningDps: 0,
  elementalUntypedDps: 0,
  eleDps: 0,
  chaosDps: 0,
  totalDps: 0,
  avgHitPhys: 0,
  avgHitEle: 0,
  avgHitChaos: 0,
  avgHitTotal: 0,
  attacksPerSecond: 0,
  critChance: 0,
  effectiveCritDps100: 0,
};

interface ToastState {
  message: string;
  kind: "info" | "success" | "error";
}

function buildDefaultSimInput(
  stats: WeaponStats,
  runes: SocketableSpec[]
): UpgradeSimulationInput {
  const empty = runes.find((r) => r.id === "empty") ?? {
    id: "empty",
    label: "Пустой сокет",
    incPhysPct: 0,
    flatPhys: { min: 0, max: 0 },
    flatFire: { min: 0, max: 0 },
    flatCold: { min: 0, max: 0 },
    flatLightning: { min: 0, max: 0 },
    flatChaos: { min: 0, max: 0 },
    incApsPct: 0,
  };
  const slotCount = Math.max(stats.sockets, stats.detectedRunes.length, 0);
  return {
    targetQuality: stats.quality,
    replaceExistingRunes: false,
    sockets: Array.from({ length: Math.min(slotCount, 4) }, () => empty),
    extraIncPhysPct: 0,
    extraIncApsPct: 0,
  };
}

export function App() {
  const isTauri = isTauriRuntime();
  const [tab, setTab] = useState<AppTab>("calculator");
  const tabRef = useRef<AppTab>("calculator");
  tabRef.current = tab;

  const [presets, setPresets] = useState<SamplePreset[]>([]);
  const [runes, setRunes] = useState<SocketableSpec[]>([]);
  const runesRef = useRef<SocketableSpec[]>([]);
  runesRef.current = runes;

  const [watchEnabled, setWatchEnabled] = useState(isTauri);
  const [alwaysOnTopState, setAlwaysOnTopState] = useState(false);

  const [activeStats, setActiveStats] = useState<WeaponStats>(emptyWeaponStats);
  const [activeDps, setActiveDps] = useState<DpsBreakdown>(EMPTY_DPS);
  const [rawText, setRawText] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);

  const [simInput, setSimInput] = useState<UpgradeSimulationInput>(() =>
    buildDefaultSimInput(emptyWeaponStats(), [])
  );
  const [simResult, setSimResult] = useState<UpgradeSimulationResult | null>(null);

  const [currentSlot, setCurrentSlot] = useState<WeaponStats>(emptyWeaponStats);
  const [candidateSlot, setCandidateSlot] = useState<WeaponStats>(emptyWeaponStats);
  const [history, setHistory] = useState<WeaponHistoryEntry[]>([]);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string, kind: ToastState["kind"] = "info") => {
    setToast({ message, kind });
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const pushHistory = useCallback((stats: WeaponStats, dps: DpsBreakdown) => {
    const key = `${stats.name}|${stats.baseType}|${dps.totalDps.toFixed(1)}`;
    setHistory((prev) => {
      const filtered = prev.filter(
        (e) => `${e.stats.name}|${e.stats.baseType}|${e.dps.totalDps.toFixed(1)}` !== key
      );
      return [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, stats, dps, timestamp: Date.now() },
        ...filtered,
      ].slice(0, 8);
    });
  }, []);

  const loadWeapon = useCallback(
    (stats: WeaponStats, dps: DpsBreakdown, nextRaw?: string, addToHistory = true) => {
      setActiveStats(stats);
      setActiveDps(dps);
      setParseError(null);
      if (nextRaw !== undefined) {
        setRawText(nextRaw);
      } else if (stats.rawText !== null) {
        setRawText(stats.rawText);
      }
      setSimInput(buildDefaultSimInput(stats, runesRef.current));
      if (addToHistory) {
        pushHistory(stats, dps);
      }
    },
    [pushHistory]
  );

  // Инициализация приложения: настройки, каталог рун, пресеты и стартовый предмет.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [settings, runeList, presetList] = await Promise.all([
        getAppSettings(),
        getRuneCatalog(),
        getPresets(),
      ]);
      if (cancelled) return;
      setWatchEnabled(settings.watchEnabled);
      setAlwaysOnTopState(settings.alwaysOnTop);
      setRunes(runeList);
      runesRef.current = runeList;
      setPresets(presetList);

      if (presetList.length > 0) {
        const first = await parseWeapon(presetList[0].rawText);
        if (cancelled) return;
        loadWeapon(first.stats, first.dps, presetList[0].rawText, true);
        setCurrentSlot(first.stats);

        if (presetList.length > 1) {
          const second = await parseWeapon(presetList[1].rawText);
          if (cancelled) return;
          setCandidateSlot(second.stats);
          pushHistory(second.stats, second.dps);
        } else {
          setCandidateSlot(first.stats);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadWeapon, pushHistory]);

  // Пересчёт DPS при любом изменении характеристик (включая ручной ввод).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const dps = await calculateDps(activeStats);
      if (!cancelled) setActiveDps(dps);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats]);

  // Пересчёт симуляции апгрейда при изменении предмета или параметров симулятора.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await simulateUpgrade(activeStats, simInput);
      if (!cancelled) setSimResult(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats, simInput]);

  // Подписка на события фонового перехватчика буфера обмена из Rust.
  useEffect(() => {
    let unlistenWeapon: (() => void) | undefined;
    let unlistenNotice: (() => void) | undefined;

    (async () => {
      unlistenWeapon = await onClipboardWeapon((payload) => {
        pushHistory(payload.stats, payload.dps);
        if (tabRef.current === "compare") {
          setCandidateSlot(payload.stats);
          showToast(
            `В «Кандидат» (B): ${payload.stats.name} (${payload.dps.totalDps.toFixed(1)} DPS)`,
            "success"
          );
        } else {
          loadWeapon(payload.stats, payload.dps, payload.stats.rawText ?? "", false);
          showToast(
            `Подхвачено: ${payload.stats.name} (${payload.dps.totalDps.toFixed(1)} DPS)`,
            "success"
          );
        }
      });
      unlistenNotice = await onClipboardNotice((msg) => {
        showToast(msg, "info");
      });
    })();

    return () => {
      unlistenWeapon?.();
      unlistenNotice?.();
    };
  }, [loadWeapon, pushHistory, showToast]);

  const handleParseText = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      try {
        const res = await parseWeapon(text);
        loadWeapon(res.stats, res.dps, text, true);
        showToast(`Распознано: ${res.stats.name}`, "success");
      } catch (err) {
        setParseError(err instanceof Error ? err.message : String(err));
      }
    },
    [loadWeapon, showToast]
  );

  // Глобальный Ctrl+V вне полей ввода для мгновенной вставки предмета.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const text = e.clipboardData?.getData("text");
      if (text && text.includes("--------")) {
        e.preventDefault();
        if (tabRef.current === "compare") {
          parseWeapon(text)
            .then((res) => {
              setCandidateSlot(res.stats);
              pushHistory(res.stats, res.dps);
              showToast(`В «Кандидат» (B): ${res.stats.name}`, "success");
            })
            .catch((err) => showToast(String(err), "error"));
        } else {
          handleParseText(text);
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleParseText, pushHistory, showToast]);

  const handleReadClipboard = async () => {
    try {
      const res = await readClipboardWeapon();
      loadWeapon(res.stats, res.dps, res.stats.rawText ?? "", true);
      showToast(`Из буфера: ${res.stats.name}`, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setParseError(msg);
      showToast(msg, "error");
    }
  };

  const handleClearToManual = () => {
    const fresh = emptyWeaponStats();
    setActiveStats(fresh);
    setRawText("");
    setParseError(null);
    setSimInput(buildDefaultSimInput(fresh, runes));
    showToast("Режим ручного ввода с чистого листа", "info");
  };

  const handleSelectPreset = async (preset: SamplePreset) => {
    await handleParseText(preset.rawText);
  };

  const handleToggleWatch = async () => {
    const next = !watchEnabled;
    const applied = await setClipboardWatch(next);
    setWatchEnabled(applied);
    showToast(
      applied ? "Авто-перехват Ctrl+C включён" : "Авто-перехват Ctrl+C выключен",
      "info"
    );
  };

  const handleToggleAlwaysOnTop = async () => {
    try {
      const next = !alwaysOnTopState;
      const applied = await setAlwaysOnTop(next);
      setAlwaysOnTopState(applied);
      showToast(applied ? "Окно закреплено поверх всех окон" : "Окно откреплено", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handlePasteToSlot = async (slot: "current" | "candidate") => {
    try {
      const res = await readClipboardWeapon();
      if (slot === "current") {
        setCurrentSlot(res.stats);
        showToast(`В «Текущее» (A): ${res.stats.name}`, "success");
      } else {
        setCandidateSlot(res.stats);
        showToast(`В «Кандидат» (B): ${res.stats.name}`, "success");
      }
      pushHistory(res.stats, res.dps);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handlePasteTextToSlot = async (slot: "current" | "candidate", text: string) => {
    try {
      const res = await parseWeapon(text);
      if (slot === "current") {
        setCurrentSlot(res.stats);
        showToast(`В «Текущее» (A): ${res.stats.name}`, "success");
      } else {
        setCandidateSlot(res.stats);
        showToast(`В «Кандидат» (B): ${res.stats.name}`, "success");
      }
      pushHistory(res.stats, res.dps);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  return (
    <div className="app-shell">
      <TopBar
        tab={tab}
        onTabChange={setTab}
        watchEnabled={watchEnabled}
        onToggleWatch={handleToggleWatch}
        alwaysOnTop={alwaysOnTopState}
        onToggleAlwaysOnTop={handleToggleAlwaysOnTop}
        presets={presets}
        onSelectPreset={handleSelectPreset}
        isTauri={isTauri}
      />

      <main className="app-main">
        {!isTauri && (
          <div className="preview-banner">
            <Info size={14} style={{ color: "var(--gold)", flexShrink: 0 }} />
            <span>
              Режим браузерного предпросмотра — в десктоп-версии Tauri (<code>pnpm tauri dev</code>)
              работают движок на Rust, авто-перехват Ctrl+C и режим поверх окон.
            </span>
          </div>
        )}

        {tab === "calculator" ? (
          <>
            <DpsSummaryCard dps={activeDps} simulation={simResult} />

            <div className="calc-grid">
              <div className="calc-col">
                <WeaponInputPanel
                  stats={activeStats}
                  rawText={rawText}
                  parseError={parseError}
                  onRawTextChange={setRawText}
                  onParseSubmit={handleParseText}
                  onReadClipboard={handleReadClipboard}
                  onClearToManual={handleClearToManual}
                  onAssignCurrent={() => {
                    setCurrentSlot(activeStats);
                    showToast(`Сохранено в «Текущее» (A): ${activeStats.name}`, "success");
                  }}
                  onAssignCandidate={() => {
                    setCandidateSlot(activeStats);
                    showToast(`Сохранено в «Кандидат» (B): ${activeStats.name}`, "success");
                  }}
                />
                <ManualStatsEditor stats={activeStats} onChange={setActiveStats} />
              </div>

              <div className="calc-col">
                <UpgradeSimulator
                  stats={activeStats}
                  runes={runes}
                  simInput={simInput}
                  result={simResult}
                  onChange={setSimInput}
                  onReset={() => setSimInput(buildDefaultSimInput(activeStats, runes))}
                />
              </div>
            </div>

            <HistoryStrip
              entries={history}
              onLoad={(entry) => {
                loadWeapon(entry.stats, entry.dps, entry.stats.rawText ?? "", false);
                showToast(`Загружено: ${entry.stats.name}`, "info");
              }}
              onAssignCurrent={(entry) => {
                setCurrentSlot(entry.stats);
                showToast(`В «Текущее» (A): ${entry.stats.name}`, "success");
              }}
              onAssignCandidate={(entry) => {
                setCandidateSlot(entry.stats);
                showToast(`В «Кандидат» (B): ${entry.stats.name}`, "success");
              }}
            />
          </>
        ) : (
          <CompareView
            current={currentSlot}
            candidate={candidateSlot}
            runes={runes}
            onSwap={() => {
              const prevA = currentSlot;
              setCurrentSlot(candidateSlot);
              setCandidateSlot(prevA);
            }}
            onPasteToSlot={handlePasteToSlot}
            onPasteTextToSlot={handlePasteTextToSlot}
          />
        )}
      </main>

      {toast && (
        <div className={`toast ${toast.kind}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default App;
