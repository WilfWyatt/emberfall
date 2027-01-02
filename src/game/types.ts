// ─── Core stats ──────────────────────────────────────────────────────────────
export type StatKey = 'might' | 'agility' | 'vitality' | 'intellect' | 'wisdom' | 'presence';
export type Stats = Record<StatKey, number>;

export const STAT_KEYS: StatKey[] = ['might', 'agility', 'vitality', 'intellect', 'wisdom', 'presence'];
export const STAT_NAMES: Record<StatKey, string> = {
  might: 'Might',
  agility: 'Agility',
  vitality: 'Vitality',
  intellect: 'Intellect',
  wisdom: 'Wisdom',
  presence: 'Presence',
};
export type ClassId = 'warrior' | 'rogue' | 'mage' | 'ranger' | 'cleric';
export type AncestryId = 'human' | 'elf' | 'dwarf' | 'orc' | 'halfling';

// ─── Items ───────────────────────────────────────────────────────────────────
export type DamageType =
  | 'slashing'
  | 'piercing'
  | 'bludgeoning'
  | 'fire'
  | 'frost'
  | 'lightning'
  | 'poison'
  | 'necrotic'
  | 'radiant'
  | 'psychic'
  | 'arcane';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'quest';

export interface PassiveBonuses {
  attackBonus: number;
  acBonus: number;
  hpBonus: number;
  resourceBonus: number;
  saveBonus: number;
  spellBonus: number;
  initiativeBonus: number;
  critRange: number;
  weaponDamageBonus: number;
}

export interface DiceSpec {
  dice: string;
  type: DamageType;
  addMod?: 'attack' | 'spell' | 'none';
  flat?: number;
}

export interface BaseItem {
  id: string;
  name: string;
  kind: 'weapon' | 'armor' | 'trinket' | 'consumable' | 'material' | 'quest';
  rarity: Rarity;
  value: number;
  description: string;
  icon: string;
  tier?: number;
}

export interface WeaponDef extends BaseItem {
  kind: 'weapon';
  tier: number;
  dice: string;
  damageType: DamageType;
  attackStat: StatKey;
  bonus: number;
  critRange?: number;
  ranged?: boolean;
  twoHanded?: boolean;
  requires?: Partial<Stats>;
  bonusDamage?: DiceSpec[];
  onHit?: { status: StatusId; turns: number; value?: number }[];
}

export interface ArmorDef extends BaseItem {
  kind: 'armor';
  tier: number;
  baseAc: number;
  maxDex?: number;
  bonus?: number;
  requires?: Partial<Stats>;
  resistances?: DamageType[];
}

export interface TrinketDef extends BaseItem {
  kind: 'trinket';
  tier: number;
  passives: Partial<PassiveBonuses>;
  resistances?: DamageType[];
}

export type ConsumableEffect = 'heal' | 'resource' | 'cleanse' | 'bomb' | 'buff';

export interface ConsumableDef extends BaseItem {
  kind: 'consumable';
  tier: number;
  usableInBattle: boolean;
  usableOutsideBattle: boolean;
  use: {
    effect: ConsumableEffect;
    dice?: string;
    flat?: number;
    amount?: number;
    damageType?: DamageType;
    saveDc?: number;
    status?: StatusId;
    turns?: number;
  };
}

export interface MaterialDef extends BaseItem {
  kind: 'material';
}

export interface QuestItemDef extends BaseItem {
  kind: 'quest';
}

export type ItemDef = WeaponDef | ArmorDef | TrinketDef | ConsumableDef | MaterialDef | QuestItemDef;

// ─── Combat ──────────────────────────────────────────────────────────────────
export type StatusId =
  | 'burning'
  | 'bleeding'
  | 'poisoned'
  | 'stunned'
  | 'weakened'
  | 'off_balance'
  | 'marked'
  | 'shielded'
  | 'regeneration'
  | 'blessed'
  | 'empowered'
  | 'evasive'
  | 'focused';

export interface StatusDef {
  id: StatusId;
  name: string;
  icon: string;
  kind: 'buff' | 'debuff';
  description: string;
}

export interface StatusInstance {
  id: StatusId;
  turns: number;
  value?: number;
  fresh?: boolean;
}

export type AbilityTarget = 'singleFoe' | 'allFoes' | 'self' | 'lowestAlly';

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  cost: number;
  costType: 'action' | 'bonus';
  target: AbilityTarget;
  roll?: {
    type: 'attack' | 'save' | 'none';
    bonus?: number;
    advantage?: boolean;
    critRange?: number;
    saveStat?: StatKey;
    dcBonus?: number;
    halfOnSave?: boolean;
  };
  attackStat?: 'weapon' | 'spell' | StatKey;
  damage?: DiceSpec[];
  heal?: { dice: string; addMod?: 'spell' | 'attack' | 'none'; flat?: number };
  statuses?: { id: StatusId; turns: number; value?: number; on: 'target' | 'self'; chance?: number }[];
  hits?: number;
  weapon?: boolean;
  oncePerBattle?: boolean;
  cleanse?: boolean;
  resourceGain?: number;
  classId?: ClassId;
  minLevel?: number;
  /** AI planning hints */
  weight?: number;
  ownerHpMax?: number;
  ownerHpMin?: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  icon: string;
  tier: number;
  level: number;
  hp: number;
  ac: number;
  attackMod: number;
  dc: number;
  saveMod: number;
  initMod: number;
  xp: number;
  gold: [number, number];
  abilities: string[];
  resistances?: DamageType[];
  vulnerabilities?: DamageType[];
  statusImmune?: StatusId[];
  regen?: number;
  loot?: string[];
  boss?: boolean;
  lore: string;
}

export type CombatantSide = 'party' | 'enemy';

export interface EnemyIntent {
  abilityId: string;
}

export interface Combatant {
  id: string;
  side: CombatantSide;
  kind: 'player' | 'enemy';
  name: string;
  icon: string;
  level: number;
  hp: number;
  maxHp: number;
  ac: number;
  statuses: StatusInstance[];
  alive: boolean;
  // player-only snapshot
  stats?: Stats;
  prof?: number;
  spellStat?: StatKey;
  passives?: PassiveBonuses;
  weaponId?: string;
  weaponName?: string;
  weaponDice?: string;
  weaponType?: DamageType;
  weaponBonus?: number;
  weaponCritRange?: number;
  weaponRanged?: boolean;
  weaponBonusDamage?: DiceSpec[];
  weaponOnHit?: { status: StatusId; turns: number; value?: number }[];
  abilityIds?: string[];
  resource?: { label: string; value: number; max: number };
  ancestryId?: AncestryId;
  enduranceUsed?: boolean;
  resistances?: DamageType[];
  // enemy-only snapshot
  enemyId?: string;
  attackMod?: number;
  dc?: number;
  saveMod?: number;
  initMod?: number;
  xp?: number;
  gold?: number;
  elite?: boolean;
  boss?: boolean;
  abilities?: string[];
  statusImmune?: StatusId[];
  regen?: number;
  regenBlocked?: boolean;
  intent?: EnemyIntent | null;
  usedOnce?: string[];
  maxResource?: number;
}

export interface LogEntry {
  id: number;
  kind: 'info' | 'player' | 'enemy' | 'hit' | 'miss' | 'crit' | 'heal' | 'status' | 'system' | 'loot' | 'death';
  text: string;
}

export interface BattleFx {
  seq: number;
  results: { targetId: string; text: string; kind: 'damage' | 'heal' | 'crit' | 'miss' | 'resist' | 'status' | 'shield' }[];
}

export interface FieldRule {
  id: string;
  name: string;
  text: string;
  partyAttack?: number;
  enemyAttack?: number;
  partyAc?: number;
  enemyAc?: number;
  healBonus?: number;
}

export interface BattleRewards {
  xp: number;
  gold: number;
  items: { id: string; qty: number }[];
  goldLost?: number;
  retreatTo?: string;
  /** Days lost on defeat. Zero on Gentle. */
  daysLost?: number;
  /** Gold taken by the companion's share, when one travels with you. */
  companionCut?: number;
  companionName?: string;
}

export interface BattleSetup {
  name: string;
  subtitle: string;
  enemies: { id: string; elite?: boolean; label?: string }[];
  field?: string;
  context: BattleContext;
}

export interface BattleContext {
  tileId: number;
  source: 'site' | 'road' | 'event' | 'hunt' | 'camp' | 'relic' | 'lair';
  siteKey?: string;
  siteName?: string;
  bonusXp?: number;
  bonusGold?: number;
  lootTier?: number;
  guaranteedLoot?: string[];
  boss?: boolean;
  fleeable?: boolean;
  questItemOnWin?: string;
  relicQuestId?: string;
  huntQuestId?: string;
  enemyIdForQuest?: string;
  /** Story battle for the Sundered Crown chain, including the two post-ending echoes. */
  mainQuest?: 'spire' | 'throne' | 'spire_echo' | 'throne_echo';
}

export interface BattleState {
  id: string;
  name: string;
  subtitle: string;
  tileId: number;
  field: FieldRule;
  round: number;
  turnIndex: number;
  order: string[];
  combatants: Combatant[];
  phase: 'active' | 'won' | 'lost' | 'fled';
  actionsLeft: number;
  bonusLeft: number;
  autoSkip: boolean;
  log: LogEntry[];
  logSeq: number;
  fx: BattleFx | null;
  fxSeq: number;
  rewards: BattleRewards | null;
  rewardsApplied?: boolean;
  context: BattleContext;
  enemyCount: number;
  /** Critical hits scored by the party in this battle. */
  crits?: number;
  /** How many of those critical hits are already added to the player's stats. */
  critsApplied?: number;
  /** Companion who travels into this battle, if any. */
  companionId?: string | null;
  /** True after the companion uses their one support action this battle. */
  companionUsed?: boolean;
  /** True when the traveling companion's support action is upgraded. */
  companionUpgraded?: boolean;
}

// ─── World ───────────────────────────────────────────────────────────────────
export type BiomeId = 'plains' | 'meadow' | 'forest' | 'pine' | 'hills' | 'mountain' | 'marsh' | 'desert' | 'tundra' | 'water';
export type SiteType = 'town' | 'ruin' | 'lair' | 'shrine' | 'grove' | 'tower' | 'mine' | 'waystone';

export interface TownInfo {
  subtitle: string;
  tavern: string;
  tavernDesc: string;
  steward: string;
  marketTier: 1 | 2 | 3;
}

export interface Site {
  type: SiteType;
  name: string;
  level: number;
  desc: string;
  town?: TownInfo;
}

export interface Tile {
  id: number;
  x: number;
  y: number;
  biome: BiomeId;
  name: string;
  danger: number;
  region: number;
  site: Site | null;
  marketStock?: string[];
}

export interface Region {
  id: number;
  name: string;
  subtitle: string;
  desc: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface World {
  seed: number;
  width: number;
  height: number;
  tiles: Tile[];
  regions: Region[];
  roads: number[][];
  startTile: number;
  landCount: number;
}

// ─── Player & progression ────────────────────────────────────────────────────
export interface AncestryDef {
  id: AncestryId;
  name: string;
  epithet: string;
  description: string;
  icon: string;
  bonuses: Partial<Stats>;
  checkBonuses?: Partial<Stats>;
  bonusHp?: number;
  bonusResource?: number;
  bonusInitiative?: number;
  bonusAc?: number;
  resistances?: DamageType[];
  traits: { name: string; desc: string }[];
  endurance?: boolean;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  hpBase: number;
  hpGain: number;
  resource: { label: string; short: string; base: number; perLevel: number; desc: string };
  primary: StatKey[];
  spellStat: StatKey;
  startingWeapon: string;
  startingArmor: string;
  startingTrinket?: string;
  startingItems: { id: string; qty: number }[];
  startingGold: number;
  armorNote: string;
}

export interface OriginDef {
  id: string;
  name: string;
  description: string;
  stat: StatKey;
  goldBonus: number;
  rations?: number;
  items?: { id: string; qty: number }[];
}

export interface BoonDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  stats?: Partial<Stats>;
  passives?: Partial<PassiveBonuses>;
  minLevel?: number;
  magicOnly?: boolean;
  weaponOnly?: boolean;
}

export interface Player {
  name: string;
  ancestryId: AncestryId;
  classId: ClassId;
  originId: string;
  level: number;
  xp: number;
  stats: Stats;
  hp: number;
  resource: number;
  gold: number;
  rations: number;
  blessings: number;
  equipment: { weapon: string; armor: string; trinket: string | null };
  inventory: { id: string; qty: number }[];
  boons: string[];
  /** Recruited companion id, or null when traveling alone. */
  companionId: string | null;
  /** Companions hired so far. They can be called back in any town for free. */
  hiredCompanions: string[];
  /** Roads shared with each companion: travel legs, camps and won battles. */
  companionRoads: Record<string, number>;
  /** Companions whose personal request is done. Their support action is stronger. */
  upgradedCompanions: string[];
}

export interface DerivedStats {
  stats: Stats;
  mods: Record<StatKey, number>;
  prof: number;
  maxHp: number;
  ac: number;
  maxResource: number;
  resourceLabel: string;
  spellStat: StatKey;
  spellMod: number;
  weaponAttackMod: number;
  weaponDamageMod: number;
  initiative: number;
  passives: PassiveBonuses;
  resistances: DamageType[];
  speedNote?: string;
}

// ─── Quests ──────────────────────────────────────────────────────────────────
export type QuestKind = 'hunt' | 'purge' | 'relic';

export interface Quest {
  id: string;
  offerId: string;
  kind: QuestKind;
  title: string;
  description: string;
  giver: string;
  targetTileId: number;
  targetName: string;
  enemyId?: string;
  siteName?: string;
  relicItemId?: string;
  targetCount: number;
  progress: number;
  rewardGold: number;
  rewardXp: number;
  rewardItem?: string;
  accepted: boolean;
  objectiveMet: boolean;
  claimed: boolean;
  /** True for the three Crown's Hunts posted after the ending. */
  epilogue?: boolean;
  /** Set when this is a companion's personal request. */
  companionId?: string;
}

// ─── Events ──────────────────────────────────────────────────────────────────
export interface EventOutcome {
  text: string;
  tone?: 'good' | 'bad' | 'neutral' | 'mystic' | 'danger';
  hp?: number;
  hpPercent?: number;
  gold?: number;
  xp?: number;
  resource?: number;
  rations?: number;
  item?: string;
  itemQty?: number;
  battle?: BattleSetup;
  boons?: number;
  blessings?: number;
  clearSite?: boolean;
  relicItemId?: string;
  sanctuary?: boolean;
}

export interface EventChoice {
  id: string;
  label: string;
  hint?: string;
  tone?: 'safe' | 'danger' | 'magic' | 'greed';
  check?: { stat: StatKey; dc: number };
  cost?: { gold?: number; resource?: number; rations?: number };
  requirement?: { stat?: StatKey; min?: number; gold?: number; item?: string; rations?: number; resource?: number };
  outcome?: EventOutcome;
  success?: EventOutcome;
  failure?: EventOutcome;
}

export interface GameEvent {
  id: string;
  title: string;
  kicker: string;
  icon: string;
  body: string[];
  choices: EventChoice[];
  result?: {
    text: string;
    tone?: 'good' | 'bad' | 'neutral' | 'mystic' | 'danger';
    check?: { stat: StatKey; roll: number; mod: number; dc: number; success: boolean };
    effects: string[];
  };
  /** Short line from the traveling companion, shown above the choices. */
  companionLine?: { name: string; text: string; icon: string };
  pendingBattle?: BattleSetup;
  pendingRelic?: string; // relic item acquired after battle
  closesOnContinue?: boolean;
  clearSiteOnContinue?: boolean;
  sanctuaryOnContinue?: boolean;
  source: 'road' | 'site' | 'search' | 'camp';
  tileId: number;
}

// ─── Game state ──────────────────────────────────────────────────────────────
export interface GameStats {
  battlesWon: number;
  enemiesSlain: number;
  stepsWalked: number;
  tilesVisited: number;
  sitesCleared: number;
  goldEarned: number;
  eventsSeen: number;
  questsCompleted: number;
  crits: number;
  deaths: number;
}

export interface MainQuestState {
  /** 0: speak with the steward, 1: defeat the Hierophant, 2: defeat the Hollow King, 3: crown reforged. */
  stage: number;
  spireTileId: number;
  throneTileId: number;
  endingSeen: boolean;
}

/** Deeds done after the ending. The three Crown's Hunts are tracked on the quests themselves. */
export interface EpilogueState {
  /** The Second Pyre rematch won. */
  spireCleared: boolean;
  /** The Second Throne rematch won. */
  throneCleared: boolean;
  /** The Reforged Crown reward claimed. */
  crownClaimed: boolean;
}

export type DifficultyId = 'gentle' | 'standard' | 'hard';

export interface GameState {
  version: number;
  world: World;
  player: Player;
  /** Chosen at hero creation. Old saves without it are Standard. */
  difficulty: DifficultyId;
  mainQuest: MainQuestState;
  epilogue: EpilogueState;
  tileId: number;
  sanctuaryTileId: number;
  /** Waystone tile ids bound to the player. Fast travel runs between these stones. */
  waystones: number[];
  day: number;
  hour: number;
  weather: WeatherId;
  visited: number[];
  cleared: Record<string, boolean>;
  discovered: number[];
  quests: Quest[];
  acceptedOfferIds: string[];
  event: GameEvent | null;
  battle: BattleState | null;
  pendingLevelUps: number;
  pendingBoonChoices: BoonDef[] | null;
  stats: GameStats;
  journal: { day: number; text: string; kind: 'travel' | 'battle' | 'quest' | 'discovery' | 'story' }[];
  autoTravel: boolean;
  notice?: { id: number; text: string; tone: 'info' | 'good' | 'bad' } | null;
}

export type WeatherId = 'clear' | 'overcast' | 'rain' | 'fog' | 'storm' | 'snow';

export interface WeatherDef {
  id: WeatherId;
  name: string;
  icon: string;
  description: string;
  encounterBonus: number;
}
