import type { StatKey } from './types';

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
}

export interface CompanionSupport {
  name: string;
  icon: string;
  description: string;
}

/** Share of earned gold that a traveling companion takes, in percent. */
export const COMPANION_GOLD_SHARE_PCT = 10;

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
  },
];

export function companionById(id: string | null | undefined): CompanionDef | null {
  if (!id) return null;
  return COMPANIONS.find((c) => c.id === id) ?? null;
}