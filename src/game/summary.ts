import { ANCESTRY_MAP, CLASS_MAP } from './data';
import { companionById } from './companions';
import { epilogueInfo } from './epilogue';
import type { GameState } from './types';

export type SummaryKind = 'ending' | 'defeat';

/** Plain-text recap of a journey, used at the ending and on defeat. */
export function journeySummary(state: GameState, kind: SummaryKind): string {
  const p = state.player;
  const s = state.stats;
  const anc = ANCESTRY_MAP[p.ancestryId]?.name ?? p.ancestryId;
  const cls = CLASS_MAP[p.classId]?.name ?? p.classId;
  const companion = companionById(p.companionId);
  const mq = state.mainQuest;
  const crown =
    mq.stage >= 3
      ? 'reforged'
      : mq.stage === 2
        ? 'the Hollow Shard is still missing'
        : mq.stage === 1
          ? 'the Ember Shard is still missing'
          : 'not yet begun';
  const lines = [
    `Emberfall — ${kind === 'ending' ? 'The Crown Reforged' : 'Fell in battle'}`,
    `${p.name}, ${anc} ${cls} · Level ${p.level}`,
    `Companion: ${companion ? companion.name : 'no companion'}`,
    `Days on the road: ${state.day} · World seed: ${state.world.seed}`,
    `Battles won: ${s.battlesWon} · Foes slain: ${s.enemiesSlain}`,
    `Sites cleared: ${s.sitesCleared} · Jobs done: ${s.questsCompleted}`,
    `Gold earned: ${s.goldEarned} · Times fallen: ${s.deaths}`,
    `The Sundered Crown: ${crown}`,
  ];
  if (mq.stage >= 3) {
    const ep = epilogueInfo(state);
    lines.push(`Epilogue deeds: ${ep.doneCount} of ${ep.total}`);
  }
  return lines.join('\n');
}
