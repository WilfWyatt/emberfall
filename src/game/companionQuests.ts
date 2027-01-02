import { COMPANION_ERRAND_ROADS, companionById } from './companions';
import { ENEMIES } from './enemies';
import { ITEMS, QUEST_ITEMS } from './items';
import { hashString, mulberry32, reachableLand } from './world';
import type { GameState, Quest, Tile } from './types';

export const COMPANION_ERRAND_PREFIX = 'cq_';

export function companionErrandOfferId(companionId: string): string {
  return `${COMPANION_ERRAND_PREFIX}${companionId}`;
}

/** Roads, camps and won battles shared with a companion. */
export function companionRoads(state: GameState, companionId: string): number {
  return state.player.companionRoads?.[companionId] ?? 0;
}

export function isCompanionUpgraded(state: GameState, companionId: string): boolean {
  return (state.player.upgradedCompanions ?? []).includes(companionId);
}

/** The companion's personal request is still open in the Journal. */
export function companionErrandQuest(state: GameState, companionId: string): Quest | undefined {
  return state.quests.find((q) => q.companionId === companionId && !q.claimed);
}

export function companionErrandUnlocked(state: GameState, companionId: string): boolean {
  if (!companionById(companionId)) return false;
  if (isCompanionUpgraded(state, companionId)) return false;
  return companionRoads(state, companionId) >= COMPANION_ERRAND_ROADS;
}

/**
 * Build the personal request for a companion, using the normal job system.
 * The target is picked from reachable land near the player's current town.
 * Returns null when no suitable target exists on the map.
 */
export function buildCompanionErrand(state: GameState, companionId: string): Quest | null {
  const def = companionById(companionId);
  if (!def) return null;
  const world = state.world;
  const mq = state.mainQuest;
  const storyTiles = new Set<number>();
  if (mq) {
    storyTiles.add(mq.spireTileId);
    storyTiles.add(mq.throneTileId);
  }
  const reach = reachableLand(world, state.tileId).filter(({ tile }) =>
    tile.biome !== 'water' && tile.site?.type !== 'town' && !storyTiles.has(tile.id),
  );
  if (!reach.length) return null;
  const rng = mulberry32(hashString(`${world.seed}:${companionId}:errand`));
  const pickNear = (pool: { tile: Tile; dist: number }[]) => {
    const sorted = [...pool].sort((a, b) => a.dist - b.dist);
    const window = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.65)));
    return window[Math.floor(rng() * window.length) % window.length];
  };
  const errand = def.errand;
  const offerId = companionErrandOfferId(companionId);
  const base = {
    id: offerId,
    offerId,
    title: errand.title,
    giver: def.name,
    targetCount: 1,
    progress: 0,
    rewardGold: 0,
    rewardItem: def.keepsake,
    accepted: false,
    objectiveMet: false,
    claimed: false,
    companionId,
  };

  if (errand.kind === 'purge') {
    const openSites = reach.filter(({ tile }) =>
      !!tile.site && !state.cleared[String(tile.id)] && ['lair', 'ruin', 'tower', 'mine'].includes(tile.site.type),
    );
    const preferred = openSites.filter(({ tile }) => !!tile.site && !!errand.siteTypes?.includes(tile.site.type));
    const sites = preferred.length ? preferred : openSites;
    if (!sites.length) return null;
    const pick = pickNear(sites);
    const site = pick.tile.site!;
    return {
      ...base,
      kind: 'purge',
      description: `${errand.ask} ${def.name} has marked ${pick.tile.name} on your map.`,
      targetTileId: pick.tile.id,
      targetName: pick.tile.name,
      siteName: site.name,
      rewardXp: 60 + pick.tile.danger * 30,
    };
  }

  const farReach = reach.filter(({ tile, dist }) => dist >= 2 && dist <= 12 && tile.site?.type !== 'waystone');
  const tiles = farReach.length ? farReach : reach;

  if (errand.kind === 'hunt') {
    const quarry = errand.enemyId ? ENEMIES[errand.enemyId] : null;
    if (!quarry) return null;
    const pick = pickNear(tiles);
    return {
      ...base,
      kind: 'hunt',
      description: `${errand.ask} ${quarry.name} was last seen near ${pick.tile.name}, marked on your map.`,
      targetTileId: pick.tile.id,
      targetName: pick.tile.name,
      enemyId: quarry.id,
      rewardXp: 70 + pick.tile.danger * 28,
    };
  }

  // Relic request: pick a relic that no other job, pack or accepted request holds.
  const usedRelics = new Set<string>();
  for (const inv of state.player.inventory) {
    if (ITEMS[inv.id]?.kind === 'quest' && inv.qty > 0) usedRelics.add(inv.id);
  }
  for (const q of state.quests) {
    if (q.relicItemId) usedRelics.add(q.relicItemId);
  }
  const relics = QUEST_ITEMS.filter((r) => !usedRelics.has(r.id));
  if (!relics.length) return null;
  const relic = relics[Math.floor(rng() * relics.length) % relics.length];
  const pick = pickNear(tiles);
  return {
    ...base,
    kind: 'relic',
    description: `${errand.ask} ${relic.name} lies lost near ${pick.tile.name}, marked on your map.`,
    targetTileId: pick.tile.id,
    targetName: pick.tile.name,
    relicItemId: relic.id,
    rewardXp: 60 + pick.tile.danger * 28,
  };
}
