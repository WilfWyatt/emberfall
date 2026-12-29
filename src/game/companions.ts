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
}

export const COMPANIONS: CompanionDef[] = [
  {
    id: 'tamsin',
    name: 'Tamsin the Warden',
    icon: 'shield',
    description: 'A steady guard who keeps watch while you sleep.',
    cost: 80,
    statBonuses: { might: 1, vitality: 1 },
    line: 'Tamsin sharpens her blade and says nothing. Her presence is enough.',
  },
  {
    id: 'lira',
    name: 'Lira the Herbalist',
    icon: 'leaf',
    description: 'A quiet healer who knows the wild herbs.',
    cost: 80,
    statBonuses: { vitality: 1, wisdom: 1 },
    line: 'Lira hums as she sorts her pouches. She has a remedy for most things.',
  },
  {
    id: 'kael',
    name: 'Kael the Scout',
    icon: 'compass',
    description: 'A fast runner who reads the land.',
    cost: 80,
    statBonuses: { agility: 1, wisdom: 1 },
    line: 'Kael points out a track you would have missed.',
  },
  {
    id: 'oren',
    name: 'Oren the Scholar',
    icon: 'book',
    description: 'A reader of old maps and older songs.',
    cost: 80,
    statBonuses: { intellect: 1, presence: 1 },
    line: 'Oren marks another ruin on his map and smiles.',
  },
];

export function companionById(id: string | null | undefined): CompanionDef | null {
  if (!id) return null;
  return COMPANIONS.find((c) => c.id === id) ?? null;
}