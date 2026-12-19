import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  AppSettings,
  DamageRange,
  DpsBreakdown,
  ParsedWeaponResponse,
  SamplePreset,
  SocketableSpec,
  UpgradeSimulationInput,
  UpgradeSimulationResult,
  WeaponComparison,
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

export async function getPresets(): Promise<SamplePreset[]> {
  if (isTauriRuntime()) {
    return invoke<SamplePreset[]>("get_presets_cmd");
  }
  return PREVIEW_PRESETS;
}

export async function getRuneCatalog(): Promise<SocketableSpec[]> {
  if (isTauriRuntime()) {
    return invoke<SocketableSpec[]>("get_rune_catalog_cmd");
  }
  return PREVIEW_RUNES;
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
  return { watchEnabled: false, alwaysOnTop: false };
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

export function emptyWeaponStats(): WeaponStats {
  const z: DamageRange = { min: 0, max: 0 };
  return {
    name: "Новое оружие",
    baseType: "Ручной ввод",
    itemClass: "",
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
    notes.push(`Quality изменено: ${stats.quality}% → ${sim.targetQuality}% (множитель ${q0.toFixed(2)}× → ${newQ.toFixed(2)}×).`);
  }
  if (simIncPhys > 0 || Math.abs(sim.extraIncPhysPct) > 1e-9) {
    const effRel = pctDelta(100 + baseIncPhys, 100 + newIncPhys);
    notes.push(
      `Iron Runes / +% физ. аддитивны к базовым ${baseIncPhys.toFixed(0)}%: итого ${newIncPhys.toFixed(0)}% (прибавка к физ. урону ${effRel >= 0 ? "+" : ""}${effRel.toFixed(1)}%).`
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

function previewParseWeapon(raw: string): WeaponStats {
  const parseRange = (re: RegExp): DamageRange => {
    const m = raw.match(re);
    if (!m) return { ...Z };
    return { min: Number(m[1]), max: Number(m[2]) };
  };
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rarityLine = lines.find((l) => /^(Rarity|Редкость):/i.test(l));
  const classLine = lines.find((l) => /^(Item Class|Класс предмета):/i.test(l));
  const rarityIdx = lines.findIndex((l) => /^(Rarity|Редкость):/i.test(l));
  const name = rarityIdx >= 0 && lines[rarityIdx + 1] && lines[rarityIdx + 1] !== "--------" ? lines[rarityIdx + 1] : "Предмет";
  const baseType = rarityIdx >= 0 && lines[rarityIdx + 2] && lines[rarityIdx + 2] !== "--------" ? lines[rarityIdx + 2] : name;
  const rVal = rarityLine?.split(":")[1]?.trim().toLowerCase() ?? "";
  const rarity = rVal.includes("unique") || rVal.includes("уник") ? "unique" : rVal.includes("rare") || rVal.includes("редк") ? "rare" : rVal.includes("magic") || rVal.includes("волш") ? "magic" : "normal";
  const qMatch = raw.match(/(?:Quality|Качество):\s*\+?(\d+)%/i);
  const ilvlMatch = raw.match(/(?:Item Level|Уровень предмета):\s*(\d+)/i);
  const apsMatch = raw.match(/(?:Attacks per Second|Атак в секунду):\s*([\d.,]+)/i);
  const critMatch = raw.match(/(?:Critical Hit Chance|Critical Strike Chance|Шанс критического удара):\s*([\d.,]+)%/i);
  const sockMatch = raw.match(/(?:Sockets|Гн[ёе]зда):\s*([^\r\n]+)/i);
  const incPhysMatches = [...raw.matchAll(/(\d+)(?:\([\d-]+\))?%\s*(?:increased Physical Damage|увеличение физического урона|повышение физического урона)/gi)];
  const localIncPhysPct = incPhysMatches.reduce((acc, m) => acc + Number(m[1]), 0);
  const incApsMatches = [...raw.matchAll(/(\d+)%\s*(?:increased Attack Speed|повышение скорости атаки)/gi)];
  const localIncApsPct = incApsMatches.reduce((acc, m) => acc + Number(m[1]), 0);
  const phys = parseRange(/(?:Physical Damage|Физический урон):\s*(\d+)[-–—](\d+)/i);
  const fire = parseRange(/(?:Fire Damage|Урон от огня):\s*(\d+)[-–—](\d+)/i);
  const cold = parseRange(/(?:Cold Damage|Урон от холода):\s*(\d+)[-–—](\d+)/i);
  const lightning = parseRange(/(?:Lightning Damage|Урон от молнии):\s*(\d+)[-–—](\d+)/i);
  const chaos = parseRange(/(?:Chaos Damage|Урон хаосом):\s*(\d+)[-–—](\d+)/i);
  const aps = apsMatch ? Number(apsMatch[1].replace(",", ".")) : 0;
  if (aps <= 0) {
    throw new Error("Предмет распознан, но у него нет урона и скорости атаки (похоже, это не оружие)");
  }
  const mods = raw
    .split("--------")
    .slice(4)
    .flatMap((s) => s.split(/\r?\n/).map((l) => l.trim()))
    .filter((l) => l && !l.startsWith("{") && !l.startsWith("Item Level") && !l.startsWith("Уровень предмета"));

  return {
    name,
    baseType,
    itemClass: classLine?.split(":")[1]?.trim() ?? "",
    rarity,
    itemLevel: ilvlMatch ? Number(ilvlMatch[1]) : null,
    quality: qMatch ? Number(qMatch[1]) : 0,
    corrupted: /^(Corrupted|Осквернено)$/m.test(raw),
    sockets: sockMatch ? sockMatch[1].trim().split(/\s+/).filter((t) => t === "S").length : 0,
    physical: phys,
    fire,
    cold,
    lightning,
    elementalUntyped: { ...Z },
    chaos,
    attacksPerSecond: aps,
    critChance: critMatch ? Number(critMatch[1].replace(",", ".")) : 0,
    localIncPhysPct,
    localIncPhysFromRunesPct: 0,
    localIncApsPct,
    detectedRunes: [],
    mods,
    warnings: [],
    rawText: raw,
  };
}

const PREVIEW_RUNES: SocketableSpec[] = [
  { id: "empty", label: "Пустой сокет", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "lesser_iron", label: "Lesser Iron Rune (+14% Phys)", incPhysPct: 14, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "iron", label: "Iron Rune (+16% Phys)", incPhysPct: 16, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "greater_iron", label: "Greater Iron Rune (+18% Phys)", incPhysPct: 18, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "perfect_iron", label: "Perfect Iron Rune (+20% Phys)", incPhysPct: 20, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "desert", label: "Desert Rune (+7–11 Fire)", incPhysPct: 0, flatPhys: Z, flatFire: { min: 7, max: 11 }, flatCold: Z, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "glacial", label: "Glacial Rune (+6–10 Cold)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: { min: 6, max: 10 }, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "greater_glacial", label: "Greater Glacial Rune (+9–15 Cold)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: { min: 9, max: 15 }, flatLightning: Z, flatChaos: Z, incApsPct: 0 },
  { id: "storm", label: "Storm Rune (+1–20 Lightning)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: { min: 1, max: 20 }, flatChaos: Z, incApsPct: 0 },
  { id: "greater_storm", label: "Greater Storm Rune (+1–30 Lightning)", incPhysPct: 0, flatPhys: Z, flatFire: Z, flatCold: Z, flatLightning: { min: 1, max: 30 }, flatChaos: Z, incApsPct: 0 },
];

const PREVIEW_PRESETS: SamplePreset[] = [
  {
    id: "phys_quarterstaff",
    label: "Rare Quarterstaff (Phys, Q0)",
    description: "Чистый физ. посох без качества с 2 пустыми сокетами — идеально для симуляции Q20 + 2× Iron Rune.",
    rawText: `Item Class: Quarterstaves
Rarity: Rare
Apocalypse Etcher
Advanced Gothic Quarterstaff
--------
Physical Damage: 124-268 (augmented)
Critical Hit Chance: 11.50%
Attacks per Second: 1.54 (augmented)
--------
Requirements:
Level: 65
Dex: 84
Int: 84
--------
Sockets: S S
--------
Item Level: 79
--------
112% increased Physical Damage
Adds 24 to 42 Physical Damage
10% increased Attack Speed
+28 to Dexterity
+1.5% to Critical Hit Chance`,
  },
  {
    id: "tri_ele_bow",
    label: "Dualstring Bow (Tri-Ele, Ctrl+Alt+C)",
    description: "Лук с 3 стихиями и вставленной руной в расширенном формате Ctrl+Alt+C.",
    rawText: `Item Class: Bows
Rarity: Rare
Gale Horizon
Expert Dualstring Bow
--------
Quality: +20% (augmented)
Physical Damage: 58-106 (augmented)
Fire Damage: 46-78 (augmented)
Cold Damage: 34-62 (augmented)
Lightning Damage: 12-118 (augmented)
Elemental Damage: 46-78 (augmented), 34-62 (augmented), 12-118 (augmented)
Critical Hit Chance: 5.00%
Attacks per Second: 1.38 (augmented)
--------
Sockets: S S
--------
Item Level: 82
--------
{ Rune }
Adds 1 to 30 Lightning Damage (rune)
{ Prefix Modifier "Incinerating" (Tier: 2) }
Adds 46(42-51) to 78(71-85) Fire Damage
Adds 34 to 62 Cold Damage
Adds 11 to 88 Lightning Damage
15% increased Attack Speed`,
  },
];
