import type { BattleSetup, GameState, MainQuestState, Tile, World } from './types';
import { reachableLand } from './world';

export const MAIN_QUEST_SPIRE_NAME = 'The Ashen Spire';
export const MAIN_QUEST_THRONE_NAME = 'The Hollow Throne';

const SPIRE_DESC = 'A needle of scorched stone crowned by a pyre that never goes out. The Ashen Hierophant waits at the top, tending the Ember Shard of the Sundered Crown.';
const THRONE_DESC = 'A sunken court of black pillars and empty banners. The Hollow King sits here on a broken throne, guarding the Hollow Shard of the Sundered Crown.';

export interface MainQuestInfo {
  stage: number;
  chapter: string;
  title: string;
  description: string;
  objective: string;
  targetTileId: number | null;
  targetName: string;
  stepLabel: string;
  complete: boolean;
}

/** Put the two story sites on their chosen tiles. */
export function installStorySites(world: World, spireTileId: number, throneTileId: number): void {
  const spire = world.tiles[spireTileId];
  const throne = world.tiles[throneTileId];
  if (spire) spire.site = { type: 'tower', name: MAIN_QUEST_SPIRE_NAME, level: 9, desc: SPIRE_DESC };
  if (throne) throne.site = { type: 'ruin', name: MAIN_QUEST_THRONE_NAME, level: 10, desc: THRONE_DESC };
}

/** Choose two far, dangerous tiles (a tower for the spire and a ruin for the throne when possible). */
export function pickMainQuestTargets(
  world: World,
  cleared: Record<string, boolean>,
  quests: { targetTileId: number; claimed: boolean }[],
): { spireTileId: number; throneTileId: number } {
  const start = world.startTile;
  const dist = new Map(reachableLand(world, start).map((r) => [r.tile.id, r.dist]));
  const busyQuests = new Set(quests.filter((q) => !q.claimed).map((q) => q.targetTileId));
  const usable = (t: Tile) =>
    t.biome !== 'water' && t.id !== start && t.site?.type !== 'town' && t.site?.type !== 'waystone' && dist.has(t.id);
  const candidates = world.tiles.filter(usable);
  const score = (t: Tile) => {
    let s = t.danger * 4 + Math.min(12, dist.get(t.id) ?? 0);
    if (cleared[String(t.id)]) s -= 40;
    if (busyQuests.has(t.id)) s -= 25;
    return s;
  };
  const ordered = [...candidates].sort((a, b) => score(b) - score(a) || b.id - a.id);
  const pool = ordered.length ? ordered : world.tiles.filter((t) => t.biome !== 'water' && t.id !== start && t.site?.type !== 'town' && t.site?.type !== 'waystone');
  const fallbackPool = pool.length ? pool : world.tiles.filter((t) => t.biome !== 'water' && t.id !== start);
  const spire = fallbackPool.find((t) => t.site?.type === 'tower') ?? fallbackPool.find((t) => t.site) ?? fallbackPool[0] ?? world.tiles[start];
  const others = fallbackPool.filter((t) => t.id !== spire.id);
  const thronePool = others.length ? others : fallbackPool;
  const pickThrone = () => {
    const separate = thronePool.filter((t) => t.region !== spire.region);
    const ruins = thronePool.filter((t) => t.site?.type === 'ruin');
    const separateRuins = separate.filter((t) => t.site?.type === 'ruin');
    return separateRuins[0] ?? ruins[0] ?? separate.find((t) => t.site) ?? thronePool.find((t) => t.site) ?? thronePool[0] ?? spire;
  };
  return { spireTileId: spire.id, throneTileId: pickThrone().id };
}

/** Create or repair the main quest on a game state. Older saves get the quest from the start. */
export function ensureMainQuest(state: GameState): void {
  const mq = state.mainQuest as MainQuestState | undefined;
  const valid = (id: number) => {
    const t = state.world.tiles[id];
    return !!t && t.biome !== 'water' && t.site?.type !== 'town' && t.site?.type !== 'waystone';
  };
  if (mq && valid(mq.spireTileId) && valid(mq.throneTileId) && mq.spireTileId !== mq.throneTileId) {
    installStorySites(state.world, mq.spireTileId, mq.throneTileId);
    return;
  }
  const targets = pickMainQuestTargets(state.world, state.cleared, state.quests);
  installStorySites(state.world, targets.spireTileId, targets.throneTileId);
  state.mainQuest = { stage: 0, spireTileId: targets.spireTileId, throneTileId: targets.throneTileId, endingSeen: false };
}

export function mainQuestTargetTile(state: GameState): number | null {
  const mq = state.mainQuest;
  if (!mq) return null;
  if (mq.stage <= 0) return state.world.startTile;
  if (mq.stage === 1) return mq.spireTileId;
  if (mq.stage === 2) return mq.throneTileId;
  return null;
}

export function mainQuestInfo(state: GameState): MainQuestInfo {
  const mq = state.mainQuest;
  const stage = mq?.stage ?? 0;
  const startTile = state.world.tiles[state.world.startTile];
  const startName = startTile?.site?.name ?? 'Hearthglen';
  const spireName = state.world.tiles[mq?.spireTileId]?.site?.name ?? MAIN_QUEST_SPIRE_NAME;
  const throneName = state.world.tiles[mq?.throneTileId]?.site?.name ?? MAIN_QUEST_THRONE_NAME;
  if (stage <= 0) {
    return {
      stage: 0,
      chapter: 'CHAPTER I',
      title: 'The Sundered Crown',
      description: 'The old crown that bound the realm lies broken, and the roads have been uneasy ever since. Steward Marda Thorne keeps the oldest records of what was lost — and the oldest fears.',
      objective: `Speak with Steward Marda Thorne in ${startName}.`,
      targetTileId: state.world.startTile,
      targetName: startName,
      stepLabel: 'Step 1 of 3',
      complete: false,
    };
  }
  if (stage === 1) {
    return {
      stage: 1,
      chapter: 'CHAPTER II',
      title: 'The Ashen Shard',
      description: `${startName}'s steward names two keepers of the crown's shards. The first is the Ashen Hierophant, who tends a cold pyre at ${spireName} and calls the wound of the Sundering holy.`,
      objective: `Travel to ${spireName} and defeat the Ashen Hierophant.`,
      targetTileId: mq?.spireTileId ?? null,
      targetName: spireName,
      stepLabel: 'Step 2 of 3',
      complete: false,
    };
  }
  if (stage === 2) {
    return {
      stage: 2,
      chapter: 'CHAPTER III',
      title: 'The Hollow Crown',
      description: `The Ember Shard is yours. The second shard lies at ${throneName}, in the hands of the Hollow King — the monarch who broke the crown to keep it.`,
      objective: `Enter ${throneName} and defeat the Hollow King.`,
      targetTileId: mq?.throneTileId ?? null,
      targetName: throneName,
      stepLabel: 'Step 3 of 3',
      complete: false,
    };
  }
  return {
    stage: 3,
    chapter: 'EPILOGUE',
    title: 'The Crown Reforged',
    description: 'The two shards are one. The Sundered Crown is whole again, and the realm can begin to heal.',
    objective: 'The crown is reforged. The roads are yours to walk.',
    targetTileId: null,
    targetName: '',
    stepLabel: 'Complete',
    complete: true,
  };
}

/** The two story battles. Context.mainQuest lets battle resolution advance the chain. */
export function buildMainQuestBattle(state: GameState, kind: 'spire' | 'throne'): BattleSetup {
  const mq = state.mainQuest;
  if (kind === 'spire') {
    const tileId = mq.spireTileId;
    const tile = state.world.tiles[tileId];
    return {
      name: 'The Ashen Hierophant',
      subtitle: 'The first priest to mistake a wound for a god. The Ember Shard burns in his hands.',
      enemies: [{ id: 'ashen_hierophant' }, { id: 'cult_acolyte' }],
      context: {
        tileId,
        source: 'site',
        siteKey: String(tileId),
        siteName: tile.site?.name ?? MAIN_QUEST_SPIRE_NAME,
        bonusXp: 160,
        bonusGold: 90,
        lootTier: 5,
        boss: true,
        fleeable: true,
        mainQuest: 'spire',
      },
    };
  }
  const tileId = mq.throneTileId;
  const tile = state.world.tiles[tileId];
  return {
    name: 'The Hollow King',
    subtitle: 'He sundered the crown to keep it. The crown has been keeping him ever since.',
    enemies: [{ id: 'hollow_king' }, { id: 'barrow_knight' }],
    context: {
      tileId,
      source: 'site',
      siteKey: String(tileId),
      siteName: tile.site?.name ?? MAIN_QUEST_THRONE_NAME,
      bonusXp: 240,
      bonusGold: 140,
      lootTier: 5,
      boss: true,
      fleeable: false,
      mainQuest: 'throne',
    },
  };
}
