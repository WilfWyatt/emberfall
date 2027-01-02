import type { SiteType, StatKey } from './types';

export interface CompanionDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  cost: number;
  /** Stat bonuses applied while this companion travels with you. */
  statBonuses: Partial<Record<StatKey, number>>;
  /** Short flavor line shown in towns. */
  line: string;
  /** Short reaction lines shown in camps and on the road. */
  reactions: { camp: string; road: string };
  /** Short text for the perk this companion grants besides the stat bonuses. */
  perk: string;
  /** Added to the road encounter chance. Negative numbers make encounters rarer. */
  roadEncounterMod?: number;
  /** Extra XP from event outcomes, in percent. */
  eventXpPct?: number;
  /** Multiplier on the chance of a camp event. */
  campEventMod?: number;
  /** Multiplier on the chance of an ambush battle. */
  ambushMod?: number;
  /** Support action the companion can use once per battle. */
  support: CompanionSupport;
  /** Personal request that unlocks after enough shared roads. */
  errand: CompanionErrand;
  /** Unique keepsake trinket given when the personal request is done. */
  keepsake: string;
  /** Stronger support action unlocked by the personal request. */
  upgrade: CompanionUpgrade;
}

export interface CompanionSupport {
  name: string;
  icon: string;
  description: string;
}

export interface CompanionErrand {
  kind: 'hunt' | 'purge' | 'relic';
  title: string;
  ask: string;
  /** Quarry for a hunt request. */
  enemyId?: string;
  /** Site types for a purge request. */
  siteTypes?: SiteType[];
}

export interface CompanionUpgrade {
  name: string;
  /** Short line for the companion card. */
  text: string;
  /** Description of the upgraded support action in battle. */
  supportDescription: string;
}

/** Share of earned gold that a traveling companion takes, in percent. */
export const COMPANION_GOLD_SHARE_PCT = 10;

/** Roads shared before a companion asks a personal request. */
export const COMPANION_ERRAND_ROADS = 8;

export const COMPANIONS: CompanionDef[] = [
  {
    id: 'tamsin',
    name: 'Tamsin the Warden',
    icon: 'shield',
    description: 'A steady guard who keeps watch while you sleep.',
    cost: 80,
    statBonuses: { might: 1, vitality: 1 },
    line: 'Tamsin sharpens her blade and says nothing. Her presence is enough.',
    reactions: {
      camp: 'Tamsin takes the first watch, her back to the fire and her eyes on the dark.',
      road: 'Tamsin loosens her blade in its sheath and steps up beside you.',
    },
    perk: 'Keeps watch: ambushes are half as likely.',
    ambushMod: 0.5,
    support: {
      name: 'Shield Wall',
      icon: 'shield',
      description: 'Steps in front of you. You gain Shielded 4 for 2 turns: each hit against you is 4 lower.',
    },
    errand: {
      kind: 'purge',
      title: "Tamsin's Round",
      ask: 'Tamsin has walked this road long enough to trust you at her back. One nest still owes her a debt. Clear the site marked on your map and she will call it paid.',
      siteTypes: ['lair'],
    },
    keepsake: 't_warden_signet',
    upgrade: {
      name: 'Sworn Shield',
      text: 'Shield Wall now grants Shielded 6 instead of 4.',
      supportDescription: 'Steps in front of you. You gain Shielded 6 for 2 turns: each hit against you is 6 lower.',
    },
  },
  {
    id: 'lira',
    name: 'Lira the Herbalist',
    icon: 'leaf',
    description: 'A quiet healer who knows the wild herbs.',
    cost: 80,
    statBonuses: { vitality: 1, wisdom: 1 },
    line: 'Lira hums as she sorts her pouches. She has a remedy for most things.',
    reactions: {
      camp: 'Lira steeps a pot of bitterroot tea on the coals and makes sure you drink it.',
      road: 'Lira studies the road ahead and checks the pouches at her belt.',
    },
    perk: 'Tends the camp: camp events are half as likely.',
    campEventMod: 0.5,
    support: {
      name: 'Field Remedy',
      icon: 'leaf',
      description: 'Applies a sharp-smelling poultice. You regain 2d8 + 4 HP and lose all debuffs.',
    },
    errand: {
      kind: 'hunt',
      title: "Lira's Remedy",
      ask: 'Lira needs the crown of a bog hag for a remedy she will not name. The hag was last seen near a place she marked on your map. End it for her.',
      enemyId: 'bog_hag',
    },
    keepsake: 't_herb_satchel',
    upgrade: {
      name: 'Deep Draught',
      text: 'Field Remedy now heals 3d8 + 8 HP instead of 2d8 + 4.',
      supportDescription: 'Applies a sharp-smelling poultice. You regain 3d8 + 8 HP and lose all debuffs.',
    },
  },
  {
    id: 'kael',
    name: 'Kael the Scout',
    icon: 'compass',
    description: 'A fast runner who reads the land.',
    cost: 80,
    statBonuses: { agility: 1, wisdom: 1 },
    line: 'Kael points out a track you would have missed.',
    reactions: {
      camp: "Kael scratches a map of tomorrow's road into the dirt by the fire.",
      road: 'Kael stops, tilts his head, and points two fingers down the road.',
    },
    perk: 'Reads the land: road encounters are 8% less likely.',
    roadEncounterMod: -0.08,
    support: {
      name: 'Expose the Gaps',
      icon: 'compass',
      description: 'Calls out every opening. Every foe gains Off Balance for 2 turns (−3 AC).',
    },
    errand: {
      kind: 'purge',
      title: "Kael's Survey",
      ask: 'Kael wants a clear view from an old tower or mine for his map of the high road. Break what nests there and bring the lay of the land back to him.',
      siteTypes: ['tower', 'mine'],
    },
    keepsake: 't_scout_compass',
    upgrade: {
      name: 'Long Sight',
      text: 'Expose the Gaps now leaves every foe Off Balance for 3 turns.',
      supportDescription: 'Calls out every opening. Every foe gains Off Balance for 3 turns (−3 AC).',
    },
  },
  {
    id: 'oren',
    name: 'Oren the Scholar',
    icon: 'book',
    description: 'A reader of old maps and older songs.',
    cost: 80,
    statBonuses: { intellect: 1, presence: 1 },
    line: 'Oren marks another ruin on his map and smiles.',
    reactions: {
      camp: 'Oren reads by the firelight until the pages blur, then turns one more.',
      road: 'Oren hums an old verse and watches the road for its next line.',
    },
    perk: 'Shares old lore: event XP is 25% higher.',
    eventXpPct: 25,
    support: {
      name: 'Name the Weakness',
      icon: 'book',
      description: 'Recalls an old verse about this foe. You gain Empowered for 2 turns (+2 attacks and +2 damage).',
    },
    errand: {
      kind: 'relic',
      title: "Oren's Footnote",
      ask: 'Oren has traced a stubborn footnote to a lost relic. Recover it from the place marked on your map so he can finish the chapter.',
    },
    keepsake: 't_scholar_codex',
    upgrade: {
      name: 'Second Reading',
      text: 'Name the Weakness now grants Empowered for 3 turns.',
      supportDescription: 'Recalls an old verse about this foe. You gain Empowered for 3 turns (+2 attacks and +2 damage).',
    },
  },
];

export function companionById(id: string | null | undefined): CompanionDef | null {
  if (!id) return null;
  return COMPANIONS.find((c) => c.id === id) ?? null;
}
