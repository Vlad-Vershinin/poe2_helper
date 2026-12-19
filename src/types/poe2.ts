export type Rarity = "normal" | "magic" | "rare" | "unique" | "unknown";

export interface DamageRange {
  min: number;
  max: number;
}

export interface DetectedRune {
  description: string;
  incPhysPct: number;
  fire: DamageRange;
  cold: DamageRange;
  lightning: DamageRange;
  chaos: DamageRange;
}

export interface WeaponStats {
  name: string;
  baseType: string;
  itemClass: string;
  rarity: Rarity;
  itemLevel: number | null;
  quality: number;
  corrupted: boolean;
  sockets: number;
  physical: DamageRange;
  fire: DamageRange;
  cold: DamageRange;
  lightning: DamageRange;
  elementalUntyped: DamageRange;
  chaos: DamageRange;
  attacksPerSecond: number;
  critChance: number;
  localIncPhysPct: number;
  localIncPhysFromRunesPct: number;
  localIncApsPct: number;
  detectedRunes: DetectedRune[];
  mods: string[];
  warnings: string[];
  rawText: string | null;
}

export interface DpsBreakdown {
  physDps: number;
  fireDps: number;
  coldDps: number;
  lightningDps: number;
  elementalUntypedDps: number;
  eleDps: number;
  chaosDps: number;
  totalDps: number;
  avgHitPhys: number;
  avgHitEle: number;
  avgHitChaos: number;
  avgHitTotal: number;
  attacksPerSecond: number;
  critChance: number;
  effectiveCritDps100: number;
}

export interface SocketableSpec {
  id: string;
  label: string;
  incPhysPct: number;
  flatPhys: DamageRange;
  flatFire: DamageRange;
  flatCold: DamageRange;
  flatLightning: DamageRange;
  flatChaos: DamageRange;
  incApsPct: number;
}

export interface UpgradeSimulationInput {
  targetQuality: number;
  replaceExistingRunes: boolean;
  sockets: SocketableSpec[];
  extraIncPhysPct: number;
  extraIncApsPct: number;
}

export interface UpgradeSimulationResult {
  original: DpsBreakdown;
  simulated: DpsBreakdown;
  simulatedStats: WeaponStats;
  deltaTotalDps: number;
  deltaTotalPct: number;
  deltaPhysDps: number;
  deltaEleDps: number;
  deltaChaosDps: number;
  notes: string[];
}

export type ComparisonVerdict = "upgrade" | "downgrade" | "sidegrade";

export interface WeaponComparison {
  current: DpsBreakdown;
  candidate: DpsBreakdown;
  deltaTotalDps: number;
  deltaTotalPct: number;
  deltaPhysDps: number;
  deltaPhysPct: number;
  deltaEleDps: number;
  deltaElePct: number;
  deltaChaosDps: number;
  deltaChaosPct: number;
  deltaAps: number;
  deltaApsPct: number;
  deltaCritChance: number;
  deltaCritPct: number;
  deltaAvgHit: number;
  deltaAvgHitPct: number;
  deltaEffectiveCritDps: number;
  deltaEffectiveCritPct: number;
  verdict: ComparisonVerdict;
}

export interface SamplePreset {
  id: string;
  label: string;
  description: string;
  rawText: string;
}

export interface ParsedWeaponResponse {
  stats: WeaponStats;
  dps: DpsBreakdown;
}

export interface AppSettings {
  watchEnabled: boolean;
  alwaysOnTop: boolean;
}

export interface WeaponHistoryEntry {
  id: string;
  stats: WeaponStats;
  dps: DpsBreakdown;
  timestamp: number;
}
