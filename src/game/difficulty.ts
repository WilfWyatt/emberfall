import type { DifficultyId } from './types';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  tagline: string;
  description: string;
  /** Multiplier on enemy max HP. */
  enemyHpMult: number;
  /** Share of gold lost when the hero falls. */
  defeatGoldPct: number;
  /** Days lost when the hero falls. */
  defeatDaysLost: number;
}

export const DIFFICULTIES: DifficultyDef[] = [
  {
    id: 'gentle',
    name: 'Gentle',
    tagline: 'A kinder road',
    description: 'Foes have 25% less health. If you fall, you lose 10% of your gold and no days pass.',
    enemyHpMult: 0.75,
    defeatGoldPct: 0.1,
    defeatDaysLost: 0,
  },
  {
    id: 'standard',
    name: 'Standard',
    tagline: 'The road as written',
    description: 'Foes have their full health. If you fall, you lose 20% of your gold and one day passes.',
    enemyHpMult: 1,
    defeatGoldPct: 0.2,
    defeatDaysLost: 1,
  },
  {
    id: 'hard',
    name: 'Hard',
    tagline: 'A harder road',
    description: 'Foes have 25% more health. If you fall, you lose 35% of your gold and two days pass.',
    enemyHpMult: 1.25,
    defeatGoldPct: 0.35,
    defeatDaysLost: 2,
  },
];

export const DIFFICULTY_MAP = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d])) as Record<DifficultyId, DifficultyDef>;
export const DIFFICULTY_IDS = new Set<string>(DIFFICULTIES.map((d) => d.id));
export const DEFAULT_DIFFICULTY: DifficultyId = 'standard';

/** "1 day", "2 days". */
export function dayCount(days: number): string {
  return `${days} day${days === 1 ? '' : 's'}`;
}

/** The difficulty of a journey. Old saves without a choice use Standard. */
export function difficultyOf(state: { difficulty?: DifficultyId }): DifficultyDef {
  return DIFFICULTY_MAP[state.difficulty ?? DEFAULT_DIFFICULTY] ?? DIFFICULTY_MAP[DEFAULT_DIFFICULTY];
}
