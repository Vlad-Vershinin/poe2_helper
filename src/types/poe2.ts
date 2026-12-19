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

// ---------- Профиль персонажа и сравнение брони ----------

export type GearSlot =
  | "helmet"
  | "bodyArmour"
  | "gloves"
  | "boots"
  | "belt"
  | "amulet"
  | "ring1"
  | "ring2"
  | "offhand";

export interface ItemRequirements {
  level: number;
  strength: number;
  dexterity: number;
  intelligence: number;
}

export interface GearItem {
  name: string;
  baseType: string;
  itemClass: string;
  slot: GearSlot;
  rarity: Rarity;
  itemLevel: number | null;
  quality: number;
  sockets: number;
  emptySockets: number;
  corrupted: boolean;
  requirements: ItemRequirements;
  armour: number;
  evasion: number;
  energyShield: number;
  blockChance: number;
  life: number;
  mana: number;
  spirit: number;
  fireRes: number;
  coldRes: number;
  lightningRes: number;
  chaosRes: number;
  movementSpeed: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  rarityFind: number;
  mods: string[];
  rawText: string | null;
}

export interface CharacterConfig {
  name: string;
  resPenalty: number;
  resCap: number;
  chaosCap: number;
  baseFireRes: number;
  baseColdRes: number;
  baseLightningRes: number;
  baseChaosRes: number;
  baseStr: number;
  baseDex: number;
  baseInt: number;
}

export interface CharacterProfile {
  config: CharacterConfig;
  slots: Partial<Record<GearSlot, GearItem>>;
}

export interface CharacterTotals {
  armour: number;
  evasion: number;
  energyShield: number;
  life: number;
  mana: number;
  spirit: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  movementSpeed: number;
  rarityFind: number;
  fireResUncapped: number;
  coldResUncapped: number;
  lightningResUncapped: number;
  chaosResUncapped: number;
  fireResCapped: number;
  coldResCapped: number;
  lightningResCapped: number;
  chaosResCapped: number;
  fireGap: number;
  coldGap: number;
  lightningGap: number;
  chaosGap: number;
  equippedCount: number;
}

export type AlertSeverity = "critical" | "warning" | "positive";

export interface GapAlert {
  severity: AlertSeverity;
  title: string;
  detail: string;
  hint: string | null;
}

export type GearVerdict = "upgrade" | "upgradeWithGaps" | "sidegrade" | "downgrade";

export interface GearDeltaSummary {
  armour: number;
  evasion: number;
  energyShield: number;
  life: number;
  mana: number;
  spirit: number;
  movementSpeed: number;
  fireRes: number;
  coldRes: number;
  lightningRes: number;
  chaosRes: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  rarityFind: number;
}

export interface GearSwapEvaluation {
  slot: GearSlot;
  before: CharacterTotals;
  after: CharacterTotals;
  delta: GearDeltaSummary;
  alerts: GapAlert[];
  verdict: GearVerdict;
  verdictSummary: string;
}

