import { ITEMS, QUEST_ITEMS } from './items';
import { huntCandidates } from './enemies';
import { getCrownHuntOffers } from './epilogue';
import { hashString, mulberry32, reachableLand } from './world';
import type { GameState, Quest, Tile } from './types';

const pick = <T,>(rng: () => number, arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];

/**
 * Three deterministic rumor-board offers for a town. They change every 4 days.
 * Offers already accepted are filtered out.
 */
export function getTownOffers(state: GameState, townTileId: number): Quest[] {
  const world = state.world;
  const townTile = world.tiles[townTileId];
  const townSite = townTile.site;
  if (!townSite || townSite.type !== 'town' || !townSite.town) return [];
  const week = Math.floor((state.day - 1) / 4);
  const rng = mulberry32(hashString(`${world.seed}:${townTileId}:${week}:quests`));
  const giver = `${townSite.town.steward} of ${townSite.name}`;
  const reachable = reachableLand(world, townTileId).filter((r) => r.tile.id !== townTileId && r.dist >= 2 && r.dist <= 11 && r.tile.site?.type !== 'town');
  if (!reachable.length) return getCrownHuntOffers(state, townTileId);

  const cleared = state.cleared;
  const usedTiles = new Set<number>();
  const usedRelics = new Set<string>();
  // Don't offer relics the player already carries or is already hunting.
  for (const inv of state.player.inventory) {
    if (ITEMS[inv.id]?.kind === 'quest' && inv.qty > 0) usedRelics.add(inv.id);
  }
  for (const q of state.quests) {
    if (q.kind === 'relic' && q.relicItemId && !q.claimed) usedRelics.add(q.relicItemId);
  }

  const purgeCandidates = () =>
    reachable.filter(({ tile }) => {
      if (!tile.site) return false;
      if (!['lair', 'ruin', 'tower'].includes(tile.site.type)) return false;
      return !cleared[String(tile.id)];
    });
  const relicCandidates = () =>
    reachable.filter(({ tile }) => {
      if (tile.site && tile.site.type === 'town') return false;
      return true;
    });

  const pickUnused = (pool: { tile: Tile; dist: number }[], allowReuse: boolean): Tile | null => {
    let list = pool.filter((p) => !usedTiles.has(p.tile.id));
    if (!list.length && allowReuse) list = pool;
    if (!list.length) return null;
    // Prefer nearer jobs, but keep some variety.
    const sorted = [...list].sort((a, b) => a.dist - b.dist);
    const window = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.65)));
    return pick(rng, window).tile;
  };

  const offers: Quest[] = [];
  for (let i = 0; i < 3; i++) {
    const offerId = `q_${townTileId}_${week}_${i}`;
    if (state.acceptedOfferIds.includes(offerId)) continue;
    const kindRoll = rng();
    let kind: 'hunt' | 'purge' | 'relic' = kindRoll < 0.45 ? 'hunt' : kindRoll < 0.78 ? 'purge' : 'relic';
    if (kind === 'purge' && purgeCandidates().length === 0) kind = 'hunt';
    if (kind === 'relic' && (relicCandidates().length === 0 || QUEST_ITEMS.filter((q) => !usedRelics.has(q.id)).length === 0)) kind = 'hunt';

    if (kind === 'hunt') {
      let tile = pickUnused(reachable, i > 0 || offers.length > 0) ?? reachable[0].tile;
      if (usedTiles.has(tile.id) && offers.length) {
        // Avoid duplicate targets when possible, and use the spare tile when one exists.
        const alt = reachable.find((r) => !usedTiles.has(r.tile.id));
        if (alt) tile = alt.tile;
      }
      usedTiles.add(tile.id);
      const candidates = huntCandidates(tile.danger, tile.biome);
      const def = pick(rng, candidates);
      const gold = 24 + tile.danger * 20 + Math.floor(rng() * 12);
      const xp = 45 + tile.danger * 34 + Math.floor(rng() * 10);
      const rewardItem = rng() < 0.55 ? (tile.danger >= 3 ? 'potion_greater' : 'potion_minor') : undefined;
      offers.push({
        id: offerId, offerId, kind, title: `Wanted: ${def.name}`, description: `A ${def.name.toLowerCase()} has been preying on travelers near ${tile.name}. Track it down and end the threat. Reward is paid on proof of the kill.`,
        giver, targetTileId: tile.id, targetName: tile.name, enemyId: def.id, targetCount: 1, progress: 0, rewardGold: gold, rewardXp: xp, rewardItem, accepted: false, objectiveMet: false, claimed: false,
      });
    } else if (kind === 'purge') {
      const pool = purgeCandidates();
      const tile = pickUnused(pool, false) ?? pick(rng, pool).tile;
      usedTiles.add(tile.id);
      const site = tile.site!;
      const gold = 34 + tile.danger * 22 + Math.floor(rng() * 14);
      const xp = 55 + tile.danger * 38 + Math.floor(rng() * 12);
      const rewardItem = rng() < 0.5 ? (tile.danger >= 3 ? 'potion_greater' : 'potion_minor') : undefined;
      offers.push({
        id: offerId, offerId, kind, title: `Clear ${site.name}`, description: `The ${site.type} at ${tile.name} has grown bold, and the roads nearby are poorer for it. Go in, break what nests there, and come back with the job done.`,
        giver, targetTileId: tile.id, targetName: tile.name, siteName: site.name, targetCount: 1, progress: 0, rewardGold: gold, rewardXp: xp, rewardItem, accepted: false, objectiveMet: false, claimed: false,
      });
    } else {
      const pool = relicCandidates();
      const tile = pickUnused(pool, false) ?? pick(rng, pool).tile;
      usedTiles.add(tile.id);
      const availableRelics = QUEST_ITEMS.filter((q) => !usedRelics.has(q.id));
      const relic = pick(rng, availableRelics);
      usedRelics.add(relic.id);
      const gold = 30 + tile.danger * 20 + Math.floor(rng() * 12);
      const xp = 50 + tile.danger * 36 + Math.floor(rng() * 10);
      const rewardItem = rng() < 0.5 ? (tile.danger >= 3 ? 'potion_greater' : 'potion_minor') : undefined;
      offers.push({
        id: offerId, offerId, kind, title: `Recover the ${relic.name}`, description: `${relic.name} was lost near ${tile.name}. ${relic.description} Find it and bring it back — the reward is good, and the owner is impatient.`,
        giver, targetTileId: tile.id, targetName: tile.name, relicItemId: relic.id, targetCount: 1, progress: 0, rewardGold: gold, rewardXp: xp, rewardItem, accepted: false, objectiveMet: false, claimed: false,
      });
    }
  }
  // After the ending, Hearthglen adds Marda Thorne's three Crown's Hunts ahead of the usual notices.
  return [...getCrownHuntOffers(state, townTileId), ...offers];
}

export function questLabel(q: Pick<Quest, 'kind' | 'epilogue'>): string {
  return q.epilogue ? "Crown's Hunt" : questKindLabel(q.kind);
}

export function questKindLabel(kind: Quest['kind']): string {
  switch (kind) {
    case 'hunt': return 'Monster Hunt';
    case 'purge': return 'Site Purge';
    case 'relic': return 'Relic Recovery';
  }
}

export function questTargetHint(q: Quest, currentTileId: number): string {
  if (currentTileId === q.targetTileId) return 'You are at the right place.';
  return `Target: ${q.targetName}`;
}
