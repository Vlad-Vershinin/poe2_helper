export type Rarity = "normal" | "magic" | "rare" | "unique" | "unknown";

export interface DamageRange {
  min: number;
  max: number;
}

export interface DetectedRune {
  description: string;
  incPhysPct: number;
  flatPhys?: DamageRange;
  fire: DamageRange;
  cold: DamageRange;
  lightning: DamageRange;
  chaos: DamageRange;
  incApsPct?: number;
}

export interface AffixCounts {
  prefixes: number;
  suffixes: number;
  maxPrefixes: number;
  maxSuffixes: number;
  detected: boolean;
}

export type WeaponKind = "martial" | "wand" | "sceptre" | "staff";

export interface CasterWeaponStats {
  spirit: number;
  grantedSkills: string[];
  grantsSkeletalWarrior: boolean;
  incSpellDamagePct: number;
  incEleDamagePct: number;
  incFireDamagePct: number;
  incColdDamagePct: number;
  incLightningDamagePct: number;
  incChaosDamagePct: number;
  incPhysSpellDamagePct?: number;
  incCastSpeedPct: number;
  incSpellCritChancePct: number;
  spellCritDamageBonusPct?: number;
  spellSkillLevels: number;
  coldSkillLevels?: number;
  fireSkillLevels?: number;
  lightningSkillLevels?: number;
  chaosSkillLevels?: number;
  physSkillLevels?: number;
  extraDamagePct: number;
  extraFirePct?: number;
  extraColdPct?: number;
  extraLightningPct?: number;
  extraChaosPct?: number;
  flatMana: number;
  minionSkillLevels: number;
  minionIncDamagePct: number;
  minionIncLifePct: number;
  allyIncDamagePct: number;
  allyIncAttackSpeedPct: number;
  allyIncCastSpeedPct: number;
  allyIncCritChancePct: number;
  allyCritDamageBonusPct: number;
  allyAddedPhys: DamageRange;
  allyAddedFire: DamageRange;
  allyAddedCold: DamageRange;
  allyAddedLightning: DamageRange;
  allyAddedChaos: DamageRange;
  allyExtraFirePct: number;
  allyExtraColdPct: number;
  allyExtraLightningPct: number;
  allyExtraChaosPct: number;
}

export interface WeaponStats {
  name: string;
  baseType: string;
  itemClass: string;
  kind?: WeaponKind;
  caster?: CasterWeaponStats;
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
  affixes?: AffixCounts;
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

export interface ArmorRuneSpec {
  id: string;
  label: string;
  fireRes: number;
  coldRes: number;
  lightningRes: number;
  chaosRes: number;
  incDefensePct: number;
  flatLife: number;
  flatMana: number;
  strength?: number;
  dexterity?: number;
  intelligence?: number;
}

export interface CombinedDpsResult {
  base: DpsBreakdown;
  combined: DpsBreakdown;
  deltaDps: number;
  deltaPct: number;
  projSkillLevels: number;
  sources: string[];
}

export interface AppSettings {
  watchEnabled: boolean;
  alwaysOnTop: boolean;
  compactMode?: boolean;
  overlayMode?: boolean;
  hotkey?: string;
  appVersion?: string;
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  releaseName: string;
  releaseNotes: string;
  releaseUrl: string;
  publishedAt: string | null;
  updateAvailable: boolean;
  installMode: "installer" | "portable" | "dev" | string;
  assetName: string | null;
  assetSize: number | null;
  assetDownloadUrl: string | null;
  assetSha256: string | null;
  canAutoInstall: boolean;
}

export interface UpdateProgress {
  stage: "downloading" | "verifying" | "installing" | string;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

// ---------- Жезлы / Скипетры / Армия скелетов ----------

export type SkeletonType =
  | "warrior"
  | "arsonist"
  | "sniper"
  | "reaver"
  | "brute"
  | "frostMage"
  | "stormMage";

export interface SkeletonCatalogEntry {
  kind: SkeletonType;
  label: string;
  role: string;
  element: string;
  isSpell: boolean;
  baseSpirit: number;
}

export interface SkeletonSelection {
  kind: SkeletonType;
  count: number;
}

export interface SkeletonArmyInput {
  gemLevel: number;
  baseSpirit: number;
  gearSpirit: number;
  extraMinionDamagePct: number;
  extraMinionSpeedPct: number;
  extraMinionLevels: number;
  selections: SkeletonSelection[];
}

export interface SkeletonDpsRow {
  kind: SkeletonType;
  label: string;
  element: string;
  isSpell: boolean;
  count: number;
  dpsEach: number;
  totalDps: number;
  spiritEach: number;
  spiritTotal: number;
}

export interface SkeletonArmyDpsResult {
  effectiveGemLevel: number;
  totalDps: number;
  physDps: number;
  fireDps: number;
  coldDps: number;
  lightningDps: number;
  chaosDps: number;
  totalMinions: number;
  spiritUsed: number;
  spiritAvailable: number;
  spiritRemaining: number;
  overSpirit: boolean;
  freeWarriors: number;
  rows: SkeletonDpsRow[];
}

export interface CasterWeaponComparison {
  currentArmy: SkeletonArmyDpsResult;
  candidateArmy: SkeletonArmyDpsResult;
  deltaArmyDps: number;
  deltaArmyPct: number;
  deltaSpirit: number;
  deltaMinionLevels: number;
  deltaSpellLevels: number;
  deltaSpellDamagePct: number;
  deltaCastSpeedPct: number;
  verdict: ComparisonVerdict;
}

// ---------- Посохи / Жезлы заклинателей (Чары) ----------

export type CasterMode = "spell" | "minions";

export type SpellElement = "cold" | "fire" | "lightning" | "chaos" | "physical";

export interface SpellCatalogEntry {
  id: string;
  label: string;
  element: SpellElement;
  role: string;
  baseCastTime: number;
  baseCrit: number;
  baseHitLvl1: number;
}

export interface SpellDpsInput {
  spellId: string;
  element: SpellElement;
  gemLevel: number;
  treeIncDamagePct: number;
  treeCastSpeedPct: number;
  treeCritChancePct: number;
  treeCritBonusPct: number;
  extraSpellLevels: number;
  customBaseHit: number;
  customCastTime: number;
  customCritChance: number;
}

export interface SpellDpsResult {
  spellLabel: string;
  element: SpellElement;
  effectiveGemLevel: number;
  totalDps: number;
  hitDpsNoCrit: number;
  avgHit: number;
  castsPerSecond: number;
  critChance: number;
  critDamageBonusPct: number;
  physDps: number;
  fireDps: number;
  coldDps: number;
  lightningDps: number;
  chaosDps: number;
  weaponAppliedLevels: number;
  weaponAppliedIncDmgPct: number;
  weaponExtraDmgPct: number;
  weaponCastSpeedPct: number;
  weaponDpsGainPct: number;
  ignoredModNotes: string[];
}

export interface SpellWeaponComparison {
  current: SpellDpsResult;
  candidate: SpellDpsResult;
  deltaDps: number;
  deltaDpsPct: number;
  deltaAvgHit: number;
  deltaCastsPerSec: number;
  deltaCritChance: number;
  deltaAppliedLevels: number;
  deltaAppliedIncDmgPct: number;
  deltaExtraDmgPct: number;
  deltaMana: number;
  verdict: ComparisonVerdict;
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
  affixes?: AffixCounts;
  addedPhys?: DamageRange;
  addedFire?: DamageRange;
  addedCold?: DamageRange;
  addedLightning?: DamageRange;
  addedChaos?: DamageRange;
  incAttackSpeedPct?: number;
  incCritChancePct?: number;
  critDamageBonusPct?: number;
  projSkillLevels?: number;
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
  tradeLeague?: string;
  tradeRuSite?: boolean;
}

export interface CharacterProfile {
  config: CharacterConfig;
  slots: Partial<Record<GearSlot, GearItem>>;
}

export interface CharacterPreset {
  id: string;
  profile: CharacterProfile;
}

export interface CharacterRoster {
  activeId: string;
  presets: CharacterPreset[];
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

export interface WeaponDpsImpact {
  beforeDps: number;
  afterDps: number;
  deltaDps: number;
  deltaPct: number;
  deltaProjLevels: number;
}

export interface GearSwapEvaluation {
  slot: GearSlot;
  before: CharacterTotals;
  after: CharacterTotals;
  delta: GearDeltaSummary;
  alerts: GapAlert[];
  rebalanceHints?: string[];
  weaponDpsImpact?: WeaponDpsImpact | null;
  verdict: GearVerdict;
  verdictSummary: string;
}

