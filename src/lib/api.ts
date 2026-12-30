import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isNewerSemver } from "./changelog";
import type {
  AffixCounts,
  AppSettings,
  ArmorRuneSpec,
  CasterMode,
  CasterWeaponComparison,
  CasterWeaponStats,
  CharacterPreset,
  CharacterProfile,
  CharacterRoster,
  CharacterTotals,
  CombinedDpsResult,
  DamageRange,
  DpsBreakdown,
  GapAlert,
  GearItem,
  GearSlot,
  GearSwapEvaluation,
  GearVerdict,
  ParsedWeaponResponse,
  SkeletonArmyDpsResult,
  SkeletonArmyInput,
  SkeletonCatalogEntry,
  SkeletonDpsRow,
  SkeletonType,
  SocketableSpec,
  SpellCatalogEntry,
  SpellDpsInput,
  SpellDpsResult,
  SpellElement,
  SpellWeaponComparison,
  UpdateInfo,
  UpdateProgress,
  UpgradeSimulationInput,
  UpgradeSimulationResult,
  WeaponComparison,
  WeaponDpsImpact,
  WeaponKind,
  WeaponStats,
} from "../types/poe2";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function parseWeapon(rawText: string): Promise<ParsedWeaponResponse> {
  if (isTauriRuntime()) {
    return invoke<ParsedWeaponResponse>("parse_weapon", { rawText });
  }
  const stats = previewParseWeapon(rawText);
  return { stats, dps: previewCalculateDps(stats) };
}

export async function calculateDps(stats: WeaponStats): Promise<DpsBreakdown> {
  if (isTauriRuntime()) {
    return invoke<DpsBreakdown>("calculate_dps_cmd", { stats });
  }
  return previewCalculateDps(stats);
}

export async function simulateUpgrade(
  stats: WeaponStats,
  sim: UpgradeSimulationInput
): Promise<UpgradeSimulationResult> {
  if (isTauriRuntime()) {
    return invoke<UpgradeSimulationResult>("simulate_upgrade_cmd", { stats, sim });
  }
  return previewSimulateUpgrade(stats, sim);
}

export async function compareWeapons(
  current: WeaponStats,
  candidate: WeaponStats
): Promise<WeaponComparison> {
  if (isTauriRuntime()) {
    return invoke<WeaponComparison>("compare_weapons_cmd", { current, candidate });
  }
  return previewCompareWeapons(current, candidate);
}

export async function getRuneCatalog(): Promise<SocketableSpec[]> {
  if (isTauriRuntime()) {
    return invoke<SocketableSpec[]>("get_rune_catalog_cmd");
  }
  return PREVIEW_RUNES;
}

export async function getArmorRuneCatalog(): Promise<ArmorRuneSpec[]> {
  if (isTauriRuntime()) {
    return invoke<ArmorRuneSpec[]>("get_armor_rune_catalog_cmd");
  }
  return PREVIEW_ARMOR_RUNES;
}

export async function calculateDpsWithGear(
  weapon: WeaponStats,
  profile: CharacterProfile
): Promise<CombinedDpsResult> {
  if (isTauriRuntime()) {
    return invoke<CombinedDpsResult>("calculate_dps_with_gear_cmd", { weapon, profile });
  }
  return previewCalculateDpsWithGear(weapon, profile);
}

export async function readClipboardWeapon(): Promise<ParsedWeaponResponse> {
  if (isTauriRuntime()) {
    return invoke<ParsedWeaponResponse>("read_clipboard_weapon_cmd");
  }
  const text = await navigator.clipboard.readText();
  return parseWeapon(text);
}

export async function setAlwaysOnTop(enabled: boolean): Promise<boolean> {
  if (isTauriRuntime()) {
    return invoke<boolean>("set_always_on_top_cmd", { enabled });
  }
  return enabled;
}

export async function setCompactMode(enabled: boolean): Promise<boolean> {
  if (isTauriRuntime()) {
    return invoke<boolean>("set_compact_mode_cmd", { enabled });
  }
  return enabled;
}

export async function setOverlayMode(enabled: boolean): Promise<boolean> {
  if (isTauriRuntime()) {
    return invoke<boolean>("set_overlay_mode_cmd", { enabled });
  }
  return enabled;
}

export async function hideWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("hide_window_cmd");
  }
}

export async function getSkeletonCatalog(): Promise<SkeletonCatalogEntry[]> {
  if (isTauriRuntime()) {
    return invoke<SkeletonCatalogEntry[]>("get_skeleton_catalog_cmd");
  }
  return PREVIEW_SKELETONS.map(({ kind, label, role, element, isSpell, baseSpirit }) => ({
    kind,
    label,
    role,
    element,
    isSpell,
    baseSpirit,
  }));
}

export async function calculateSkeletonArmyDps(
  weapon: WeaponStats,
  input: SkeletonArmyInput
): Promise<SkeletonArmyDpsResult> {
  if (isTauriRuntime()) {
    return invoke<SkeletonArmyDpsResult>("calculate_skeleton_army_dps_cmd", { weapon, input });
  }
  return previewCalcSkeletonArmy(weapon, input);
}

export async function compareCasterWeapons(
  current: WeaponStats,
  candidate: WeaponStats,
  input: SkeletonArmyInput
): Promise<CasterWeaponComparison> {
  if (isTauriRuntime()) {
    return invoke<CasterWeaponComparison>("compare_caster_weapons_cmd", {
      current,
      candidate,
      input,
    });
  }
  const currentArmy = previewCalcSkeletonArmy(current, input);
  const candidateArmy = previewCalcSkeletonArmy(candidate, input);
  const deltaArmyDps = candidateArmy.totalDps - currentArmy.totalDps;
  const deltaArmyPct = pctDelta(currentArmy.totalDps, candidateArmy.totalDps);
  const cA = current.caster ?? emptyCasterStats();
  const cB = candidate.caster ?? emptyCasterStats();
  const verdict =
    Math.abs(deltaArmyDps) > 0.5
      ? deltaArmyPct > 0.5
        ? "upgrade"
        : deltaArmyPct < -0.5
        ? "downgrade"
        : "sidegrade"
      : "sidegrade";
  return {
    currentArmy,
    candidateArmy,
    deltaArmyDps,
    deltaArmyPct,
    deltaSpirit: cB.spirit - cA.spirit,
    deltaMinionLevels: cB.minionSkillLevels - cA.minionSkillLevels,
    deltaSpellLevels: cB.spellSkillLevels - cA.spellSkillLevels,
    deltaSpellDamagePct: cB.incSpellDamagePct - cA.incSpellDamagePct,
    deltaCastSpeedPct: cB.incCastSpeedPct - cA.incCastSpeedPct,
    verdict,
  };
}

export function detectPreferredCasterMode(weapon: WeaponStats): CasterMode {
  if (weapon.kind === "sceptre") return "minions";
  const c = weapon.caster;
  if (
    c &&
    (c.minionSkillLevels > 0 ||
      c.minionIncDamagePct > 0 ||
      c.allyIncDamagePct > 0 ||
      c.grantsSkeletalWarrior ||
      c.spirit > 0)
  ) {
    return "minions";
  }
  return "spell";
}

export async function getSpellCatalog(): Promise<SpellCatalogEntry[]> {
  if (isTauriRuntime()) {
    return invoke<SpellCatalogEntry[]>("get_spell_catalog_cmd");
  }
  return PREVIEW_SPELLS;
}

export async function calculateSpellDps(
  weapon: WeaponStats,
  input: SpellDpsInput
): Promise<SpellDpsResult> {
  if (isTauriRuntime()) {
    return invoke<SpellDpsResult>("calculate_spell_dps_cmd", { weapon, input });
  }
  return previewCalcSpellDps(weapon, input);
}

export async function compareSpellWeapons(
  current: WeaponStats,
  candidate: WeaponStats,
  input: SpellDpsInput
): Promise<SpellWeaponComparison> {
  if (isTauriRuntime()) {
    return invoke<SpellWeaponComparison>("compare_spell_weapons_cmd", {
      current,
      candidate,
      input,
    });
  }
  const cur = previewCalcSpellDps(current, input);
  const cand = previewCalcSpellDps(candidate, input);
  const deltaDps = cand.totalDps - cur.totalDps;
  const deltaDpsPct = pctDelta(cur.totalDps, cand.totalDps);
  const verdict =
    deltaDpsPct > 0.5 ? "upgrade" : deltaDpsPct < -0.5 ? "downgrade" : "sidegrade";
  return {
    current: cur,
    candidate: cand,
    deltaDps,
    deltaDpsPct,
    deltaAvgHit: cand.avgHit - cur.avgHit,
    deltaCastsPerSec: cand.castsPerSecond - cur.castsPerSecond,
    deltaCritChance: cand.critChance - cur.critChance,
    deltaAppliedLevels: cand.weaponAppliedLevels - cur.weaponAppliedLevels,
    deltaAppliedIncDmgPct: cand.weaponAppliedIncDmgPct - cur.weaponAppliedIncDmgPct,
    deltaExtraDmgPct: cand.weaponExtraDmgPct - cur.weaponExtraDmgPct,
    deltaMana: (candidate.caster?.flatMana ?? 0) - (current.caster?.flatMana ?? 0),
    verdict,
  };
}

export async function buildWeaponTradeUrl(
  stats: WeaponStats,
  league: string,
  ruSite: boolean
): Promise<string> {
  if (isTauriRuntime()) {
    return invoke<string>("build_weapon_trade_url_cmd", { stats, league, ruSite });
  }
  const host = ruSite ? "https://ru.pathofexile.com" : "https://www.pathofexile.com";
  const dps = previewCalculateDps(stats);
  const q = JSON.stringify({
    query: {
      status: { option: "online" },
      filters: {
        equipment_filters: {
          filters: dps.totalDps >= 20 ? { dps: { min: Math.floor(dps.totalDps * 0.85) } } : {},
        },
      },
    },
    sort: { price: "asc" },
  });
  return `${host}/trade2/search/poe2/${encodeURIComponent(league || "Standard")}?q=${encodeURIComponent(q)}`;
}

export async function buildGearTradeUrl(
  item: GearItem,
  league: string,
  ruSite: boolean
): Promise<string> {
  if (isTauriRuntime()) {
    return invoke<string>("build_gear_trade_url_cmd", { item, league, ruSite });
  }
  const host = ruSite ? "https://ru.pathofexile.com" : "https://www.pathofexile.com";
  const q = JSON.stringify({
    query: { status: { option: "online" }, filters: {} },
    sort: { price: "asc" },
  });
  return `${host}/trade2/search/poe2/${encodeURIComponent(league || "Standard")}?q=${encodeURIComponent(q)}`;
}

export async function openTradeUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("open_trade_url_cmd", { url });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function setClipboardWatch(enabled: boolean): Promise<boolean> {
  if (isTauriRuntime()) {
    return invoke<boolean>("set_clipboard_watch_cmd", { enabled });
  }
  return enabled;
}

export async function getAppSettings(): Promise<AppSettings> {
  if (isTauriRuntime()) {
    return invoke<AppSettings>("get_app_settings_cmd");
  }
  return {
    watchEnabled: false,
    alwaysOnTop: false,
    compactMode: false,
    overlayMode: false,
    hotkey: "Alt+D",
    appVersion: "0.3.1",
  };
}

const PREVIEW_CURRENT_VERSION = "0.3.1";
const GITHUB_LATEST_RELEASE_URL =
  "https://api.github.com/repos/Vlad-Vershinin/poe2_helper/releases/latest";

export async function checkForUpdate(): Promise<UpdateInfo> {
  if (isTauriRuntime()) {
    return invoke<UpdateInfo>("check_for_update_cmd");
  }
  const resp = await fetch(GITHUB_LATEST_RELEASE_URL, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!resp.ok) {
    throw new Error(`GitHub API вернул статус ${resp.status}.`);
  }
  const data = (await resp.json()) as {
    tag_name: string;
    name?: string | null;
    body?: string | null;
    html_url: string;
    published_at?: string | null;
    draft?: boolean;
    assets?: Array<{
      name: string;
      size: number;
      browser_download_url: string;
      digest?: string | null;
    }>;
  };
  const latestVersion = data.tag_name.trim().replace(/^[vV]/, "");
  const updateAvailable =
    !data.draft && isNewerSemver(PREVIEW_CURRENT_VERSION, data.tag_name);
  const setupAsset =
    data.assets?.find((a) => a.name.toLowerCase().endsWith("setup.exe")) ??
    data.assets?.find((a) => a.name.toLowerCase().endsWith(".exe")) ??
    null;
  const sha = setupAsset?.digest?.toLowerCase().startsWith("sha256:")
    ? setupAsset.digest.slice(7).toLowerCase()
    : null;
  return {
    currentVersion: PREVIEW_CURRENT_VERSION,
    latestVersion,
    tagName: data.tag_name,
    releaseName: data.name?.trim() || data.tag_name,
    releaseNotes: data.body || "",
    releaseUrl: data.html_url,
    publishedAt: data.published_at ?? null,
    updateAvailable,
    installMode: "dev",
    assetName: setupAsset?.name ?? null,
    assetSize: setupAsset?.size ?? null,
    assetDownloadUrl: setupAsset?.browser_download_url ?? null,
    assetSha256: sha,
    canAutoInstall: false,
  };
}

export async function installUpdate(info: UpdateInfo): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("install_update_cmd", { info });
    return;
  }
  window.open(info.releaseUrl, "_blank", "noopener,noreferrer");
}

export async function openReleaseUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("open_release_url_cmd", { url });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function onUpdateProgress(
  handler: (progress: UpdateProgress) => void
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<UpdateProgress>("poe2:update-progress", (e) => handler(e.payload));
  }
  return () => {};
}

export async function onClipboardWeapon(
  handler: (payload: ParsedWeaponResponse) => void
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<ParsedWeaponResponse>("poe2:clipboard-weapon", (e) => handler(e.payload));
  }
  return () => {};
}

export async function onClipboardNotice(
  handler: (message: string) => void
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<string>("poe2:clipboard-notice", (e) => handler(e.payload));
  }
  return () => {};
}

export async function onClipboardGear(
  handler: (item: GearItem) => void
): Promise<UnlistenFn> {
  if (isTauriRuntime()) {
    return listen<GearItem>("poe2:clipboard-gear", (e) => handler(e.payload));
  }
  return () => {};
}

export async function parseGear(rawText: string): Promise<GearItem> {
  if (isTauriRuntime()) {
    return invoke<GearItem>("parse_gear_cmd", { rawText });
  }
  return previewParseGear(rawText);
}

export async function readClipboardGear(): Promise<GearItem> {
  if (isTauriRuntime()) {
    return invoke<GearItem>("read_clipboard_gear_cmd");
  }
  const text = await navigator.clipboard.readText();
  return parseGear(text);
}

export function defaultCharacterProfile(name = "Персонаж"): CharacterProfile {
  return {
    config: {
      name,
      resPenalty: -60,
      resCap: 75,
      chaosCap: 75,
      baseFireRes: 0,
      baseColdRes: 0,
      baseLightningRes: 0,
      baseChaosRes: 0,
      baseStr: 0,
      baseDex: 0,
      baseInt: 0,
      tradeLeague: "Standard",
      tradeRuSite: true,
    },
    slots: {},
  };
}

export function defaultCharacterRoster(): CharacterRoster {
  return {
    activeId: "char-1",
    presets: [{ id: "char-1", profile: defaultCharacterProfile("Персонаж 1") }],
  };
}

export function getActivePresetFromRoster(roster: CharacterRoster): CharacterPreset {
  return (
    roster.presets.find((p) => p.id === roster.activeId) ??
    roster.presets[0] ?? { id: "char-1", profile: defaultCharacterProfile("Персонаж 1") }
  );
}

const PREVIEW_PROFILE_KEY = "poe2_dps_forge_profile_v1";
const PREVIEW_ROSTER_KEY = "poe2_helper_roster_v1";

export async function getCharacterRoster(): Promise<CharacterRoster> {
  if (isTauriRuntime()) {
    return invoke<CharacterRoster>("get_character_roster_cmd");
  }
  try {
    const raw = localStorage.getItem(PREVIEW_ROSTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CharacterRoster;
      if (parsed.presets && parsed.presets.length > 0) {
        return parsed;
      }
    }
    const legacy = localStorage.getItem(PREVIEW_PROFILE_KEY);
    if (legacy) {
      const profile = JSON.parse(legacy) as CharacterProfile;
      const migrated: CharacterRoster = {
        activeId: "char-1",
        presets: [{ id: "char-1", profile }],
      };
      localStorage.setItem(PREVIEW_ROSTER_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // ignore storage errors
  }
  return defaultCharacterRoster();
}

export async function saveCharacterRoster(roster: CharacterRoster): Promise<CharacterTotals> {
  if (isTauriRuntime()) {
    return invoke<CharacterTotals>("save_character_roster_cmd", { roster });
  }
  try {
    localStorage.setItem(PREVIEW_ROSTER_KEY, JSON.stringify(roster));
  } catch {
    // ignore storage errors
  }
  return previewCalculateTotals(getActivePresetFromRoster(roster).profile);
}

export async function getCharacterProfile(): Promise<CharacterProfile> {
  if (isTauriRuntime()) {
    return invoke<CharacterProfile>("get_character_profile_cmd");
  }
  try {
    const raw = localStorage.getItem(PREVIEW_PROFILE_KEY);
    if (raw) return JSON.parse(raw) as CharacterProfile;
  } catch {
    // ignore storage errors
  }
  return defaultCharacterProfile();
}

export async function saveCharacterProfile(profile: CharacterProfile): Promise<CharacterTotals> {
  if (isTauriRuntime()) {
    return invoke<CharacterTotals>("save_character_profile_cmd", { profile });
  }
  try {
    localStorage.setItem(PREVIEW_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
  return previewCalculateTotals(profile);
}

export async function calculateCharacterTotals(profile: CharacterProfile): Promise<CharacterTotals> {
  if (isTauriRuntime()) {
    return invoke<CharacterTotals>("calculate_character_totals_cmd", { profile });
  }
  return previewCalculateTotals(profile);
}

export async function evaluateGearSwap(
  profile: CharacterProfile,
  targetSlot: GearSlot,
  candidate: GearItem,
  simulatedRunes: ArmorRuneSpec[] = [],
  activeWeapon: WeaponStats | null = null
): Promise<GearSwapEvaluation> {
  if (isTauriRuntime()) {
    return invoke<GearSwapEvaluation>("evaluate_gear_swap_cmd", {
      profile,
      targetSlot,
      candidate,
      simulatedRunes,
      activeWeapon,
    });
  }
  return previewEvaluateGearSwap(profile, targetSlot, candidate, simulatedRunes, activeWeapon);
}

export function emptyCasterStats(): CasterWeaponStats {
  const z: DamageRange = { min: 0, max: 0 };
  return {
    spirit: 0,
    grantedSkills: [],
    grantsSkeletalWarrior: false,
    incSpellDamagePct: 0,
    incEleDamagePct: 0,
    incFireDamagePct: 0,
    incColdDamagePct: 0,
    incLightningDamagePct: 0,
    incChaosDamagePct: 0,
    incPhysSpellDamagePct: 0,
    incCastSpeedPct: 0,
    incSpellCritChancePct: 0,
    spellCritDamageBonusPct: 0,
    spellSkillLevels: 0,
    coldSkillLevels: 0,
    fireSkillLevels: 0,
    lightningSkillLevels: 0,
    chaosSkillLevels: 0,
    physSkillLevels: 0,
    extraDamagePct: 0,
    extraFirePct: 0,
    extraColdPct: 0,
    extraLightningPct: 0,
    extraChaosPct: 0,
    flatMana: 0,
    minionSkillLevels: 0,
    minionIncDamagePct: 0,
    minionIncLifePct: 0,
    allyIncDamagePct: 0,
    allyIncAttackSpeedPct: 0,
    allyIncCastSpeedPct: 0,
    allyIncCritChancePct: 0,
    allyCritDamageBonusPct: 0,
    allyAddedPhys: { ...z },
    allyAddedFire: { ...z },
    allyAddedCold: { ...z },
    allyAddedLightning: { ...z },
    allyAddedChaos: { ...z },
    allyExtraFirePct: 0,
    allyExtraColdPct: 0,
    allyExtraLightningPct: 0,
    allyExtraChaosPct: 0,
  };
}

export function emptyWeaponStats(): WeaponStats {
  const z: DamageRange = { min: 0, max: 0 };
  return {
    name: "Новое оружие",
    baseType: "Ручной ввод",
    itemClass: "",
    kind: "martial",
    caster: emptyCasterStats(),
    rarity: "normal",
    itemLevel: null,
    quality: 0,
    corrupted: false,
    sockets: 2,
    physical: { ...z },
    fire: { ...z },
    cold: { ...z },
    lightning: { ...z },
    elementalUntyped: { ...z },
    chaos: { ...z },
    attacksPerSecond: 1.4,
    critChance: 5.0,
    localIncPhysPct: 0,
    localIncPhysFromRunesPct: 0,
    localIncApsPct: 0,
    detectedRunes: [],
    mods: [],
    warnings: [],
    rawText: null,
  };
}

// ---------- Fallback только для предпросмотра в браузере (в Tauri работает 100% Rust) ----------

const Z: DamageRange = { min: 0, max: 0 };
const avg = (r: DamageRange) => (r.min + r.max) * 0.5;
const addR = (a: DamageRange, b: DamageRange): DamageRange => ({ min: a.min + b.min, max: a.max + b.max });
const subR = (a: DamageRange, b: DamageRange): DamageRange => ({
  min: Math.max(0, a.min - b.min),
  max: Math.max(0, a.max - b.max),
});
const scaleR = (a: DamageRange, k: number): DamageRange => ({
  min: Math.max(0, a.min * k),
  max: Math.max(0, a.max * k),
});
const pctDelta = (base: number, next: number) =>
  Math.abs(base) <= 1e-9 ? (Math.abs(next) <= 1e-9 ? 0 : 100) : ((next - base) / base) * 100;

function previewCalculateDps(stats: WeaponStats): DpsBreakdown {
  const aps = Math.max(0, stats.attacksPerSecond);
  const avgHitPhys = avg(stats.physical);
  const avgHitEle = avg(stats.fire) + avg(stats.cold) + avg(stats.lightning) + avg(stats.elementalUntyped);
  const avgHitChaos = avg(stats.chaos);
  const avgHitTotal = avgHitPhys + avgHitEle + avgHitChaos;
  const totalDps = avgHitTotal * aps;
  const critChance = Math.max(0, stats.critChance);
  return {
    physDps: avgHitPhys * aps,
    fireDps: avg(stats.fire) * aps,
    coldDps: avg(stats.cold) * aps,
    lightningDps: avg(stats.lightning) * aps,
    elementalUntypedDps: avg(stats.elementalUntyped) * aps,
    eleDps: avgHitEle * aps,
    chaosDps: avgHitChaos * aps,
    totalDps,
    avgHitPhys,
    avgHitEle,
    avgHitChaos,
    avgHitTotal,
    attacksPerSecond: aps,
    critChance,
    effectiveCritDps100: totalDps * (1 + critChance / 100),
  };
}

function previewSimulateUpgrade(stats: WeaponStats, sim: UpgradeSimulationInput): UpgradeSimulationResult {
  const original = previewCalculateDps(stats);
  let simIncPhys = 0;
  let simIncAps = 0;
  let sPhys = { ...Z };
  let sFire = { ...Z };
  let sCold = { ...Z };
  let sLight = { ...Z };
  let sChaos = { ...Z };
  for (const s of sim.sockets) {
    simIncPhys += s.incPhysPct;
    simIncAps += s.incApsPct;
    sPhys = addR(sPhys, s.flatPhys);
    sFire = addR(sFire, s.flatFire);
    sCold = addR(sCold, s.flatCold);
    sLight = addR(sLight, s.flatLightning);
    sChaos = addR(sChaos, s.flatChaos);
  }
  const q0 = 1 + stats.quality / 100;
  const p0 = 1 + stats.localIncPhysPct / 100;
  const basePlusFlat = scaleR(stats.physical, 1 / Math.max(q0 * p0, 1e-9));
  const baseIncPhys = sim.replaceExistingRunes
    ? Math.max(0, stats.localIncPhysPct - stats.localIncPhysFromRunesPct)
    : stats.localIncPhysPct;
  const newIncPhys = Math.max(0, baseIncPhys + simIncPhys + sim.extraIncPhysPct);
  const newQ = 1 + sim.targetQuality / 100;

  let rFire = { ...Z };
  let rCold = { ...Z };
  let rLight = { ...Z };
  let rChaos = { ...Z };
  if (sim.replaceExistingRunes) {
    for (const r of stats.detectedRunes) {
      rFire = addR(rFire, r.fire);
      rCold = addR(rCold, r.cold);
      rLight = addR(rLight, r.lightning);
      rChaos = addR(rChaos, r.chaos);
    }
  }
  const simStats: WeaponStats = {
    ...stats,
    quality: sim.targetQuality,
    physical: scaleR(addR(basePlusFlat, sPhys), (1 + newIncPhys / 100) * newQ),
    fire: addR(subR(stats.fire, rFire), sFire),
    cold: addR(subR(stats.cold, rCold), sCold),
    lightning: addR(subR(stats.lightning, rLight), sLight),
    chaos: addR(subR(stats.chaos, rChaos), sChaos),
    localIncPhysPct: newIncPhys,
    localIncPhysFromRunesPct: simIncPhys,
  };
  const addedAps = simIncAps + sim.extraIncApsPct;
  if (Math.abs(addedAps) > 1e-9) {
    const baseAps = stats.attacksPerSecond / Math.max(1 + stats.localIncApsPct / 100, 1e-9);
    const totalAps = Math.max(0, stats.localIncApsPct + addedAps);
    simStats.attacksPerSecond = baseAps * (1 + totalAps / 100);
    simStats.localIncApsPct = totalAps;
  }
  const simulated = previewCalculateDps(simStats);
  const notes: string[] = [];
  if (sim.targetQuality !== stats.quality) {
    notes.push(`Качество изменено: ${stats.quality}% → ${sim.targetQuality}% (множитель ${q0.toFixed(2)}× → ${newQ.toFixed(2)}×).`);
  }
  if (simIncPhys > 0 || Math.abs(sim.extraIncPhysPct) > 1e-9) {
    const effRel = pctDelta(100 + baseIncPhys, 100 + newIncPhys);
    notes.push(
      `Железные руны / +% физ. аддитивны к базовым ${baseIncPhys.toFixed(0)}%: итого ${newIncPhys.toFixed(0)}% (прибавка к физ. урону ${effRel >= 0 ? "+" : ""}${effRel.toFixed(1)}%).`
    );
  }
  return {
    original,
    simulated,
    simulatedStats: simStats,
    deltaTotalDps: simulated.totalDps - original.totalDps,
    deltaTotalPct: pctDelta(original.totalDps, simulated.totalDps),
    deltaPhysDps: simulated.physDps - original.physDps,
    deltaEleDps: simulated.eleDps - original.eleDps,
    deltaChaosDps: simulated.chaosDps - original.chaosDps,
    notes,
  };
}

function previewCompareWeapons(currentStats: WeaponStats, candidateStats: WeaponStats): WeaponComparison {
  const current = previewCalculateDps(currentStats);
  const candidate = previewCalculateDps(candidateStats);
  const deltaTotalPct = pctDelta(current.totalDps, candidate.totalDps);
  return {
    current,
    candidate,
    deltaTotalDps: candidate.totalDps - current.totalDps,
    deltaTotalPct,
    deltaPhysDps: candidate.physDps - current.physDps,
    deltaPhysPct: pctDelta(current.physDps, candidate.physDps),
    deltaEleDps: candidate.eleDps - current.eleDps,
    deltaElePct: pctDelta(current.eleDps, candidate.eleDps),
    deltaChaosDps: candidate.chaosDps - current.chaosDps,
    deltaChaosPct: pctDelta(current.chaosDps, candidate.chaosDps),
    deltaAps: candidate.attacksPerSecond - current.attacksPerSecond,
    deltaApsPct: pctDelta(current.attacksPerSecond, candidate.attacksPerSecond),
    deltaCritChance: candidate.critChance - current.critChance,
    deltaCritPct: pctDelta(current.critChance, candidate.critChance),
    deltaAvgHit: candidate.avgHitTotal - current.avgHitTotal,
    deltaAvgHitPct: pctDelta(current.avgHitTotal, candidate.avgHitTotal),
    deltaEffectiveCritDps: candidate.effectiveCritDps100 - current.effectiveCritDps100,
    deltaEffectiveCritPct: pctDelta(current.effectiveCritDps100, candidate.effectiveCritDps100),
    verdict: deltaTotalPct > 0.5 ? "upgrade" : deltaTotalPct < -0.5 ? "downgrade" : "sidegrade",
  };
}

function previewDetectWeaponKind(itemClass: string): WeaponKind {
  const lower = itemClass.toLowerCase();
  if (lower.includes("wand") || lower.includes("жезл")) return "wand";
  if (lower.includes("sceptre") || lower.includes("скипетр")) return "sceptre";
  if (
    (lower.includes("staff") || lower.includes("staves") || lower.includes("посох")) &&
    !lower.includes("quarterst") &&
    !lower.includes("боевой посох") &&
    !lower.includes("боевые посох")
  ) {
    return "staff";
  }
  return "martial";
}

function previewParseWeapon(raw: string): WeaponStats {
  const parseRange = (re: RegExp): DamageRange => {
    const m = raw.match(re);
    if (!m) return { ...Z };
    return { min: Number(m[1]), max: Number(m[2]) };
  };
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rarityLine = lines.find((l) => /^(Rarity|Редкость):/i.test(l));
  const classLine = lines.find((l) => /^(Item Class|Класс предмета):/i.test(l));
  const itemClass = classLine?.split(":")[1]?.trim() ?? "";
  const kind = previewDetectWeaponKind(itemClass);
  const isCaster = kind !== "martial";
  const rarityIdx = lines.findIndex((l) => /^(Rarity|Редкость):/i.test(l));
  const name = rarityIdx >= 0 && lines[rarityIdx + 1] && lines[rarityIdx + 1] !== "--------" ? lines[rarityIdx + 1] : "Предмет";
  const baseType = rarityIdx >= 0 && lines[rarityIdx + 2] && lines[rarityIdx + 2] !== "--------" ? lines[rarityIdx + 2] : name;
  const rVal = rarityLine?.split(":")[1]?.trim().toLowerCase() ?? "";
  const rarity = rVal.includes("unique") || rVal.includes("уник") ? "unique" : rVal.includes("rare") || rVal.includes("редк") ? "rare" : rVal.includes("magic") || rVal.includes("волш") ? "magic" : "normal";
  const qMatch = raw.match(/(?:Quality|Качество):\s*\+?(\d+)%/i);
  const ilvlMatch = raw.match(/(?:Item Level|Уровень предмета):\s*(\d+)/i);
  const apsMatch = raw.match(/(?:Attacks per Second|Атак в секунду):\s*([\d.,]+)/i);
  const critMatch = raw.match(/(?:Critical Hit Chance|Critical Strike Chance|Шанс критического удара|Шанс крит\.\s*попадания):\s*([\d.,]+)%/i);
  const sockMatch = raw.match(/(?:Sockets|Гн[ёе]зда):\s*([^\r\n]+)/i);
  const spiritMatch = raw.match(/(?:Spirit|Дух):\s*\+?(\d+(?:[.,]\d+)?)/i);
  const caster = emptyCasterStats();
  if (spiritMatch) caster.spirit = Number(spiritMatch[1].replace(",", "."));
  for (const l of lines) {
    const gm = l.match(/^(?:Grants Skill|Дарует умение):\s*(.+)$/i);
    if (gm) {
      caster.grantedSkills.push(gm[1].trim());
      if (/skeletal warrior|скелет-воин/i.test(gm[1])) caster.grantsSkeletalWarrior = true;
    }
  }
  const incPhysMatches = [...raw.matchAll(/(\d+)(?:\([\d-]+\))?%\s*(?:increased Physical Damage|увеличение физического урона|повышение физического урона)/gi)];
  const localIncPhysPct = incPhysMatches.reduce((acc, m) => acc + Number(m[1]), 0);
  const incApsMatches = [...raw.matchAll(/(\d+)%\s*(?:increased Attack Speed|повышение скорости атаки)/gi)];
  const localIncApsPct = incApsMatches.reduce((acc, m) => acc + Number(m[1]), 0);
  const phys = parseRange(/(?:Physical Damage|Физический урон):\s*(\d+)[-–—](\d+)/i);
  let fire = parseRange(/(?:Fire Damage|Урон от огня):\s*(\d+)[-–—](\d+)/i);
  let cold = parseRange(/(?:Cold Damage|Урон от холода):\s*(\d+)[-–—](\d+)/i);
  let lightning = parseRange(/(?:Lightning Damage|Урон от молнии):\s*(\d+)[-–—](\d+)/i);
  const chaos = parseRange(/(?:Chaos Damage|Урон хаосом):\s*(\d+)[-–—](\d+)/i);
  const eleSum = raw.match(/(?:Elemental Damage|Урон от стихий):\s*([^\r\n]+)/i);
  if (eleSum) {
    for (const part of eleSum[1].split(",")) {
      const m = part.match(/(\d+)[-–—](\d+)/);
      if (!m) continue;
      const r = { min: Number(m[1]), max: Number(m[2]) };
      if (/\(fire\)|\(огонь\)/i.test(part) && fire.max === 0) fire = r;
      else if (/\(cold\)|\(холод\)/i.test(part) && cold.max === 0) cold = r;
      else if (/\(lightning\)|\(молния\)/i.test(part) && lightning.max === 0) lightning = r;
    }
  }
  const aps = apsMatch ? Number(apsMatch[1].replace(",", ".")) : 0;
  if (!isCaster && aps <= 0) {
    throw new Error("Предмет распознан, но у него нет урона и скорости атаки (похоже, это не оружие)");
  }
  const mods = raw
    .split("--------")
    .slice(1)
    .flatMap((s) => s.split(/\r?\n/).map((l) => l.trim()))
    .filter(
      (l) =>
        l &&
        !l.startsWith("{") &&
        !/^(Item Level|Уровень предмета|Sockets|Гн[ёе]зда|Requires|Требуется|Requirements|Требования|Level:|Уровень:|Str:|Dex:|Int:|Сила:|Ловк|Инт:|Corrupted|Осквернено|Quality|Качество|Spirit|Дух|Grants Skill|Дарует умение|Physical Damage|Физический урон|Fire Damage|Урон от огня|Cold Damage|Урон от холода|Lightning Damage|Урон от молнии|Elemental Damage|Урон от стихий|Chaos Damage|Урон хаосом|Attacks per Second|Атак в секунду|Critical|Шанс крит)/i.test(l)
    );
  if (isCaster) {
    for (const rawMod of mods) {
      const clean = stripRollParens(rawMod.replace(/\s*\([^)]*\)\s*$/g, ""));
      const lower = clean.toLowerCase();
      const numM = clean.match(/(\d+(?:[.,]\d+)?)/);
      if (!numM) continue;
      const val = Number(numM[1].replace(",", "."));
      if (lower.includes("level of all minion skills") || lower.includes("к уровню всех умений приспешников")) {
        caster.minionSkillLevels += Math.round(val);
      } else if (lower.includes("level of all") || lower.includes("к уровню всех умений")) {
        const lvl = Math.round(val);
        if (lower.includes("cold") || lower.includes("холод")) caster.coldSkillLevels = (caster.coldSkillLevels ?? 0) + lvl;
        else if (lower.includes("fire") || lower.includes("огн")) caster.fireSkillLevels = (caster.fireSkillLevels ?? 0) + lvl;
        else if (lower.includes("lightning") || lower.includes("молни")) caster.lightningSkillLevels = (caster.lightningSkillLevels ?? 0) + lvl;
        else if (lower.includes("chaos") || lower.includes("хаос")) caster.chaosSkillLevels = (caster.chaosSkillLevels ?? 0) + lvl;
        else if (lower.includes("physical") || lower.includes("физи")) caster.physSkillLevels = (caster.physSkillLevels ?? 0) + lvl;
        else if (lower.includes("spell skills") || lower.includes("умений чар")) caster.spellSkillLevels += lvl;
      } else if (lower.includes("allies in your presence") || lower.includes("союзники в вашем присутствии")) {
        if (lower.includes("additional") || lower.includes("дополнительн")) {
          const nums = [...clean.matchAll(/(\d+(?:[.,]\d+)?)/g)].map((x) => Number(x[1].replace(",", ".")));
          if (nums.length >= 2) {
            const r = { min: nums[0], max: nums[1] };
            if (lower.includes("fire") || lower.includes("огн")) caster.allyAddedFire = addR(caster.allyAddedFire, r);
            else if (lower.includes("cold") || lower.includes("холод")) caster.allyAddedCold = addR(caster.allyAddedCold, r);
            else if (lower.includes("lightning") || lower.includes("молни")) caster.allyAddedLightning = addR(caster.allyAddedLightning, r);
            else if (lower.includes("chaos") || lower.includes("хаос")) caster.allyAddedChaos = addR(caster.allyAddedChaos, r);
            else caster.allyAddedPhys = addR(caster.allyAddedPhys, r);
          }
        } else if (lower.includes("attack and cast speed") || lower.includes("атаки и сотворения чар")) {
          caster.allyIncAttackSpeedPct += val;
          caster.allyIncCastSpeedPct += val;
        } else if (lower.includes("attack speed") || lower.includes("скорости атаки") || lower.includes("скорость атаки")) {
          caster.allyIncAttackSpeedPct += val;
        } else if (lower.includes("cast speed") || lower.includes("скорости сотворения чар") || lower.includes("скорость сотворения чар")) {
          caster.allyIncCastSpeedPct += val;
        } else if (lower.includes("damage") || lower.includes("урон")) {
          caster.allyIncDamagePct += val;
        }
      } else if (lower.includes("minion") || lower.includes("приспешник")) {
        if (lower.includes("damage") || lower.includes("урон")) caster.minionIncDamagePct += val;
        else if (lower.includes("life") || lower.includes("здоров")) caster.minionIncLifePct += val;
      } else if (lower.includes("cast speed") || lower.includes("скорости сотворения чар")) {
        caster.incCastSpeedPct += val;
      } else if (lower.includes("critical damage bonus") || lower.includes("бонус критического урона") || lower.includes("бонуса критического урона")) {
        caster.spellCritDamageBonusPct = (caster.spellCritDamageBonusPct ?? 0) + val;
      } else if ((lower.includes("critical") || lower.includes("шанса крит")) && (lower.includes("spell") || lower.includes("чар"))) {
        caster.incSpellCritChancePct += val;
      } else if ((lower.includes("as extra") || lower.includes("в виде дополнительного урона")) && lower.includes("%")) {
        caster.extraDamagePct += val;
        if (lower.includes("fire") || lower.includes("огн")) caster.extraFirePct = (caster.extraFirePct ?? 0) + val;
        else if (lower.includes("cold") || lower.includes("холод")) caster.extraColdPct = (caster.extraColdPct ?? 0) + val;
        else if (lower.includes("lightning") || lower.includes("молни")) caster.extraLightningPct = (caster.extraLightningPct ?? 0) + val;
        else if (lower.includes("chaos") || lower.includes("хаос")) caster.extraChaosPct = (caster.extraChaosPct ?? 0) + val;
      } else if (lower.includes("spell damage") || lower.includes("урона от чар")) {
        caster.incSpellDamagePct += val;
      } else if (lower.includes("elemental damage") || lower.includes("урона от стихий")) {
        caster.incEleDamagePct += val;
      } else if (lower.includes("cold damage") || lower.includes("урона от холода")) {
        caster.incColdDamagePct += val;
      } else if (lower.includes("fire damage") || lower.includes("урона от огня")) {
        caster.incFireDamagePct += val;
      } else if (lower.includes("lightning damage") || lower.includes("урона от молнии")) {
        caster.incLightningDamagePct += val;
      } else if (lower.includes("chaos damage") || lower.includes("урона хаосом")) {
        caster.incChaosDamagePct += val;
      } else if ((lower.includes("to maximum mana") || lower.includes("к максимуму маны")) && !lower.includes("%")) {
        caster.flatMana += val;
      }
    }
  }
  const rawDetectedRunes: WeaponStats["detectedRunes"] = [];
  for (const l of mods) {
    if (!/\((rune|руна)\)/i.test(l)) continue;
    const clean = stripRollParens(l.replace(/\s*\([^)]*\)\s*$/g, ""));
    const nums = [...clean.matchAll(/(\d+(?:[.,]\d+)?)/g)].map((m) => Number(m[1].replace(",", ".")));
    const lower = clean.toLowerCase();
    if (lower.includes("%") && (lower.includes("physical") || lower.includes("физич"))) {
      rawDetectedRunes.push({ description: clean, incPhysPct: nums[0] ?? 0, flatPhys: { ...Z }, fire: { ...Z }, cold: { ...Z }, lightning: { ...Z }, chaos: { ...Z }, incApsPct: 0 });
    } else if (lower.includes("%") && (lower.includes("attack speed") || lower.includes("skill speed") || lower.includes("скорости атаки") || lower.includes("скорости умений"))) {
      rawDetectedRunes.push({ description: clean, incPhysPct: 0, flatPhys: { ...Z }, fire: { ...Z }, cold: { ...Z }, lightning: { ...Z }, chaos: { ...Z }, incApsPct: nums[0] ?? 0 });
    } else if (nums.length >= 2) {
      const r = { min: nums[0], max: nums[1] };
      rawDetectedRunes.push({
        description: clean,
        incPhysPct: 0,
        flatPhys: lower.includes("physical") || lower.includes("физич") ? r : { ...Z },
        fire: lower.includes("fire") || lower.includes("огн") ? r : { ...Z },
        cold: lower.includes("cold") || lower.includes("холод") ? r : { ...Z },
        lightning: lower.includes("lightning") || lower.includes("молни") ? r : { ...Z },
        chaos: lower.includes("chaos") || lower.includes("хаос") ? r : { ...Z },
        incApsPct: 0,
      });
    } else {
      rawDetectedRunes.push({ description: clean, incPhysPct: 0, flatPhys: { ...Z }, fire: { ...Z }, cold: { ...Z }, lightning: { ...Z }, chaos: { ...Z }, incApsPct: 0 });
    }
  }
  const socketCountParsed = sockMatch ? sockMatch[1].trim().split(/\s+/).filter((t) => t === "S").length : 0;
  const detectedRunes: WeaponStats["detectedRunes"] = [];
  let extraBudget = socketCountParsed > 0 ? Math.max(0, socketCountParsed - rawDetectedRunes.length) : 3;
  const combatCatalog = PREVIEW_RUNES.filter(
    (s) => s.id !== "empty" && (s.incPhysPct > 0 || s.incApsPct > 0 || s.flatPhys.max > 0 || s.flatFire.max > 0 || s.flatCold.max > 0 || s.flatLightning.max > 0 || s.flatChaos.max > 0)
  );
  const eq = (a: number, b: number) => Math.abs(a - b) <= 0.05;
  const rEq = (a: DamageRange, b: DamageRange) => eq(a.min, b.min) && eq(a.max, b.max);
  const matchesK = (d: WeaponStats["detectedRunes"][number], s: SocketableSpec, k: number) =>
    eq(d.incPhysPct, s.incPhysPct * k) &&
    eq(d.incApsPct ?? 0, s.incApsPct * k) &&
    rEq(d.flatPhys ?? Z, scaleR(s.flatPhys, k)) &&
    rEq(d.fire, scaleR(s.flatFire, k)) &&
    rEq(d.cold, scaleR(s.flatCold, k)) &&
    rEq(d.lightning, scaleR(s.flatLightning, k)) &&
    rEq(d.chaos, scaleR(s.flatChaos, k));
  for (const d of rawDetectedRunes) {
    if (combatCatalog.some((s) => matchesK(d, s, 1))) {
      detectedRunes.push(d);
      continue;
    }
    let split = false;
    const maxK = Math.min(4, 1 + extraBudget);
    for (let k = 2; k <= maxK && !split; k++) {
      const m = combatCatalog.find((s) => matchesK(d, s, k));
      if (m) {
        for (let i = 0; i < k; i++) {
          detectedRunes.push({
            description: m.label,
            incPhysPct: m.incPhysPct,
            flatPhys: { ...m.flatPhys },
            fire: { ...m.flatFire },
            cold: { ...m.flatCold },
            lightning: { ...m.flatLightning },
            chaos: { ...m.flatChaos },
            incApsPct: m.incApsPct,
          });
        }
        extraBudget = Math.max(0, extraBudget - (k - 1));
        split = true;
      }
    }
    if (!split) detectedRunes.push(d);
  }

  return {
    name,
    baseType,
    itemClass,
    kind,
    caster,
    rarity,
    itemLevel: ilvlMatch ? Number(ilvlMatch[1]) : null,
    quality: qMatch ? Number(qMatch[1]) : 0,
    corrupted: /^(Corrupted|Осквернено)$/m.test(raw),
    sockets: socketCountParsed,
    physical: phys,
    fire,
    cold,
    lightning,
    elementalUntyped: { ...Z },
    chaos,
    attacksPerSecond: aps,
    critChance: critMatch ? Number(critMatch[1].replace(",", ".")) : 0,
    localIncPhysPct,
    localIncPhysFromRunesPct: detectedRunes.reduce((a, r) => a + r.incPhysPct, 0),
    localIncApsPct,
    detectedRunes,
    affixes: previewCountAffixes(raw, rarity),
    mods,
    warnings: [],
    rawText: raw,
  };
}

const PREVIEW_RUNES: SocketableSpec[] = [
  { id: "empty", label: "Пустое гнездо", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "lesser_iron", label: "Малая железная руна (+14% физ.)", incPhysPct: 14, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "iron", label: "Железная руна (+16% физ.)", incPhysPct: 16, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "greater_iron", label: "Большая железная руна (+18% физ.)", incPhysPct: 18, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "perfect_iron", label: "Идеальная железная руна (+20% физ.)", incPhysPct: 20, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "lesser_tempered", label: "Малая закалённая руна (+3–4 физ.)", incPhysPct: 0, flatPhys: { min: 3, max: 4 }, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "tempered", label: "Закалённая руна (+6–9 физ.)", incPhysPct: 0, flatPhys: { min: 6, max: 9 }, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "greater_tempered", label: "Большая закалённая руна (+9–12 физ.)", incPhysPct: 0, flatPhys: { min: 9, max: 12 }, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "lesser_desert", label: "Малая руна пустыни (+4–6 огонь)", incPhysPct: 0, flatPhys: Z, flatFire: { min: 4, max: 6 }, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "desert", label: "Руна пустыни (+7–11 огонь)", incPhysPct: 0, flatPhys: Z, flatFire: { min: 7, max: 11 }, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "greater_desert", label: "Большая руна пустыни (+13–16 огонь)", incPhysPct: 0, flatPhys: Z, flatFire: { min: 13, max: 16 }, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "perfect_desert", label: "Идеальная руна пустыни (+17–20 огонь)", incPhysPct: 0, flatPhys: Z, flatFire: { min: 17, max: 20 }, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "lesser_glacial", label: "Малая ледниковая руна (+3–5 холод)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: { min: 3, max: 5 }, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "glacial", label: "Ледниковая руна (+6–10 холод)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: { min: 6, max: 10 }, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "greater_glacial", label: "Большая ледниковая руна (+9–15 холод)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: { min: 9, max: 15 }, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "perfect_glacial", label: "Идеальная ледниковая руна (+16–20 холод)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: { min: 16, max: 20 }, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "lesser_storm", label: "Малая руна шторма (+1–10 молния)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: { min: 1, max: 10 }, flatChaos: Z, incApsPct: 0 },
  { id: "storm", label: "Руна шторма (+1–20 молния)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: { min: 1, max: 20 }, flatChaos: Z, incApsPct: 0 },
  { id: "greater_storm", label: "Большая руна шторма (+1–30 молния)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: { min: 1, max: 30 }, flatChaos: Z, incApsPct: 0 },
  { id: "perfect_storm", label: "Идеальная руна шторма (+1–40 молния)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: { min: 1, max: 40 }, flatChaos: Z, incApsPct: 0 },
  { id: "soul_core_quipolatl", label: "Ядро души Киполатля (+5% скор. атаки)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 5 },
  { id: "greater_alacrity", label: "Большая руна проворства (+8% скор. умений)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 8 },
  { id: "soul_core_foulness", label: "Ядро души Ситкуалотля (+19–29 хаос)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: { min: 19, max: 29 }, incApsPct: 0 },
  { id: "body_weapon", label: "Руна тела (похищение ХП)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "mind_weapon", label: "Руна разума (похищение маны)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "rebirth_weapon", label: "Руна возрождения (ХП за убийство)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "inspiration_weapon", label: "Руна вдохновения (мана / стоимость)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "vision_weapon", label: "Руна зрения (меткость)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "stone_weapon", label: "Каменная руна (накопление оглушения)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "robust_weapon", label: "Руна стойкости (+сила)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "adept_weapon", label: "Руна искусности (+ловкость)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "resolve_weapon", label: "Руна решимости (+интеллект)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
];

const PREVIEW_ARMOR_RUNES: ArmorRuneSpec[] = [
  { id: "empty", label: "Пустое гнездо", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "lesser_desert_armor", label: "Малая руна пустыни (+10% огня)", fireRes: 10, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "desert_armor", label: "Руна пустыни (+12% огня)", fireRes: 12, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "greater_desert_armor", label: "Руна пустыни (+14% огня)", fireRes: 14, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "greater_desert_armor_18", label: "Большая руна пустыни (+18% огня)", fireRes: 18, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "perfect_desert_armor", label: "Идеальная руна пустыни (+22% огня)", fireRes: 22, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "lesser_glacial_armor", label: "Малая ледниковая руна (+10% холода)", fireRes: 0, coldRes: 10, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "glacial_armor", label: "Ледниковая руна (+12% холода)", fireRes: 0, coldRes: 12, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "greater_glacial_armor", label: "Ледниковая руна (+14% холода)", fireRes: 0, coldRes: 14, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "greater_glacial_armor_18", label: "Большая ледниковая руна (+18% холода)", fireRes: 0, coldRes: 18, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "perfect_glacial_armor", label: "Идеальная ледниковая руна (+22% холода)", fireRes: 0, coldRes: 22, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "lesser_storm_armor", label: "Малая руна шторма (+10% молнии)", fireRes: 0, coldRes: 0, lightningRes: 10, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "storm_armor", label: "Руна шторма (+12% молнии)", fireRes: 0, coldRes: 0, lightningRes: 12, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "greater_storm_armor", label: "Руна шторма (+14% молнии)", fireRes: 0, coldRes: 0, lightningRes: 14, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "greater_storm_armor_18", label: "Большая руна шторма (+18% молнии)", fireRes: 0, coldRes: 0, lightningRes: 18, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "perfect_storm_armor", label: "Идеальная руна шторма (+22% молнии)", fireRes: 0, coldRes: 0, lightningRes: 22, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "soul_core_citaqualotl", label: "Ядро души Ситкуалотля (+6% ко всем стихиям)", fireRes: 6, coldRes: 6, lightningRes: 6, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "chaos_core", label: "Ядро души Такати (+7% хаоса)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 7, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "soul_core_tacati_13", label: "Ядро души Такати (+13% хаоса)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 13, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "lesser_iron_armor", label: "Малая железная руна (+14% защиты)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 14, flatLife: 0, flatMana: 0 },
  { id: "iron_armor_16", label: "Железная руна (+16% защиты)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 16, flatLife: 0, flatMana: 0 },
  { id: "greater_iron_armor", label: "Большая железная руна (+18% защиты)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 18, flatLife: 0, flatMana: 0 },
  { id: "iron_armor", label: "Идеальная железная руна (+20% защиты)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 20, flatLife: 0, flatMana: 0 },
  { id: "lesser_body_armor", label: "Малая руна тела (+20 ХП)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 20, flatMana: 0 },
  { id: "body_armor", label: "Руна тела (+25 ХП)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 25, flatMana: 0 },
  { id: "body_armor_60", label: "Руна тела (+60 ХП)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 60, flatMana: 0 },
  { id: "greater_body_armor", label: "Большая руна тела (+75 ХП)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 75, flatMana: 0 },
  { id: "perfect_body_armor", label: "Идеальная руна тела (+90 ХП)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 90, flatMana: 0 },
  { id: "lesser_mind_armor", label: "Малая руна разума (+20 маны)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 20 },
  { id: "mind_armor", label: "Руна разума (+25 маны)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 25 },
  { id: "mind_armor_30", label: "Руна разума (+30 маны)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 30 },
  { id: "greater_mind_armor", label: "Большая руна разума (+40 маны)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 40 },
  { id: "perfect_mind_armor", label: "Идеальная руна разума (+50 маны)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 50 },
  { id: "lesser_robust_armor", label: "Малая руна стойкости (+6 силы)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, strength: 6 },
  { id: "robust_armor", label: "Руна стойкости (+9 силы)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, strength: 9 },
  { id: "greater_robust_armor", label: "Большая руна стойкости (+12 силы)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, strength: 12 },
  { id: "lesser_adept_armor", label: "Малая руна искусности (+6 ловкости)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, dexterity: 6 },
  { id: "adept_armor", label: "Руна искусности (+9 ловкости)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, dexterity: 9 },
  { id: "greater_adept_armor", label: "Большая руна искусности (+12 ловкости)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, dexterity: 12 },
  { id: "lesser_resolve_armor", label: "Малая руна решимости (+6 интеллекта)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, intelligence: 6 },
  { id: "resolve_armor", label: "Руна решимости (+9 интеллекта)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, intelligence: 9 },
  { id: "greater_resolve_armor", label: "Большая руна решимости (+12 интеллекта)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0, intelligence: 12 },
  { id: "rebirth_armor", label: "Руна возрождения (регенерация ХП)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "inspiration_armor", label: "Руна вдохновения (регенерация маны)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "vision_armor", label: "Руна зрения (заряды флаконов)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "stone_armor", label: "Каменная руна (порог оглушения)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
  { id: "tempered_armor", label: "Закалённая руна (шипы)", fireRes: 0, coldRes: 0, lightningRes: 0, chaosRes: 0, incDefensePct: 0, flatLife: 0, flatMana: 0 },
];

const PREVIEW_SKELETONS: Array<SkeletonCatalogEntry & { baseHit: number; baseSpeed: number; baseCrit: number }> = [
  { kind: "warrior", label: "Скелет-воин", role: "Ближний бой · танк", element: "phys", isSpell: false, baseSpirit: 25, baseHit: 11, baseSpeed: 1.05, baseCrit: 5 },
  { kind: "arsonist", label: "Скелет-поджигатель", role: "Огонь · AoE-бомбы", element: "fire", isSpell: false, baseSpirit: 39, baseHit: 24, baseSpeed: 0.92, baseCrit: 5 },
  { kind: "sniper", label: "Скелет-снайпер", role: "Дальний бой · соло-цель", element: "phys", isSpell: false, baseSpirit: 36, baseHit: 21, baseSpeed: 1.15, baseCrit: 6.5 },
  { kind: "reaver", label: "Скелет-жнец", role: "Ближний бой · быстрый урон", element: "phys", isSpell: false, baseSpirit: 32, baseHit: 19, baseSpeed: 1.32, baseCrit: 6 },
  { kind: "brute", label: "Скелет-громила", role: "Тяжёлый удар · оглушение", element: "phys", isSpell: false, baseSpirit: 52, baseHit: 35, baseSpeed: 0.72, baseCrit: 5 },
  { kind: "frostMage", label: "Скелет-маг холода", role: "Чары · охлаждение и заморозка", element: "cold", isSpell: true, baseSpirit: 38, baseHit: 22, baseSpeed: 1.0, baseCrit: 7 },
  { kind: "stormMage", label: "Скелет-маг бури", role: "Чары · быстрый шок", element: "lightning", isSpell: true, baseSpirit: 38, baseHit: 23, baseSpeed: 1.08, baseCrit: 7 },
];

function previewCalcSkeletonArmy(weapon: WeaponStats, input: SkeletonArmyInput): SkeletonArmyDpsResult {
  const c = weapon.caster ?? emptyCasterStats();
  const effectiveGemLevel = Math.max(1, input.gemLevel) + c.minionSkillLevels + input.extraMinionLevels;
  const levelMult = Math.pow(1.14, effectiveGemLevel - 1);
  const incMult = 1 + (c.minionIncDamagePct + c.allyIncDamagePct + input.extraMinionDamagePct) / 100;
  let physDps = 0, fireDps = 0, coldDps = 0, lightningDps = 0, chaosDps = 0;
  let totalMinions = 0, spiritUsed = 0, freeWarriors = 0;
  const rows: SkeletonDpsRow[] = [];

  for (const p of PREVIEW_SKELETONS) {
    const count = input.selections.find((s) => s.kind === (p.kind as SkeletonType))?.count ?? 0;
    const spiritEach = Math.round(p.baseSpirit * Math.max(0.62, 1 - (effectiveGemLevel - 1) * 0.015));
    let billable = count;
    if (p.kind === "warrior" && c.grantsSkeletalWarrior) {
      const free = Math.min(count, 2);
      freeWarriors += free;
      billable = Math.max(0, count - free);
    }
    const spiritTotal = billable * spiritEach;
    const baseHit = p.baseHit * levelMult;
    let ph = p.element === "phys" ? baseHit : 0;
    let fi = p.element === "fire" ? baseHit : 0;
    let co = p.element === "cold" ? baseHit : 0;
    let li = p.element === "lightning" ? baseHit : 0;
    let ch = 0;
    if (!p.isSpell) {
      ph += avg(c.allyAddedPhys); fi += avg(c.allyAddedFire); co += avg(c.allyAddedCold);
      li += avg(c.allyAddedLightning); ch += avg(c.allyAddedChaos);
    }
    const sum = ph + fi + co + li + ch;
    fi += sum * (c.allyExtraFirePct / 100);
    co += sum * (c.allyExtraColdPct / 100);
    li += sum * (c.allyExtraLightningPct / 100);
    ch += sum * (c.allyExtraChaosPct / 100);
    const sp = p.baseSpeed * Math.max(0.1, 1 + ((p.isSpell ? c.allyIncCastSpeedPct : c.allyIncAttackSpeedPct) + input.extraMinionSpeedPct) / 100);
    const crit = Math.min(100, Math.max(0, p.baseCrit * (1 + c.allyIncCritChancePct / 100)));
    const mult = incMult * sp * (1 + (crit / 100) * (1 + Math.max(0, c.allyCritDamageBonusPct) / 100));
    const dpsEach = (ph + fi + co + li + ch) * mult;
    physDps += ph * mult * count;
    fireDps += fi * mult * count;
    coldDps += co * mult * count;
    lightningDps += li * mult * count;
    chaosDps += ch * mult * count;
    totalMinions += count;
    spiritUsed += spiritTotal;
    rows.push({ kind: p.kind, label: p.label, element: p.element, isSpell: p.isSpell, count, dpsEach, totalDps: dpsEach * count, spiritEach, spiritTotal });
  }
  const totalDps = physDps + fireDps + coldDps + lightningDps + chaosDps;
  const spiritAvailable = input.baseSpirit + input.gearSpirit + c.spirit;
  return {
    effectiveGemLevel, totalDps, physDps, fireDps, coldDps, lightningDps, chaosDps,
    totalMinions, spiritUsed, spiritAvailable, spiritRemaining: spiritAvailable - spiritUsed,
    overSpirit: spiritUsed > spiritAvailable + 0.05, freeWarriors, rows,
  };
}

function previewCountAffixes(raw: string, rarity: WeaponStats["rarity"]): AffixCounts {
  let prefixes = 0;
  let suffixes = 0;
  let detected = false;
  for (const line of raw.split(/\r?\n/)) {
    const l = line.trim().toLowerCase();
    if (!l.startsWith("{") || !l.endsWith("}")) continue;
    if (l.includes("implicit") || l.includes("rune") || l.includes("руна") || l.includes("enchant")) continue;
    if (l.includes("prefix modifier") || l.includes("префикс") || l.startsWith("{ prefix")) {
      prefixes++; detected = true;
    } else if (l.includes("suffix modifier") || l.includes("суффикс") || l.startsWith("{ suffix")) {
      suffixes++; detected = true;
    }
  }
  const max = rarity === "rare" ? 3 : rarity === "magic" ? 1 : 0;
  return { prefixes, suffixes, maxPrefixes: max, maxSuffixes: max, detected };
}

function previewCalculateDpsWithGear(weapon: WeaponStats, profile: CharacterProfile): CombinedDpsResult {
  const base = previewCalculateDps(weapon);
  let aPhys = { ...Z }, aFire = { ...Z }, aCold = { ...Z }, aLight = { ...Z }, aChaos = { ...Z };
  let incAps = 0, incCrit = 0, critDmg = 0, proj = 0;
  const sources: string[] = [];
  const slotLabels: Record<GearSlot, string> = {
    helmet: "Шлем", bodyArmour: "Доспех", gloves: "Перчатки", boots: "Ботинки",
    belt: "Пояс", amulet: "Амулет", ring1: "Кольцо 1", ring2: "Кольцо 2", offhand: "Щит / Фокус",
  };
  for (const [slot, item] of Object.entries(profile.slots)) {
    if (!item) continue;
    const has = (item.addedPhys?.max ?? 0) > 0 || (item.addedFire?.max ?? 0) > 0 || (item.addedCold?.max ?? 0) > 0 ||
      (item.addedLightning?.max ?? 0) > 0 || (item.addedChaos?.max ?? 0) > 0 ||
      (item.incAttackSpeedPct ?? 0) > 0 || (item.incCritChancePct ?? 0) > 0 || (item.critDamageBonusPct ?? 0) > 0 || (item.projSkillLevels ?? 0) > 0;
    if (!has) continue;
    aPhys = addR(aPhys, item.addedPhys ?? Z);
    aFire = addR(aFire, item.addedFire ?? Z);
    aCold = addR(aCold, item.addedCold ?? Z);
    aLight = addR(aLight, item.addedLightning ?? Z);
    aChaos = addR(aChaos, item.addedChaos ?? Z);
    incAps += item.incAttackSpeedPct ?? 0;
    incCrit += item.incCritChancePct ?? 0;
    critDmg += item.critDamageBonusPct ?? 0;
    proj += item.projSkillLevels ?? 0;
    sources.push(slotLabels[slot as GearSlot] ?? slot);
  }
  const aps = Math.max(0, weapon.attacksPerSecond * (1 + incAps / 100));
  const avgP = avg(addR(weapon.physical, aPhys));
  const avgF = avg(addR(weapon.fire, aFire));
  const avgC = avg(addR(weapon.cold, aCold));
  const avgL = avg(addR(weapon.lightning, aLight));
  const avgE = avgF + avgC + avgL + avg(weapon.elementalUntyped);
  const avgCh = avg(addR(weapon.chaos, aChaos));
  const avgT = avgP + avgE + avgCh;
  const totalDps = avgT * aps;
  const critChance = Math.min(100, Math.max(0, weapon.critChance * (1 + incCrit / 100)));
  const combined: DpsBreakdown = {
    physDps: avgP * aps, fireDps: avgF * aps, coldDps: avgC * aps, lightningDps: avgL * aps,
    elementalUntypedDps: avg(weapon.elementalUntyped) * aps, eleDps: avgE * aps, chaosDps: avgCh * aps,
    totalDps, avgHitPhys: avgP, avgHitEle: avgE, avgHitChaos: avgCh, avgHitTotal: avgT,
    attacksPerSecond: aps, critChance,
    effectiveCritDps100: totalDps * (1 + (critChance / 100) * (1 + critDmg / 100)),
  };
  return {
    base, combined,
    deltaDps: combined.totalDps - base.totalDps,
    deltaPct: pctDelta(base.totalDps, combined.totalDps),
    projSkillLevels: proj,
    sources,
  };
}

function stripRollParens(s: string): string {
  return s.replace(/(\d)\([\d–—.,\s-]+\)/g, "$1");
}

function previewDetectSlot(itemClass: string): GearSlot | null {
  const lower = itemClass.toLowerCase();
  if (lower.includes("helmet") || lower.includes("шлем")) return "helmet";
  if (lower.includes("body armour") || lower.includes("body armor") || lower.includes("доспех")) return "bodyArmour";
  if (lower.includes("glove") || lower.includes("перчат") || lower.includes("рукавиц")) return "gloves";
  if (lower.includes("boot") || lower.includes("обув") || lower.includes("сапог") || lower.includes("ботин")) return "boots";
  if (lower.includes("belt") || lower.includes("пояс")) return "belt";
  if (lower.includes("amulet") || lower.includes("амулет")) return "amulet";
  if (lower.includes("ring") || lower.includes("кольц")) return "ring1";
  if (lower.includes("shield") || lower.includes("щит") || lower.includes("buckler") || lower.includes("баклер") || lower.includes("foci") || lower === "focus" || lower.includes("фокус") || lower.includes("quiver") || lower.includes("колчан")) return "offhand";
  return null;
}

function previewParseGear(raw: string): GearItem {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const classLine = lines.find((l) => /^(Item Class|Класс предмета):/i.test(l));
  const itemClass = classLine?.split(":")[1]?.trim() ?? "";
  const slot = previewDetectSlot(itemClass);
  if (!slot) throw new Error("Предмет распознан, но это не броня, бижутерия или предмет во вторую руку");
  const rarityLine = lines.find((l) => /^(Rarity|Редкость):/i.test(l));
  const rarityIdx = lines.findIndex((l) => /^(Rarity|Редкость):/i.test(l));
  const name = rarityIdx >= 0 && lines[rarityIdx + 1] && lines[rarityIdx + 1] !== "--------" ? lines[rarityIdx + 1] : "Предмет";
  const baseType = rarityIdx >= 0 && lines[rarityIdx + 2] && lines[rarityIdx + 2] !== "--------" ? lines[rarityIdx + 2] : name;
  const rVal = rarityLine?.split(":")[1]?.trim().toLowerCase() ?? "";
  const rarity = rVal.includes("unique") || rVal.includes("уник") ? "unique" : rVal.includes("rare") || rVal.includes("редк") ? "rare" : rVal.includes("magic") || rVal.includes("волш") ? "magic" : "normal";

  const numOf = (re: RegExp) => {
    const m = raw.match(re);
    return m ? Number(m[1].replace(",", ".")) : 0;
  };
  const sockMatch = raw.match(/(?:Sockets|Гн[ёе]зда):\s*([^\r\n]+)/i);
  const sockets = sockMatch ? sockMatch[1].trim().split(/\s+/).filter((t) => t === "S").length : 0;

  const propArmour = numOf(/(?:Armour|Броня):\s*(\d+)/i);
  const propEvasion = numOf(/(?:Evasion Rating|Уклонение|Показатель уклонения):\s*(\d+)/i);
  const propEs = numOf(/(?:Energy Shield|Энергетический щит|Энергощит):\s*(\d+)/i);
  let flatArmour = 0, flatEvasion = 0, flatEs = 0;
  let life = 0, mana = 0, spirit = 0, fireRes = 0, coldRes = 0, lightningRes = 0, chaosRes = 0;
  let movementSpeed = 0, strength = 0, dexterity = 0, intelligence = 0, rarityFind = 0;
  let addedPhys = { ...Z }, addedFire = { ...Z }, addedCold = { ...Z }, addedLightning = { ...Z }, addedChaos = { ...Z };
  let incAttackSpeedPct = 0, incCritChancePct = 0, critDamageBonusPct = 0, projSkillLevels = 0;
  let runeLines = 0;
  const mods: string[] = [];

  for (const rawLine of lines) {
    if (
      rawLine === "--------" ||
      rawLine.startsWith("{") ||
      /^(Item Class|Класс предмета|Rarity|Редкость|Quality|Качество|Armour|Броня|Evasion|Уклонение|Показатель уклонения|Energy Shield|Энерг|Block|Шанс блока|Spirit|Дух|Sockets|Гн[ёе]зда|Item Level|Уровень предмета|Requires|Требуется|Requirements|Требования|Level:|Уровень:|Str:|Dex:|Int:|Сила:|Ловк|Инт:|Corrupted|Осквернено)/i.test(rawLine)
    ) {
      continue;
    }
    if (rawLine === name || rawLine === baseType) continue;
    if (/\((rune|руна)\)/i.test(rawLine)) runeLines++;
    mods.push(rawLine);
    const clean = stripRollParens(rawLine.replace(/\s*\([^)]*\)\s*$/g, ""));
    const lower = clean.toLowerCase();
    const m = clean.match(/([+-]?\d+(?:[.,]\d+)?)/);
    if (!m) continue;
    const val = Number(m[1].replace(",", "."));
    if (propArmour === 0 && !lower.includes("%") && (lower.includes("to armour") || lower.includes("к броне"))) flatArmour += val;
    else if (propEvasion === 0 && !lower.includes("%") && (lower.includes("to evasion") || lower.includes("к уклонению"))) flatEvasion += val;
    else if (propEs === 0 && !lower.includes("%") && (lower.includes("to maximum energy shield") || lower.includes("к максимуму энергетического щита") || lower.includes("к энергощиту"))) flatEs += val;
    else if ((lower.includes("to maximum life") || lower.includes("к максимуму здоровья")) && !lower.includes("%")) life += val;
    else if ((lower.includes("to maximum mana") || lower.includes("к максимуму маны")) && !lower.includes("%")) mana += val;
    else if ((lower.includes("to spirit") || lower.includes("к духу")) && !lower.includes("%")) spirit += val;
    else if (lower.includes("increased movement speed") || lower.includes("скорости передвижения")) movementSpeed += val;
    else if (lower.includes("rarity of items found") || lower.includes("редкости найденных предметов")) rarityFind += val;
    else if (lower.includes("resistance") || lower.includes("сопротивлени")) {
      if (lower.includes("maximum ") || lower.includes("максимальному")) continue;
      if (lower.includes("all elemental") || lower.includes("всем стихиям")) {
        fireRes += val; coldRes += val; lightningRes += val;
      } else {
        if (lower.includes("fire") || lower.includes("огн")) fireRes += val;
        if (lower.includes("cold") || lower.includes("холод")) coldRes += val;
        if (lower.includes("lightning") || lower.includes("молни")) lightningRes += val;
        if (lower.includes("chaos") || lower.includes("хаос")) chaosRes += val;
      }
    } else if (lower.includes("to all attributes") || lower.includes("ко всем характеристикам")) {
      strength += val; dexterity += val; intelligence += val;
    } else {
      if (lower.includes("strength") || lower.includes("к силе")) strength += val;
      if (lower.includes("dexterity") || lower.includes("к ловкости")) dexterity += val;
      if (lower.includes("intelligence") || lower.includes("к интеллекту")) intelligence += val;
      if (lower.startsWith("adds ") || lower.startsWith("добавляет ")) {
        const nums = [...clean.matchAll(/(\d+(?:[.,]\d+)?)/g)].map((x) => Number(x[1].replace(",", ".")));
        if (nums.length >= 2) {
          const r = { min: nums[0], max: nums[1] };
          if (lower.includes("physical") || lower.includes("физич")) addedPhys = addR(addedPhys, r);
          else if (lower.includes("fire") || lower.includes("огн")) addedFire = addR(addedFire, r);
          else if (lower.includes("cold") || lower.includes("холод")) addedCold = addR(addedCold, r);
          else if (lower.includes("lightning") || lower.includes("молни")) addedLightning = addR(addedLightning, r);
          else if (lower.includes("chaos") || lower.includes("хаос")) addedChaos = addR(addedChaos, r);
        }
      } else if (lower.includes("% increased attack speed") || lower.includes("скорости атаки")) incAttackSpeedPct += val;
      else if (lower.includes("critical hit chance") || lower.includes("шанса крит")) incCritChancePct += val;
      else if (lower.includes("critical damage bonus") || lower.includes("бонусу крит")) critDamageBonusPct += val;
      else if (lower.includes("level of all projectile skills") || lower.includes("уровню всех умений снарядов")) projSkillLevels += Math.round(val);
    }
  }

  return {
    name,
    baseType,
    itemClass,
    slot,
    rarity,
    itemLevel: numOf(/(?:Item Level|Уровень предмета):\s*(\d+)/i) || null,
    quality: numOf(/(?:Quality|Качество):\s*\+?(\d+)%/i),
    sockets,
    emptySockets: Math.max(0, sockets - runeLines),
    corrupted: /^(Corrupted|Осквернено)$/m.test(raw),
    requirements: { level: 0, strength: 0, dexterity: 0, intelligence: 0 },
    armour: propArmour > 0 ? propArmour : flatArmour,
    evasion: propEvasion > 0 ? propEvasion : flatEvasion,
    energyShield: propEs > 0 ? propEs : flatEs,
    blockChance: numOf(/(?:Block chance|Chance to Block|Шанс блока):\s*(\d+)/i),
    life, mana, spirit: spirit + numOf(/(?:Spirit|Дух):\s*(\d+)/i),
    fireRes, coldRes, lightningRes, chaosRes,
    movementSpeed, strength, dexterity, intelligence, rarityFind,
    affixes: previewCountAffixes(raw, rarity),
    addedPhys, addedFire, addedCold, addedLightning, addedChaos,
    incAttackSpeedPct, incCritChancePct, critDamageBonusPct, projSkillLevels,
    mods,
    rawText: raw,
  };
}

function previewCalculateTotals(profile: CharacterProfile): CharacterTotals {
  const c = profile.config;
  const t: CharacterTotals = {
    armour: 0, evasion: 0, energyShield: 0, life: 0, mana: 0, spirit: 0,
    strength: c.baseStr, dexterity: c.baseDex, intelligence: c.baseInt,
    movementSpeed: 0, rarityFind: 0,
    fireResUncapped: c.baseFireRes + c.resPenalty,
    coldResUncapped: c.baseColdRes + c.resPenalty,
    lightningResUncapped: c.baseLightningRes + c.resPenalty,
    chaosResUncapped: c.baseChaosRes,
    fireResCapped: 0, coldResCapped: 0, lightningResCapped: 0, chaosResCapped: 0,
    fireGap: 0, coldGap: 0, lightningGap: 0, chaosGap: 0,
    equippedCount: 0,
  };
  for (const item of Object.values(profile.slots)) {
    if (!item) continue;
    t.equippedCount++;
    t.armour += item.armour; t.evasion += item.evasion; t.energyShield += item.energyShield;
    t.life += item.life; t.mana += item.mana; t.spirit += item.spirit;
    t.strength += item.strength; t.dexterity += item.dexterity; t.intelligence += item.intelligence;
    t.movementSpeed += item.movementSpeed; t.rarityFind += item.rarityFind;
    t.fireResUncapped += item.fireRes; t.coldResUncapped += item.coldRes;
    t.lightningResUncapped += item.lightningRes; t.chaosResUncapped += item.chaosRes;
  }
  t.fireResCapped = Math.min(t.fireResUncapped, c.resCap);
  t.coldResCapped = Math.min(t.coldResUncapped, c.resCap);
  t.lightningResCapped = Math.min(t.lightningResUncapped, c.resCap);
  t.chaosResCapped = Math.min(t.chaosResUncapped, c.chaosCap);
  t.fireGap = Math.max(0, c.resCap - t.fireResUncapped);
  t.coldGap = Math.max(0, c.resCap - t.coldResUncapped);
  t.lightningGap = Math.max(0, c.resCap - t.lightningResUncapped);
  t.chaosGap = Math.max(0, c.chaosCap - t.chaosResUncapped);
  return t;
}

function previewEvaluateGearSwap(
  profile: CharacterProfile,
  targetSlot: GearSlot,
  candidate: GearItem,
  simulatedRunes: ArmorRuneSpec[] = [],
  activeWeapon: WeaponStats | null = null
): GearSwapEvaluation {
  const effective = { ...candidate };
  let incDef = 0;
  let usedRunes = 0;
  for (const r of simulatedRunes) {
    if (r.id === "empty") continue;
    usedRunes++;
    effective.fireRes += r.fireRes;
    effective.coldRes += r.coldRes;
    effective.lightningRes += r.lightningRes;
    effective.chaosRes += r.chaosRes;
    effective.life += r.flatLife;
    effective.mana += r.flatMana;
    incDef += r.incDefensePct;
  }
  if (incDef > 0) {
    const m = 1 + incDef / 100;
    effective.armour *= m;
    effective.evasion *= m;
    effective.energyShield *= m;
  }
  effective.emptySockets = Math.max(0, effective.emptySockets - usedRunes);

  const before = previewCalculateTotals(profile);
  const afterProfile = {
    ...profile,
    slots: { ...profile.slots, [targetSlot]: effective },
  };
  const after = previewCalculateTotals(afterProfile);
  const delta = {
    armour: after.armour - before.armour,
    evasion: after.evasion - before.evasion,
    energyShield: after.energyShield - before.energyShield,
    life: after.life - before.life,
    mana: after.mana - before.mana,
    spirit: after.spirit - before.spirit,
    movementSpeed: after.movementSpeed - before.movementSpeed,
    fireRes: after.fireResUncapped - before.fireResUncapped,
    coldRes: after.coldResUncapped - before.coldResUncapped,
    lightningRes: after.lightningResUncapped - before.lightningResUncapped,
    chaosRes: after.chaosResUncapped - before.chaosResUncapped,
    strength: after.strength - before.strength,
    dexterity: after.dexterity - before.dexterity,
    intelligence: after.intelligence - before.intelligence,
    rarityFind: after.rarityFind - before.rarityFind,
  };
  const alerts: GapAlert[] = [];
  const cap = profile.config.resCap;
  let hasCritGap = false;
  for (const [label, bVal, aVal, aGap, bGap, rune] of [
    ["Огонь", before.fireResUncapped, after.fireResUncapped, after.fireGap, before.fireGap, "Руна пустыни (+14%)"],
    ["Холод", before.coldResUncapped, after.coldResUncapped, after.coldGap, before.coldGap, "Ледниковая руна (+14%)"],
    ["Молния", before.lightningResUncapped, after.lightningResUncapped, after.lightningGap, before.lightningGap, "Руна шторма (+14%)"],
  ] as const) {
    if (aGap > bGap + 0.05) {
      hasCritGap = true;
      alerts.push({
        severity: "critical",
        title: `Просадка сопротивления: ${label}`,
        detail: `${Math.round(Math.min(bVal, cap))}% → ${Math.round(Math.min(aVal, cap))}% (до капа ${Math.round(cap)}% не хватает ${Math.round(aGap)}%).`,
        hint: effective.emptySockets > 0
          ? `В предмете есть пустые гнёзда (${effective.emptySockets} шт.) — можно закрыть: ${rune}.`
          : `Можно компенсировать в другом слоте: ${rune}.`,
      });
    } else if (bGap > 0.05 && aGap <= 0.05) {
      alerts.push({
        severity: "positive",
        title: `Закрыт кап: ${label}`,
        detail: `${Math.round(bVal)}% → ${Math.round(aVal)}% (кап ${Math.round(cap)}% достигнут).`,
        hint: null,
      });
    }
  }
  if (delta.life >= 30) alerts.push({ severity: "positive", title: "Прибавка к здоровью", detail: `+${Math.round(delta.life)} к максимуму здоровья с экипировки.`, hint: null });
  if (delta.life <= -25) alerts.push({ severity: "warning", title: "Просадка по здоровью", detail: `${Math.round(delta.life)} к максимуму здоровья с экипировки.`, hint: null });
  const rebalanceHints: string[] = [];
  const resEntries: Array<[string, number, number, string]> = [
    ["Огонь", after.fireResUncapped, after.fireGap, "Руну пустыни"],
    ["Холод", after.coldResUncapped, after.coldGap, "Ледниковую руну"],
    ["Молния", after.lightningResUncapped, after.lightningGap, "Руну шторма"],
  ];
  for (const [need, , gap, targetRune] of resEntries) {
    if (gap <= 0.5) continue;
    for (const [over, overVal, , srcRune] of resEntries) {
      const overcap = overVal - cap;
      if (over === need || overcap < 12) continue;
      const swaps = Math.min(Math.max(1, Math.floor(overcap / 14)), Math.max(1, Math.ceil(gap / 14)));
      rebalanceHints.push(`${over} в перекапе (+${Math.round(overcap)}%), а ${need} не хватает ${Math.round(gap)}% → замени ${swaps}× ${srcRune} на ${targetRune} (+14%).`);
      break;
    }
  }
  let weaponDpsImpact: WeaponDpsImpact | null = null;
  if (activeWeapon) {
    const bRes = previewCalculateDpsWithGear(activeWeapon, profile);
    const aRes = previewCalculateDpsWithGear(activeWeapon, afterProfile);
    const dDps = aRes.combined.totalDps - bRes.combined.totalDps;
    const dProj = aRes.projSkillLevels - bRes.projSkillLevels;
    if (Math.abs(dDps) > 0.05 || dProj !== 0) {
      weaponDpsImpact = {
        beforeDps: bRes.combined.totalDps,
        afterDps: aRes.combined.totalDps,
        deltaDps: dDps,
        deltaPct: pctDelta(bRes.combined.totalDps, aRes.combined.totalDps),
        deltaProjLevels: dProj,
      };
    }
  }
  const score = delta.life * 1.4 + delta.energyShield * 0.8 + (delta.armour + delta.evasion) * 0.12 + delta.spirit * 1.8 + delta.movementSpeed * 2.5 + delta.chaosRes * 1.2 + (delta.fireRes + delta.coldRes + delta.lightningRes) * 0.4 + (weaponDpsImpact ? weaponDpsImpact.deltaDps * 0.9 + weaponDpsImpact.deltaProjLevels * 30 : 0);
  let verdict: GearVerdict = "sidegrade";
  let verdictSummary = "Примерно равно текущему предмету — смотри по нужным статам.";
  if (hasCritGap && score > 15) { verdict = "upgradeWithGaps"; verdictSummary = "По защите лучше, но проседают резисты — проверь подсказки ниже."; }
  else if (hasCritGap) { verdict = "downgrade"; verdictSummary = "Не стоит надевать без компенсации: падают стихийные резисты."; }
  else if (score > 20) { verdict = "upgrade"; verdictSummary = "Хорошая замена: прибавка к защите и без просадок по резистам."; }
  else if (score < -20) { verdict = "downgrade"; verdictSummary = "Слабее текущего предмета в этом слоте."; }
  return { slot: targetSlot, before, after, delta, alerts, rebalanceHints, weaponDpsImpact, verdict, verdictSummary };
}

const PREVIEW_SPELLS: SpellCatalogEntry[] = [
  { id: "frostbolt", label: "Ледяная стрела", element: "cold", role: "Холод · снаряд", baseCastTime: 0.85, baseCrit: 9, baseHitLvl1: 18 },
  { id: "ice_nova", label: "Кольцо льда", element: "cold", role: "Холод · AoE вокруг", baseCastTime: 0.8, baseCrit: 9, baseHitLvl1: 17.5 },
  { id: "comet", label: "Комета", element: "cold", role: "Холод · тяжёлый удар", baseCastTime: 1.5, baseCrit: 11, baseHitLvl1: 46 },
  { id: "eye_of_winter", label: "Око зимы", element: "cold", role: "Холод · залп снарядов", baseCastTime: 0.85, baseCrit: 10, baseHitLvl1: 20 },
  { id: "frost_bomb", label: "Морозная бомба", element: "cold", role: "Холод · взрыв и срез резиста", baseCastTime: 0.75, baseCrit: 8, baseHitLvl1: 21 },
  { id: "fireball", label: "Огненный шар", element: "fire", role: "Огонь · снаряд и взрыв", baseCastTime: 0.85, baseCrit: 9, baseHitLvl1: 19 },
  { id: "ember_fusillade", label: "Залп углей", element: "fire", role: "Огонь · серия снарядов", baseCastTime: 0.7, baseCrit: 9, baseHitLvl1: 16.5 },
  { id: "flameblast", label: "Пламенный взрыв", element: "fire", role: "Огонь · потоковый AoE", baseCastTime: 1.1, baseCrit: 10, baseHitLvl1: 32 },
  { id: "spark", label: "Искра", element: "lightning", role: "Молния · быстрые снаряды", baseCastTime: 0.7, baseCrit: 9, baseHitLvl1: 16 },
  { id: "arc", label: "Дуга", element: "lightning", role: "Молния · цепной разряд", baseCastTime: 0.8, baseCrit: 9, baseHitLvl1: 19.5 },
  { id: "ball_lightning", label: "Шаровая молния", element: "lightning", role: "Молния · медленная сфера", baseCastTime: 0.85, baseCrit: 8, baseHitLvl1: 18.5 },
  { id: "essence_drain", label: "Похищение сущности", element: "chaos", role: "Хаос · снаряд + DoT", baseCastTime: 0.75, baseCrit: 7, baseHitLvl1: 17 },
  { id: "hexblast", label: "Взрыв проклятий", element: "chaos", role: "Хаос · AoE по проклятиям", baseCastTime: 0.85, baseCrit: 9, baseHitLvl1: 23 },
  { id: "bonestorm", label: "Костяной шторм", element: "physical", role: "Физика · залп шипов", baseCastTime: 0.75, baseCrit: 11, baseHitLvl1: 18.5 },
];

function previewCalcSpellCore(weapon: WeaponStats, input: SpellDpsInput): SpellDpsResult {
  const c = weapon.caster ?? emptyCasterStats();
  const profile = input.spellId === "custom" ? null : PREVIEW_SPELLS.find((p) => p.id === input.spellId) ?? PREVIEW_SPELLS[0];
  const element: SpellElement = profile ? profile.element : input.element;
  const spellLabel = profile ? profile.label : "Своё заклинание";
  const baseCastTime = profile ? profile.baseCastTime : Math.max(0.1, input.customCastTime);
  const baseCrit = profile ? profile.baseCrit : Math.max(0, Math.min(100, input.customCritChance));
  const matchLvl =
    element === "cold"
      ? c.coldSkillLevels ?? 0
      : element === "fire"
      ? c.fireSkillLevels ?? 0
      : element === "lightning"
      ? c.lightningSkillLevels ?? 0
      : element === "chaos"
      ? c.chaosSkillLevels ?? 0
      : c.physSkillLevels ?? 0;
  const weaponAppliedLevels = c.spellSkillLevels + matchLvl;
  const effectiveGemLevel = Math.max(1, input.gemLevel) + weaponAppliedLevels + input.extraSpellLevels;
  const baseHit = profile
    ? profile.baseHitLvl1 * Math.pow(1.15, effectiveGemLevel - 1)
    : Math.max(0, input.customBaseHit) * Math.pow(1.15, weaponAppliedLevels + input.extraSpellLevels);
  const ef = c.extraFirePct ?? 0;
  const ec = c.extraColdPct ?? 0;
  const el = c.extraLightningPct ?? 0;
  const ech = c.extraChaosPct ?? 0;
  const untyped = Math.max(0, c.extraDamagePct - (ef + ec + el + ech));
  let p = element === "physical" ? baseHit : 0;
  let f = element === "fire" ? baseHit : 0;
  let co = element === "cold" ? baseHit : 0;
  let li = element === "lightning" ? baseHit : 0;
  let ch = element === "chaos" ? baseHit : 0;
  f += baseHit * (ef / 100);
  co += baseHit * (ec / 100);
  li += baseHit * (el / 100);
  ch += baseHit * (ech / 100);
  if (untyped > 0) {
    const u = baseHit * (untyped / 100);
    if (element === "physical") p += u;
    else if (element === "fire") f += u;
    else if (element === "cold") co += u;
    else if (element === "lightning") li += u;
    else ch += u;
  }
  const incBase = c.incSpellDamagePct + input.treeIncDamagePct;
  const pS = p * Math.max(0.1, 1 + (incBase + (c.incPhysSpellDamagePct ?? 0)) / 100);
  const fS = f * Math.max(0.1, 1 + (incBase + c.incEleDamagePct + c.incFireDamagePct) / 100);
  const cS = co * Math.max(0.1, 1 + (incBase + c.incEleDamagePct + c.incColdDamagePct) / 100);
  const lS = li * Math.max(0.1, 1 + (incBase + c.incEleDamagePct + c.incLightningDamagePct) / 100);
  const chS = ch * Math.max(0.1, 1 + (incBase + c.incChaosDamagePct) / 100);
  const noCritHit = pS + fS + cS + lS + chS;
  const cps = (1 / baseCastTime) * Math.max(0.1, 1 + (c.incCastSpeedPct + input.treeCastSpeedPct) / 100);
  const critChance = Math.max(0, Math.min(100, baseCrit * (1 + (c.incSpellCritChancePct + input.treeCritChancePct) / 100)));
  const critDamageBonusPct = Math.max(0, 100 + (c.spellCritDamageBonusPct ?? 0) + input.treeCritBonusPct);
  const cf = 1 + (critChance / 100) * (critDamageBonusPct / 100);
  const physDps = pS * cf * cps;
  const fireDps = fS * cf * cps;
  const coldDps = cS * cf * cps;
  const lightningDps = lS * cf * cps;
  const chaosDps = chS * cf * cps;
  const weaponAppliedIncDmgPct =
    element === "cold"
      ? c.incSpellDamagePct + c.incEleDamagePct + c.incColdDamagePct
      : element === "fire"
      ? c.incSpellDamagePct + c.incEleDamagePct + c.incFireDamagePct
      : element === "lightning"
      ? c.incSpellDamagePct + c.incEleDamagePct + c.incLightningDamagePct
      : element === "chaos"
      ? c.incSpellDamagePct + c.incChaosDamagePct
      : c.incSpellDamagePct + (c.incPhysSpellDamagePct ?? 0);
  return {
    spellLabel,
    element,
    effectiveGemLevel,
    totalDps: physDps + fireDps + coldDps + lightningDps + chaosDps,
    hitDpsNoCrit: noCritHit * cps,
    avgHit: noCritHit * cf,
    castsPerSecond: cps,
    critChance,
    critDamageBonusPct,
    physDps,
    fireDps,
    coldDps,
    lightningDps,
    chaosDps,
    weaponAppliedLevels,
    weaponAppliedIncDmgPct,
    weaponExtraDmgPct: ef + ec + el + ech + untyped,
    weaponCastSpeedPct: c.incCastSpeedPct,
    weaponDpsGainPct: 0,
    ignoredModNotes: [],
  };
}

function previewCalcSpellDps(weapon: WeaponStats, input: SpellDpsInput): SpellDpsResult {
  const res = previewCalcSpellCore(weapon, input);
  const base = previewCalcSpellCore(emptyWeaponStats(), input);
  res.weaponDpsGainPct = pctDelta(base.totalDps, res.totalDps);
  return res;
}
