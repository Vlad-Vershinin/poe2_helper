import { useCallback, useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import {
  buildGearTradeUrl,
  buildWeaponTradeUrl,
  calculateCharacterTotals,
  calculateDps,
  calculateDpsWithGear,
  calculateSkeletonArmyDps,
  calculateSpellDps,
  checkForUpdate,
  defaultCharacterProfile,
  defaultCharacterRoster,
  detectPreferredCasterMode,
  emptyWeaponStats,
  getActivePresetFromRoster,
  getAppSettings,
  getArmorRuneCatalog,
  getCharacterRoster,
  getRuneCatalog,
  getSkeletonCatalog,
  getSpellCatalog,
  hideWindow,
  installUpdate,
  isTauriRuntime,
  onClipboardGear,
  onClipboardNotice,
  onClipboardWeapon,
  onUpdateProgress,
  openReleaseUrl,
  openTradeUrl,
  parseGear,
  parseWeapon,
  readClipboardGear,
  readClipboardWeapon,
  saveCharacterRoster,
  setAlwaysOnTop,
  setClipboardWatch,
  setCompactMode,
  setOverlayMode,
  simulateUpgrade,
} from "./lib/api";
import { TopBar, type AppTab } from "./components/TopBar";
import { EmptyWorkbench } from "./components/EmptyWorkbench";
import { PoeTooltipCard } from "./components/PoeTooltipCard";
import { DpsForgePanel } from "./components/DpsForgePanel";
import { CasterMinionForgePanel } from "./components/CasterMinionForgePanel";
import { ManualStatsEditor } from "./components/ManualStatsEditor";
import { HistoryStrip } from "./components/HistoryStrip";
import { CompareView } from "./components/CompareView";
import { CharacterView, slotLabelRu } from "./components/CharacterView";
import { MiniHudView } from "./components/MiniHudView";
import { UpdateBanner } from "./components/UpdateBanner";
import { WhatsNewModal } from "./components/WhatsNewModal";
import {
  LAST_SEEN_VERSION_KEY,
  clearPendingReleaseNotes,
  getEntriesForUpdate,
  isNewerSemver,
  savePendingReleaseNotes,
  type ChangelogEntry,
} from "./lib/changelog";
import type {
  ArmorRuneSpec,
  CasterMode,
  CharacterConfig,
  CharacterProfile,
  CharacterRoster,
  CharacterTotals,
  CombinedDpsResult,
  DpsBreakdown,
  GearItem,
  GearSlot,
  GearSwapEvaluation,
  SkeletonArmyDpsResult,
  SkeletonArmyInput,
  SkeletonCatalogEntry,
  SocketableSpec,
  SpellCatalogEntry,
  SpellDpsInput,
  SpellDpsResult,
  UpdateInfo,
  UpdateProgress,
  UpgradeSimulationInput,
  UpgradeSimulationResult,
  WeaponHistoryEntry,
  WeaponStats,
} from "./types/poe2";

const SKELETON_INPUT_KEY = "poe2_dps_forge_skeleton_input_v1";
const SPELL_INPUT_KEY = "poe2_helper_spell_input_v1";
const PRESET_BUILDS_KEY = "poe2_helper_preset_builds_v1";
const SKIPPED_UPDATE_KEY = "poe2_dps_forge_skipped_update_v1";

interface PresetBuildSettings {
  casterMode: CasterMode;
  spellInput: SpellDpsInput;
  skeletonInput: SkeletonArmyInput;
}

function loadPresetBuildsMap(): Record<string, PresetBuildSettings> {
  try {
    const raw = localStorage.getItem(PRESET_BUILDS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, PresetBuildSettings>;
  } catch {
    // ignore storage errors
  }
  return {};
}

function savePresetBuildEntry(presetId: string, entry: PresetBuildSettings): void {
  try {
    const map = loadPresetBuildsMap();
    map[presetId] = entry;
    localStorage.setItem(PRESET_BUILDS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function deletePresetBuildEntry(presetId: string): void {
  try {
    const map = loadPresetBuildsMap();
    delete map[presetId];
    localStorage.setItem(PRESET_BUILDS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

// Фиксируем наличие прошлых данных синхронно при загрузке модуля,
// до того как эффект сохранения запишет SKELETON_INPUT_KEY в localStorage.
const HAD_PRIOR_LOCAL_STATE_AT_BOOT = (() => {
  try {
    return (
      localStorage.getItem(SKELETON_INPUT_KEY) !== null ||
      localStorage.getItem(SKIPPED_UPDATE_KEY) !== null ||
      localStorage.getItem("poe2_dps_forge_profile_v1") !== null
    );
  } catch {
    return false;
  }
})();

function loadInitialSkeletonInput(): SkeletonArmyInput {
  const fallback: SkeletonArmyInput = {
    gemLevel: 12,
    baseSpirit: 100,
    gearSpirit: 0,
    extraMinionDamagePct: 0,
    extraMinionSpeedPct: 0,
    extraMinionLevels: 0,
    selections: [
      { kind: "arsonist", count: 2 },
      { kind: "warrior", count: 2 },
    ],
  };
  try {
    const raw = localStorage.getItem(SKELETON_INPUT_KEY);
    if (raw) return { ...fallback, ...(JSON.parse(raw) as Partial<SkeletonArmyInput>) };
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function loadInitialSpellInput(): SpellDpsInput {
  const fallback: SpellDpsInput = {
    spellId: "frostbolt",
    element: "cold",
    gemLevel: 12,
    treeIncDamagePct: 100,
    treeCastSpeedPct: 15,
    treeCritChancePct: 0,
    treeCritBonusPct: 0,
    extraSpellLevels: 0,
    customBaseHit: 150,
    customCastTime: 0.85,
    customCritChance: 9,
  };
  try {
    const raw = localStorage.getItem(SPELL_INPUT_KEY);
    if (raw) return { ...fallback, ...(JSON.parse(raw) as Partial<SpellDpsInput>) };
  } catch {
    // ignore storage errors
  }
  return fallback;
}

const EMPTY_TOTALS: CharacterTotals = {
  armour: 0,
  evasion: 0,
  energyShield: 0,
  life: 0,
  mana: 0,
  spirit: 0,
  strength: 0,
  dexterity: 0,
  intelligence: 0,
  movementSpeed: 0,
  rarityFind: 0,
  fireResUncapped: -60,
  coldResUncapped: -60,
  lightningResUncapped: -60,
  chaosResUncapped: 0,
  fireResCapped: -60,
  coldResCapped: -60,
  lightningResCapped: -60,
  chaosResCapped: 0,
  fireGap: 135,
  coldGap: 135,
  lightningGap: 135,
  chaosGap: 75,
  equippedCount: 0,
};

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

function approxEq(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.01;
}

function rangeApproxEq(a: { min: number; max: number }, b: { min: number; max: number }): boolean {
  return approxEq(a.min, b.min) && approxEq(a.max, b.max);
}

function matchDetectedRune(
  detected: WeaponStats["detectedRunes"][number],
  index: number,
  runes: SocketableSpec[]
): SocketableSpec {
  const z = { min: 0, max: 0 };
  const flatPhys = detected.flatPhys ?? z;
  const incApsPct = detected.incApsPct ?? 0;
  const hasCombatStats =
    detected.incPhysPct > 0.01 ||
    incApsPct > 0.01 ||
    flatPhys.max > 0.01 ||
    detected.fire.max > 0.01 ||
    detected.cold.max > 0.01 ||
    detected.lightning.max > 0.01 ||
    detected.chaos.max > 0.01;

  if (hasCombatStats) {
    const match = runes.find(
      (r) =>
        r.id !== "empty" &&
        approxEq(r.incPhysPct, detected.incPhysPct) &&
        approxEq(r.incApsPct, incApsPct) &&
        rangeApproxEq(r.flatPhys, flatPhys) &&
        rangeApproxEq(r.flatFire, detected.fire) &&
        rangeApproxEq(r.flatCold, detected.cold) &&
        rangeApproxEq(r.flatLightning, detected.lightning) &&
        rangeApproxEq(r.flatChaos, detected.chaos)
    );
    if (match) return match;
  } else {
    const lower = detected.description.toLowerCase();
    const byId = (id: string) => runes.find((r) => r.id === id);
    if ((lower.includes("leech") || lower.includes("похищ")) && (lower.includes("life") || lower.includes("здоров"))) {
      const m = byId("body_weapon");
      if (m) return m;
    } else if ((lower.includes("leech") || lower.includes("похищ")) && (lower.includes("mana") || lower.includes("ман"))) {
      const m = byId("mind_weapon");
      if (m) return m;
    } else if (lower.includes("killed") || lower.includes("убит")) {
      const m = byId("rebirth_weapon");
      if (m) return m;
    } else if (lower.includes("accuracy") || lower.includes("меткост")) {
      const m = byId("vision_weapon");
      if (m) return m;
    } else if (lower.includes("stun") || lower.includes("оглуш")) {
      const m = byId("stone_weapon");
      if (m) return m;
    } else if (lower.includes("strength") || lower.includes("к силе")) {
      const m = byId("robust_weapon");
      if (m) return m;
    } else if (lower.includes("dexterity") || lower.includes("к ловкост")) {
      const m = byId("adept_weapon");
      if (m) return m;
    } else if (lower.includes("intelligence") || lower.includes("к интеллект")) {
      const m = byId("resolve_weapon");
      if (m) return m;
    }
  }

  return {
    id: `detected_${index}`,
    label: `Вставлена: ${detected.description}`,
    incPhysPct: detected.incPhysPct,
    flatPhys,
    flatFire: detected.fire,
    flatCold: detected.cold,
    flatLightning: detected.lightning,
    flatChaos: detected.chaos,
    incApsPct,
  };
}

function buildDefaultSimInput(
  stats: WeaponStats,
  runes: SocketableSpec[]
): UpgradeSimulationInput {
  const empty = runes.find((r) => r.id === "empty") ?? {
    id: "empty",
    label: "Пустое гнездо",
    incPhysPct: 0,
    flatPhys: { min: 0, max: 0 },
    flatFire: { min: 0, max: 0 },
    flatCold: { min: 0, max: 0 },
    flatLightning: { min: 0, max: 0 },
    flatChaos: { min: 0, max: 0 },
    incApsPct: 0,
  };
  const slotCount = Math.min(Math.max(stats.sockets, stats.detectedRunes.length, 0), 4);
  const sockets = Array.from({ length: slotCount }, (_, idx) => {
    const detected = stats.detectedRunes[idx];
    return detected ? matchDetectedRune(detected, idx, runes) : empty;
  });
  return {
    targetQuality: stats.quality,
    replaceExistingRunes: stats.detectedRunes.length > 0,
    sockets,
    extraIncPhysPct: 0,
    extraIncApsPct: 0,
  };
}

export function App() {
  const isTauri = isTauriRuntime();
  const [tab, setTab] = useState<AppTab>("calculator");
  const tabRef = useRef<AppTab>("calculator");
  tabRef.current = tab;

  const [runes, setRunes] = useState<SocketableSpec[]>([]);
  const runesRef = useRef<SocketableSpec[]>([]);
  runesRef.current = runes;
  const [armorRunes, setArmorRunes] = useState<ArmorRuneSpec[]>([]);
  const [skeletonCatalog, setSkeletonCatalog] = useState<SkeletonCatalogEntry[]>([]);
  const [skeletonInput, setSkeletonInput] = useState<SkeletonArmyInput>(loadInitialSkeletonInput);
  const [skeletonResult, setSkeletonResult] = useState<SkeletonArmyDpsResult | null>(null);
  const [casterMode, setCasterMode] = useState<CasterMode>("spell");
  const [spellCatalog, setSpellCatalog] = useState<SpellCatalogEntry[]>([]);
  const [spellInput, setSpellInput] = useState<SpellDpsInput>(loadInitialSpellInput);
  const [spellResult, setSpellResult] = useState<SpellDpsResult | null>(null);

  const [watchEnabled, setWatchEnabled] = useState(isTauri);
  const [alwaysOnTopState, setAlwaysOnTopState] = useState(false);
  const [compactMode, setCompactModeState] = useState(false);
  const [overlayMode, setOverlayModeState] = useState(false);
  const [overlayTipDismissed, setOverlayTipDismissed] = useState(false);
  const [hotkey, setHotkey] = useState("Alt+D");
  const [appVersion, setAppVersion] = useState("0.3.1");
  const [whatsNew, setWhatsNew] = useState<{
    currentVersion: string;
    previousVersion: string | null;
    entries: ChangelogEntry[];
  } | null>(null);
  const whatsNewCheckedRef = useRef(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateBannerOpen, setUpdateBannerOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<UpdateProgress | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [hudFocus, setHudFocus] = useState<"weapon" | "gear">("weapon");
  const [includeGearInDps, setIncludeGearInDps] = useState(true);
  const [combinedDps, setCombinedDps] = useState<CombinedDpsResult | null>(null);
  const [latestGearEval, setLatestGearEval] = useState<GearSwapEvaluation | null>(null);

  const [activeStats, setActiveStats] = useState<WeaponStats | null>(null);
  const [activeDps, setActiveDps] = useState<DpsBreakdown>(EMPTY_DPS);
  const [rawText, setRawText] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const [simInput, setSimInput] = useState<UpgradeSimulationInput>(() =>
    buildDefaultSimInput(emptyWeaponStats(), [])
  );
  const [simResult, setSimResult] = useState<UpgradeSimulationResult | null>(null);
  const [focusedSocketIndex, setFocusedSocketIndex] = useState<number | null>(null);
  const socketRefs = useRef<Array<HTMLSelectElement | null>>([]);

  const [currentSlot, setCurrentSlot] = useState<WeaponStats | null>(null);
  const [candidateSlot, setCandidateSlot] = useState<WeaponStats | null>(null);
  const [history, setHistory] = useState<WeaponHistoryEntry[]>([]);

  // Пресеты персонажей (броня/бижутерия) и режим «Одевать по Ctrl+C»
  const [roster, setRoster] = useState<CharacterRoster>(defaultCharacterRoster);
  const rosterRef = useRef<CharacterRoster>(roster);
  rosterRef.current = roster;
  const activePreset = getActivePresetFromRoster(roster);
  const profile = activePreset.profile;
  const profileRef = useRef<CharacterProfile>(profile);
  profileRef.current = profile;
  const [charTotals, setCharTotals] = useState<CharacterTotals>(EMPTY_TOTALS);
  const [equipCaptureMode, setEquipCaptureMode] = useState(false);
  const equipCaptureRef = useRef(false);
  equipCaptureRef.current = equipCaptureMode;
  const [gearCandidate, setGearCandidate] = useState<GearItem | null>(null);
  const [gearCandidateSlot, setGearCandidateSlot] = useState<GearSlot | null>(null);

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
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          stats,
          dps,
          timestamp: Date.now(),
        },
        ...filtered,
      ].slice(0, 8);
    });
  }, []);

  const loadWeapon = useCallback(
    (stats: WeaponStats, dps: DpsBreakdown, nextRaw?: string, addToHistory = true) => {
      setActiveStats(stats);
      setActiveDps(dps);
      if (stats.kind && stats.kind !== "martial") {
        setCasterMode(detectPreferredCasterMode(stats));
      }
      setParseError(null);
      setFocusedSocketIndex(null);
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

  // Инициализация: настройки, каталоги рун/скелетов и сохранённый профиль персонажа.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [settings, runeList, armorRuneList, skelList, spellList, savedRoster] =
        await Promise.all([
          getAppSettings(),
          getRuneCatalog(),
          getArmorRuneCatalog(),
          getSkeletonCatalog(),
          getSpellCatalog(),
          getCharacterRoster(),
        ]);
      if (cancelled) return;
      setWatchEnabled(settings.watchEnabled);
      setAlwaysOnTopState(settings.alwaysOnTop);
      setCompactModeState(settings.compactMode ?? false);
      setOverlayModeState(settings.overlayMode ?? false);
      setHotkey(settings.hotkey ?? "Alt+D");
      const resolvedVersion = settings.appVersion || "0.3.1";
      setAppVersion(resolvedVersion);
      if (!whatsNewCheckedRef.current) {
        whatsNewCheckedRef.current = true;
        try {
          const lastSeen = localStorage.getItem(LAST_SEEN_VERSION_KEY);
          if (lastSeen === null) {
            if (HAD_PRIOR_LOCAL_STATE_AT_BOOT) {
              setWhatsNew({
                currentVersion: resolvedVersion,
                previousVersion: null,
                entries: getEntriesForUpdate(resolvedVersion, null),
              });
            } else {
              // Чистая первая установка — просто запоминаем версию, окно изменений не показываем.
              localStorage.setItem(LAST_SEEN_VERSION_KEY, resolvedVersion);
            }
          } else if (isNewerSemver(lastSeen, resolvedVersion)) {
            setWhatsNew({
              currentVersion: resolvedVersion,
              previousVersion: lastSeen,
              entries: getEntriesForUpdate(resolvedVersion, lastSeen),
            });
          } else if (lastSeen !== resolvedVersion) {
            localStorage.setItem(LAST_SEEN_VERSION_KEY, resolvedVersion);
          }
        } catch {
          // ignore storage errors
        }
      }
      setRunes(runeList);
      runesRef.current = runeList;
      setArmorRunes(armorRuneList);
      setSkeletonCatalog(skelList);
      setSpellCatalog(spellList);
      setRoster(savedRoster);
      rosterRef.current = savedRoster;
      const active = getActivePresetFromRoster(savedRoster);
      profileRef.current = active.profile;
      const savedBuild = loadPresetBuildsMap()[active.id];
      if (savedBuild) {
        setCasterMode(savedBuild.casterMode);
        setSpellInput(savedBuild.spellInput);
        setSkeletonInput(savedBuild.skeletonInput);
      }
      const totals = await calculateCharacterTotals(active.profile);
      if (!cancelled) setCharTotals(totals);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckUpdate = useCallback(
    async (silent: boolean) => {
      setCheckingUpdate(true);
      try {
        const info = await checkForUpdate();
        setUpdateInfo(info);
        setAppVersion(info.currentVersion);
        if (info.updateAvailable) {
          let skipped: string | null = null;
          try {
            skipped = localStorage.getItem(SKIPPED_UPDATE_KEY);
          } catch {
            // ignore storage errors
          }
          if (silent) {
            if (info.canAutoInstall && skipped !== info.latestVersion) {
              setUpdateBannerOpen(true);
            }
          } else {
            setUpdateError(null);
            setUpdateBannerOpen(true);
            showToast(`Доступна версия v${info.latestVersion}`, "info");
          }
        } else if (!silent) {
          showToast(`Установлена последняя версия v${info.currentVersion}`, "success");
        }
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : String(err), "error");
        }
      } finally {
        setCheckingUpdate(false);
      }
    },
    [showToast]
  );

  const handleInstallUpdate = useCallback(async () => {
    if (!updateInfo || installingUpdate) return;
    setInstallingUpdate(true);
    setUpdateError(null);
    setUpdateProgress(null);
    try {
      savePendingReleaseNotes({
        version: updateInfo.latestVersion,
        notes: updateInfo.releaseNotes,
        releaseUrl: updateInfo.releaseUrl,
      });
      await installUpdate(updateInfo);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setUpdateError(message);
      setInstallingUpdate(false);
      showToast(message, "error");
    }
  }, [updateInfo, installingUpdate, showToast]);

  const handleDismissUpdate = useCallback(() => {
    setUpdateBannerOpen(false);
    if (updateInfo?.latestVersion) {
      try {
        localStorage.setItem(SKIPPED_UPDATE_KEY, updateInfo.latestVersion);
      } catch {
        // ignore storage errors
      }
    }
  }, [updateInfo]);

  const handleOpenRelease = useCallback(async () => {
    if (!updateInfo) return;
    try {
      await openReleaseUrl(updateInfo.releaseUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  }, [updateInfo, showToast]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void onUpdateProgress((p) => setUpdateProgress(p)).then((fn) => {
      unlisten = fn;
    });
    const timer = window.setTimeout(() => {
      void handleCheckUpdate(true);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
      if (unlisten) unlisten();
    };
  }, [handleCheckUpdate]);

  // Сохраняем выбранную армию скелетов локально.
  useEffect(() => {
    try {
      localStorage.setItem(SKELETON_INPUT_KEY, JSON.stringify(skeletonInput));
    } catch {
      // ignore storage errors
    }
  }, [skeletonInput]);

  // Сохраняем выбранное заклинание и базу с дерева локально.
  useEffect(() => {
    try {
      localStorage.setItem(SPELL_INPUT_KEY, JSON.stringify(spellInput));
    } catch {
      // ignore storage errors
    }
  }, [spellInput]);

  // Сохраняем выбранные настройки заклинания / скелетов также в привязке к активному пресету.
  useEffect(() => {
    savePresetBuildEntry(activePreset.id, {
      casterMode,
      spellInput,
      skeletonInput,
    });
  }, [activePreset.id, casterMode, spellInput, skeletonInput]);

  // Пересчёт DPS заклинания, когда активен посох / жезл / скипетр.
  useEffect(() => {
    if (!activeStats || !activeStats.kind || activeStats.kind === "martial") {
      setSpellResult(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await calculateSpellDps(activeStats, spellInput);
      if (!cancelled) setSpellResult(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats, spellInput]);

  // Пересчёт армии скелетов, когда активен жезл / скипетр / посох заклинателя.
  useEffect(() => {
    if (!activeStats || !activeStats.kind || activeStats.kind === "martial") {
      setSkeletonResult(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await calculateSkeletonArmyDps(activeStats, {
        ...skeletonInput,
        gearSpirit: charTotals.spirit,
      });
      if (!cancelled) setSkeletonResult(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats, skeletonInput, charTotals.spirit]);

  const handleCloseWhatsNew = useCallback(() => {
    setWhatsNew((prev) => {
      if (prev) {
        try {
          localStorage.setItem(LAST_SEEN_VERSION_KEY, prev.currentVersion);
        } catch {
          // ignore storage errors
        }
        clearPendingReleaseNotes();
      }
      return null;
    });
  }, []);

  // `Esc` закрывает окно «Что нового»; в режиме оверлея — скрывает окно обратно в игру.
  useEffect(() => {
    if (!overlayMode && !whatsNew) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (whatsNew) {
        handleCloseWhatsNew();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        target.blur();
        return;
      }
      if (overlayMode) {
        void hideWindow();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [overlayMode, whatsNew, handleCloseWhatsNew]);

  const persistRoster = useCallback(
    async (nextRoster: CharacterRoster) => {
      setRoster(nextRoster);
      rosterRef.current = nextRoster;
      const nextActive = getActivePresetFromRoster(nextRoster);
      profileRef.current = nextActive.profile;
      try {
        const totals = await saveCharacterRoster(nextRoster);
        setCharTotals(totals);
      } catch (err) {
        showToast(err instanceof Error ? err.message : String(err), "error");
      }
    },
    [showToast]
  );

  const persistProfile = useCallback(
    async (next: CharacterProfile) => {
      const cur = rosterRef.current;
      const nextRoster: CharacterRoster = {
        ...cur,
        presets: cur.presets.map((p) => (p.id === cur.activeId ? { ...p, profile: next } : p)),
      };
      await persistRoster(nextRoster);
    },
    [persistRoster]
  );

  const handleSelectPreset = useCallback(
    (id: string) => {
      const cur = rosterRef.current;
      if (id === cur.activeId) return;
      const target = cur.presets.find((p) => p.id === id);
      if (!target) return;
      const nextRoster: CharacterRoster = { ...cur, activeId: id };
      setGearCandidate(null);
      setGearCandidateSlot(null);
      const savedBuild = loadPresetBuildsMap()[id];
      if (savedBuild) {
        setCasterMode(savedBuild.casterMode);
        setSpellInput(savedBuild.spellInput);
        setSkeletonInput(savedBuild.skeletonInput);
      }
      void persistRoster(nextRoster);
      showToast(`Персонаж: ${target.profile.config.name}`, "info");
    },
    [persistRoster, showToast]
  );

  const handleCreatePreset = useCallback(
    (name: string) => {
      const cur = rosterRef.current;
      const id = `char-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const activeCfg = getActivePresetFromRoster(cur).profile.config;
      const freshProfile = defaultCharacterProfile(name);
      freshProfile.config.tradeLeague = activeCfg.tradeLeague;
      freshProfile.config.tradeRuSite = activeCfg.tradeRuSite;
      const nextRoster: CharacterRoster = {
        activeId: id,
        presets: [...cur.presets, { id, profile: freshProfile }],
      };
      setGearCandidate(null);
      setGearCandidateSlot(null);
      void persistRoster(nextRoster);
      showToast(`Создан пресет «${name}»`, "success");
    },
    [persistRoster, showToast]
  );

  const handleDuplicatePreset = useCallback(() => {
    const cur = rosterRef.current;
    const source = getActivePresetFromRoster(cur);
    const id = `char-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const copyName = `${source.profile.config.name} (копия)`;
    const clonedProfile: CharacterProfile = JSON.parse(JSON.stringify(source.profile));
    clonedProfile.config.name = copyName;
    savePresetBuildEntry(id, {
      casterMode,
      spellInput,
      skeletonInput,
    });
    const nextRoster: CharacterRoster = {
      activeId: id,
      presets: [...cur.presets, { id, profile: clonedProfile }],
    };
    setGearCandidate(null);
    setGearCandidateSlot(null);
    void persistRoster(nextRoster);
    showToast(`Скопирован пресет «${copyName}»`, "success");
  }, [persistRoster, showToast, casterMode, spellInput, skeletonInput]);

  const handleRenamePreset = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const cur = rosterRef.current;
      const nextRoster: CharacterRoster = {
        ...cur,
        presets: cur.presets.map((p) =>
          p.id === id
            ? {
                ...p,
                profile: {
                  ...p.profile,
                  config: { ...p.profile.config, name: trimmed },
                },
              }
            : p
        ),
      };
      void persistRoster(nextRoster);
      showToast(`Переименовано: ${trimmed}`, "success");
    },
    [persistRoster, showToast]
  );

  const handleDeletePreset = useCallback(
    (id: string) => {
      const cur = rosterRef.current;
      if (cur.presets.length <= 1) return;
      const removed = cur.presets.find((p) => p.id === id);
      const remaining = cur.presets.filter((p) => p.id !== id);
      const nextActiveId = cur.activeId === id ? remaining[0].id : cur.activeId;
      deletePresetBuildEntry(id);
      setGearCandidate(null);
      setGearCandidateSlot(null);
      const nextRoster: CharacterRoster = {
        activeId: nextActiveId,
        presets: remaining,
      };
      const savedBuild = loadPresetBuildsMap()[nextActiveId];
      if (savedBuild) {
        setCasterMode(savedBuild.casterMode);
        setSpellInput(savedBuild.spellInput);
        setSkeletonInput(savedBuild.skeletonInput);
      }
      void persistRoster(nextRoster);
      showToast(`Удалён пресет «${removed?.profile.config.name ?? "Персонаж"}»`, "info");
    },
    [persistRoster, showToast]
  );

  const pickSmartSlot = useCallback((item: GearItem, prof: CharacterProfile): GearSlot => {
    if (item.slot === "ring1" && prof.slots.ring1 && !prof.slots.ring2) {
      return "ring2";
    }
    return item.slot;
  }, []);

  const handleIncomingGear = useCallback(
    (item: GearItem) => {
      const prof = profileRef.current;
      if (tabRef.current === "character" && equipCaptureRef.current) {
        const target = pickSmartSlot(item, prof);
        const next: CharacterProfile = {
          ...prof,
          slots: { ...prof.slots, [target]: { ...item, slot: target } },
        };
        void persistProfile(next);
        showToast(`Надето в «${slotLabelRu(target)}»: ${item.name}`, "success");
      } else {
        setGearCandidate(item);
        setGearCandidateSlot(item.slot);
        setHudFocus("gear");
        setTab("character");
        showToast(`Оценка экипировки: ${item.name}`, "info");
      }
    },
    [persistProfile, pickSmartSlot, showToast]
  );

  // Пересчёт DPS при изменении активного оружия.
  useEffect(() => {
    if (!activeStats) {
      setActiveDps(EMPTY_DPS);
      return;
    }
    let cancelled = false;
    (async () => {
      const dps = await calculateDps(activeStats);
      if (!cancelled) setActiveDps(dps);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats]);

  // Пересчёт DPS с учётом надетого колчана/колец/перчаток.
  useEffect(() => {
    if (!activeStats) {
      setCombinedDps(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await calculateDpsWithGear(activeStats, profile);
      if (!cancelled) setCombinedDps(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats, profile]);

  // Пересчёт симуляции апгрейда.
  useEffect(() => {
    if (!activeStats) {
      setSimResult(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await simulateUpgrade(activeStats, simInput);
      if (!cancelled) setSimResult(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStats, simInput]);

  // Подписка на авто-перехват буфера обмена из Rust (оружие + броня/бижутерия).
  useEffect(() => {
    let unlistenWeapon: (() => void) | undefined;
    let unlistenGear: (() => void) | undefined;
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
          setHudFocus("weapon");
          if (tabRef.current === "character") setTab("calculator");
          showToast(
            `Подхвачено: ${payload.stats.name} (${payload.dps.totalDps.toFixed(1)} DPS)`,
            "success"
          );
        }
      });
      unlistenGear = await onClipboardGear((item) => {
        handleIncomingGear(item);
      });
      unlistenNotice = await onClipboardNotice((msg) => {
        showToast(msg, "info");
      });
    })();

    return () => {
      unlistenWeapon?.();
      unlistenGear?.();
      unlistenNotice?.();
    };
  }, [handleIncomingGear, loadWeapon, pushHistory, showToast]);

  const handleParseText = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      try {
        const res = await parseWeapon(text);
        loadWeapon(res.stats, res.dps, text, true);
        setManualOpen(false);
        showToast(`Распознано: ${res.stats.name}`, "success");
      } catch (err) {
        setParseError(err instanceof Error ? err.message : String(err));
      }
    },
    [loadWeapon, showToast]
  );

  // Глобальный Ctrl+V вне полей ввода (автоматически различает оружие и броню).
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
        if (tabRef.current === "character") {
          parseGear(text)
            .then((item) => handleIncomingGear(item))
            .catch(() => handleParseText(text));
        } else if (tabRef.current === "compare") {
          parseWeapon(text)
            .then((res) => {
              setCandidateSlot(res.stats);
              pushHistory(res.stats, res.dps);
              showToast(`В «Кандидат» (B): ${res.stats.name}`, "success");
            })
            .catch((err) => showToast(String(err), "error"));
        } else {
          parseWeapon(text)
            .then((res) => {
              loadWeapon(res.stats, res.dps, text, true);
              setManualOpen(false);
              showToast(`Распознано: ${res.stats.name}`, "success");
            })
            .catch(() => {
              parseGear(text)
                .then((item) => handleIncomingGear(item))
                .catch((err) => setParseError(err instanceof Error ? err.message : String(err)));
            });
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleIncomingGear, handleParseText, loadWeapon, pushHistory, showToast]);

  const handleReadClipboard = async () => {
    try {
      if (tabRef.current === "character") {
        const gear = await readClipboardGear();
        handleIncomingGear(gear);
        return;
      }
      const res = await readClipboardWeapon();
      if (tabRef.current === "compare") {
        setCandidateSlot(res.stats);
        pushHistory(res.stats, res.dps);
        showToast(`В «Кандидат» (B): ${res.stats.name}`, "success");
      } else {
        loadWeapon(res.stats, res.dps, res.stats.rawText ?? "", true);
        setManualOpen(false);
        showToast(`Из буфера: ${res.stats.name}`, "success");
      }
    } catch (err) {
      // Если нажали «Из буфера» на Кузнице с бронёй в буфере — аккуратно переключим на «Персонаж».
      try {
        const gear = await readClipboardGear();
        handleIncomingGear(gear);
        return;
      } catch {
        const msg = err instanceof Error ? err.message : String(err);
        setParseError(msg);
        showToast(msg, "error");
      }
    }
  };

  const handleStartManual = () => {
    const fresh = emptyWeaponStats();
    setActiveStats(fresh);
    setRawText("");
    setParseError(null);
    setSimInput(buildDefaultSimInput(fresh, runes));
    setManualOpen(true);
    setTab("calculator");
  };

  const handleClear = () => {
    setActiveStats(null);
    setActiveDps(EMPTY_DPS);
    setRawText("");
    setParseError(null);
    setManualOpen(false);
    setSimResult(null);
    setFocusedSocketIndex(null);
  };

  const handleSocketClick = (index: number) => {
    const empty = runes.find((r) => r.id === "empty");
    if (empty && index >= simInput.sockets.length) {
      const nextSockets = Array.from(
        { length: Math.min(index + 1, 4) },
        (_, i) => simInput.sockets[i] ?? empty
      );
      setSimInput({ ...simInput, sockets: nextSockets });
    }
    setFocusedSocketIndex(index);
    setTimeout(() => {
      const el = socketRefs.current[index];
      el?.focus();
    }, 30);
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
      showToast(applied ? "Окно закреплено поверх окон" : "Окно откреплено", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleToggleCompactMode = async () => {
    try {
      const next = !compactMode;
      const applied = await setCompactMode(next);
      setCompactModeState(applied);
      if (applied) setAlwaysOnTopState(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleToggleOverlayMode = async () => {
    try {
      const next = !overlayMode;
      const applied = await setOverlayMode(next);
      setOverlayModeState(applied);
      if (applied) {
        setAlwaysOnTopState(true);
        setOverlayTipDismissed(false);
        showToast("Оверлей включён: Alt+D — показать/скрыть, Esc — скрыть", "info");
      } else {
        showToast("Обычный оконный режим восстановлен", "info");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleHideWindow = async () => {
    try {
      await hideWindow();
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleOpenWeaponTrade = async () => {
    if (!activeStats) return;
    try {
      const url = await buildWeaponTradeUrl(
        activeStats,
        profile.config.tradeLeague ?? "Standard",
        profile.config.tradeRuSite ?? true
      );
      await openTradeUrl(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleOpenGearTrade = async (item: GearItem) => {
    try {
      const url = await buildGearTradeUrl(
        item,
        profile.config.tradeLeague ?? "Standard",
        profile.config.tradeRuSite ?? true
      );
      await openTradeUrl(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handlePasteToSlot = async (slot: "current" | "candidate") => {
    try {
      const res = await readClipboardWeapon();
      if (slot === "current") {
        setCurrentSlot(res.stats);
        showToast(`В слот A: ${res.stats.name}`, "success");
      } else {
        setCandidateSlot(res.stats);
        showToast(`В слот B: ${res.stats.name}`, "success");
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
        showToast(`В слот A: ${res.stats.name}`, "success");
      } else {
        setCandidateSlot(res.stats);
        showToast(`В слот B: ${res.stats.name}`, "success");
      }
      pushHistory(res.stats, res.dps);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const hasSimDelta = simResult !== null && Math.abs(simResult.deltaTotalDps) > 0.05;

  if (compactMode) {
    return (
      <div className="app-shell">
        <MiniHudView
          focus={hudFocus}
          onFocusChange={setHudFocus}
          watchEnabled={watchEnabled}
          onToggleWatch={handleToggleWatch}
          onExpand={handleToggleCompactMode}
          hotkey={hotkey}
          activeStats={activeStats}
          activeDps={activeDps}
          simResult={simResult}
          combinedDps={combinedDps}
          casterMode={casterMode}
          spellResult={spellResult}
          armyResult={skeletonResult}
          includeGearInDps={includeGearInDps}
          gearCandidate={gearCandidate}
          gearCandidateSlot={gearCandidateSlot}
          gearEval={latestGearEval}
          onEquipCandidate={() => {
            if (!gearCandidate) return;
            const target = gearCandidateSlot ?? gearCandidate.slot;
            const next: CharacterProfile = {
              ...profileRef.current,
              slots: {
                ...profileRef.current.slots,
                [target]: { ...gearCandidate, slot: target },
              },
            };
            void persistProfile(next);
            showToast(`Надето: ${gearCandidate.name}`, "success");
            setGearCandidate(null);
          }}
          onOpenWeaponTrade={handleOpenWeaponTrade}
          onOpenGearTrade={() => {
            if (gearCandidate) void handleOpenGearTrade(gearCandidate);
          }}
        />
        {whatsNew && (
        <WhatsNewModal
          currentVersion={whatsNew.currentVersion}
          previousVersion={whatsNew.previousVersion}
          entries={whatsNew.entries}
          onOpenRelease={() => {
            void openReleaseUrl(
              `https://github.com/Vlad-Vershinin/poe2_helper/releases/tag/v${whatsNew.currentVersion}`
            ).catch((err) => {
              showToast(err instanceof Error ? err.message : String(err), "error");
            });
          }}
          onClose={handleCloseWhatsNew}
        />
      )}

      {toast && (
          <div className={`toast ${toast.kind}`} role="status" aria-live="polite">
            {toast.message}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TopBar
        tab={tab}
        onTabChange={setTab}
        watchEnabled={watchEnabled}
        onToggleWatch={handleToggleWatch}
        alwaysOnTop={alwaysOnTopState}
        onToggleAlwaysOnTop={handleToggleAlwaysOnTop}
        overlayMode={overlayMode}
        onToggleOverlayMode={handleToggleOverlayMode}
        onHideWindow={handleHideWindow}
        onEnterCompactMode={handleToggleCompactMode}
        hotkey={hotkey}
        onReadClipboard={handleReadClipboard}
        isTauri={isTauri}
        appVersion={appVersion}
        updateInfo={updateInfo}
        checkingUpdate={checkingUpdate}
        onCheckUpdate={() => void handleCheckUpdate(false)}
        onOpenUpdateBanner={() => {
          setUpdateError(null);
          setUpdateBannerOpen(true);
        }}
        presets={roster.presets}
        activePresetId={activePreset.id}
        onSelectPreset={handleSelectPreset}
      />

      <main className="app-main">
        {updateInfo?.updateAvailable && updateBannerOpen && (
          <UpdateBanner
            update={updateInfo}
            installing={installingUpdate}
            progress={updateProgress}
            error={updateError}
            onInstall={() => void handleInstallUpdate()}
            onOpenRelease={() => void handleOpenRelease()}
            onDismiss={handleDismissUpdate}
          />
        )}
        {overlayMode && !overlayTipDismissed && (
          <div className="preview-note" style={{ justifyContent: "space-between" }}>
            <span>
              <strong>Режим оверлея:</strong> тяни за шапку, <kbd>Alt+D</kbd> показать/скрыть,{" "}
              <kbd>Esc</kbd> скрыть. Чтобы игра не сворачивалась, поставь в PoE2{" "}
              <strong>«Оконный на весь экран»</strong>.
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setOverlayTipDismissed(true)}
            >
              Понял
            </button>
          </div>
        )}
        {!isTauri && (
          <div className="preview-note">
            <Info size={13} style={{ color: "var(--accent-sim)", flexShrink: 0 }} />
            <span>
              Предпросмотр в браузере. В десктопном окне Tauri (<code>pnpm tauri dev</code>) работают
              Rust-движок, авто-перехват Ctrl+C и режим поверх окон.
            </span>
          </div>
        )}

        {tab === "calculator" ? (
          activeStats ? (
            <>
              <div className="diptych">
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <PoeTooltipCard
                    stats={activeStats}
                    simulatedStats={simResult?.simulatedStats ?? null}
                    simulatedSockets={simInput.sockets}
                    isSimulated={hasSimDelta}
                    rawText={rawText}
                    parseError={parseError}
                    manualOpen={manualOpen}
                    onToggleManual={() => setManualOpen((v) => !v)}
                    onRawTextChange={setRawText}
                    onParseSubmit={handleParseText}
                    onSocketClick={handleSocketClick}
                    onAssignCurrent={() => {
                      setCurrentSlot(activeStats);
                      showToast(`В слот A: ${activeStats.name}`, "success");
                    }}
                    onAssignCandidate={() => {
                      setCandidateSlot(activeStats);
                      showToast(`В слот B: ${activeStats.name}`, "success");
                    }}
                    onOpenTrade={handleOpenWeaponTrade}
                    onClear={handleClear}
                  />
                  {manualOpen && (
                    <ManualStatsEditor stats={activeStats} onChange={setActiveStats} />
                  )}
                </div>

                {activeStats.kind && activeStats.kind !== "martial" ? (
                  <CasterMinionForgePanel
                    weapon={activeStats}
                    mode={casterMode}
                    onModeChange={setCasterMode}
                    spellCatalog={spellCatalog}
                    spellInput={spellInput}
                    spellResult={spellResult}
                    onSpellInputChange={setSpellInput}
                    catalog={skeletonCatalog}
                    input={skeletonInput}
                    result={skeletonResult}
                    gearSpirit={charTotals.spirit}
                    onChange={setSkeletonInput}
                  />
                ) : (
                  <DpsForgePanel
                    stats={activeStats}
                    dps={activeDps}
                    combinedDps={combinedDps}
                    includeGearInDps={includeGearInDps}
                    onToggleIncludeGear={() => setIncludeGearInDps((v) => !v)}
                    runes={runes}
                    simInput={simInput}
                    result={simResult}
                    focusedSocketIndex={focusedSocketIndex}
                    socketRefs={socketRefs}
                    onSimChange={setSimInput}
                    onSimReset={() => {
                      setSimInput(buildDefaultSimInput(activeStats, runes));
                      setFocusedSocketIndex(null);
                    }}
                  />
                )}
              </div>

              <HistoryStrip
                entries={history}
                onLoad={(entry) => {
                  loadWeapon(entry.stats, entry.dps, entry.stats.rawText ?? "", false);
                  showToast(`Загружено: ${entry.stats.name}`, "info");
                }}
                onAssignCurrent={(entry) => {
                  setCurrentSlot(entry.stats);
                  showToast(`В слот A: ${entry.stats.name}`, "success");
                }}
                onAssignCandidate={(entry) => {
                  setCandidateSlot(entry.stats);
                  showToast(`В слот B: ${entry.stats.name}`, "success");
                }}
              />
            </>
          ) : (
            <EmptyWorkbench
              parseError={parseError}
              onReadClipboard={handleReadClipboard}
              onParseText={handleParseText}
              onStartManual={handleStartManual}
            />
          )
        ) : tab === "character" ? (
          <CharacterView
            presets={roster.presets}
            activePresetId={activePreset.id}
            onSelectPreset={handleSelectPreset}
            onCreatePreset={handleCreatePreset}
            onDuplicatePreset={handleDuplicatePreset}
            onRenamePreset={handleRenamePreset}
            onDeletePreset={handleDeletePreset}
            profile={profile}
            totals={charTotals}
            armorRunes={armorRunes}
            activeWeapon={activeStats}
            equipCaptureMode={equipCaptureMode}
            onToggleEquipCapture={() => setEquipCaptureMode((v) => !v)}
            candidate={gearCandidate}
            candidateSlot={gearCandidateSlot}
            onCandidateSlotChange={setGearCandidateSlot}
            onConfigChange={(config: CharacterConfig) => {
              void persistProfile({ ...profileRef.current, config });
            }}
            onEquipCandidate={(simulatedRunes) => {
              if (!gearCandidate) return;
              const target = gearCandidateSlot ?? gearCandidate.slot;
              const equippedItem = { ...gearCandidate, slot: target };
              if (simulatedRunes.length > 0) {
                let incDef = 0;
                let used = 0;
                for (const r of simulatedRunes) {
                  if (r.id === "empty") continue;
                  used++;
                  equippedItem.fireRes += r.fireRes;
                  equippedItem.coldRes += r.coldRes;
                  equippedItem.lightningRes += r.lightningRes;
                  equippedItem.chaosRes += r.chaosRes;
                  equippedItem.life += r.flatLife;
                  equippedItem.mana += r.flatMana;
                  equippedItem.strength += r.strength ?? 0;
                  equippedItem.dexterity += r.dexterity ?? 0;
                  equippedItem.intelligence += r.intelligence ?? 0;
                  incDef += r.incDefensePct;
                }
                if (incDef > 0) {
                  const m = 1 + incDef / 100;
                  equippedItem.armour *= m;
                  equippedItem.evasion *= m;
                  equippedItem.energyShield *= m;
                }
                equippedItem.emptySockets = Math.max(0, equippedItem.emptySockets - used);
              }
              const next: CharacterProfile = {
                ...profileRef.current,
                slots: {
                  ...profileRef.current.slots,
                  [target]: equippedItem,
                },
              };
              void persistProfile(next);
              showToast(`Надето в «${slotLabelRu(target)}»: ${gearCandidate.name}`, "success");
              setGearCandidate(null);
            }}
            onClearCandidate={() => setGearCandidate(null)}
            onPasteToSlot={async (slot) => {
              try {
                const item = await readClipboardGear();
                const next: CharacterProfile = {
                  ...profileRef.current,
                  slots: { ...profileRef.current.slots, [slot]: { ...item, slot } },
                };
                void persistProfile(next);
                showToast(`Надето в «${slotLabelRu(slot)}»: ${item.name}`, "success");
              } catch (err) {
                showToast(err instanceof Error ? err.message : String(err), "error");
              }
            }}
            onClearSlot={(slot) => {
              const nextSlots = { ...profileRef.current.slots };
              delete nextSlots[slot];
              void persistProfile({ ...profileRef.current, slots: nextSlots });
              showToast(`Снято: ${slotLabelRu(slot)}`, "info");
            }}
            onInspectClipboard={async () => {
              try {
                const item = await readClipboardGear();
                setGearCandidate(item);
                setGearCandidateSlot(item.slot);
                setHudFocus("gear");
                showToast(`Оценка экипировки: ${item.name}`, "info");
              } catch (err) {
                showToast(err instanceof Error ? err.message : String(err), "error");
              }
            }}
            onParseCandidateText={async (text) => {
              try {
                const item = await parseGear(text);
                setGearCandidate(item);
                setGearCandidateSlot(item.slot);
                setHudFocus("gear");
                showToast(`Оценка экипировки: ${item.name}`, "info");
              } catch (err) {
                showToast(err instanceof Error ? err.message : String(err), "error");
              }
            }}
            onOpenGearTrade={handleOpenGearTrade}
            onEvaluationChange={setLatestGearEval}
          />
        ) : (
          <CompareView
            current={currentSlot}
            candidate={candidateSlot}
            activeWeapon={activeStats}
            runes={runes}
            casterMode={casterMode}
            onCasterModeChange={setCasterMode}
            spellInput={spellInput}
            skeletonInput={{ ...skeletonInput, gearSpirit: charTotals.spirit }}
            onSwap={() => {
              const prevA = currentSlot;
              setCurrentSlot(candidateSlot);
              setCandidateSlot(prevA);
            }}
            onPasteToSlot={handlePasteToSlot}
            onPasteTextToSlot={handlePasteTextToSlot}
            onTakeActiveToSlot={(slot) => {
              if (!activeStats) return;
              if (slot === "current") {
                setCurrentSlot(activeStats);
                showToast(`В слот A: ${activeStats.name}`, "success");
              } else {
                setCandidateSlot(activeStats);
                showToast(`В слот B: ${activeStats.name}`, "success");
              }
            }}
          />
        )}
      </main>

      {whatsNew && (
        <WhatsNewModal
          currentVersion={whatsNew.currentVersion}
          previousVersion={whatsNew.previousVersion}
          entries={whatsNew.entries}
          onOpenRelease={() => {
            void openReleaseUrl(
              `https://github.com/Vlad-Vershinin/poe2_helper/releases/tag/v${whatsNew.currentVersion}`
            ).catch((err) => {
              showToast(err instanceof Error ? err.message : String(err), "error");
            });
          }}
          onClose={handleCloseWhatsNew}
        />
      )}

      {toast && (
        <div className={`toast ${toast.kind}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default App;
