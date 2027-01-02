import { ITEMS, QUEST_ITEMS } from './items';
import { huntCandidates } from './enemies';
import { getCrownHuntOffers } from './epilogue';
import { hashString, mulberry32, reachableLand } from './world';
import type { EnemyDef, GameState, Quest, Tile } from './types';

const pick = <T,>(rng: () => number, arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];

/** "A grey wolf", "An orc reaver", "A Weeping Idol" — with the right article. */
const capIndef = (name: string) => `${/^[aeiou]/i.test(name) ? 'An' : 'A'} ${name.toLowerCase()}`;

/**
 * Three deterministic rumor-board offers for a town. They change every 4 days.
 * Offers already accepted are filtered out, and a job once taken never returns:
 * the same creature is never offered at the same place again, a site purge is
 * not offered again once cleared, and a relic recovery uses each quest item once.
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
  const prefix = `q_${townTileId}_${week}_`;
  // Jobs taken from this board this week are hidden at the end. Leave them out of
  // the history below so that taking one notice does not re-roll the other notices.
  const history = state.quests.filter((q) => !q.offerId.startsWith(prefix));

  const huntKey = (enemyId: string, tileId: number) => `hunt:${enemyId}:${tileId}`;
  const purgeKey = (tileId: number) => `purge:${tileId}`;
  const relicKey = (relicId: string) => `relic:${relicId}`;

  const doneKeys = new Set<string>();
  const doneTiles = new Set<number>();
  const doneHuntEnemies = new Set<string>();
  // Don't offer relics the player carries, already took a job for, or handed over.
  const usedRelics = new Set<string>();
  for (const inv of state.player.inventory) {
    if (ITEMS[inv.id]?.kind === 'quest' && inv.qty > 0) usedRelics.add(inv.id);
  }
  for (const q of history) {
    doneTiles.add(q.targetTileId);
    if (q.kind === 'hunt' && q.enemyId) {
      doneKeys.add(huntKey(q.enemyId, q.targetTileId));
      doneHuntEnemies.add(q.enemyId);
    } else if (q.kind === 'purge') {
      doneKeys.add(purgeKey(q.targetTileId));
    } else if (q.kind === 'relic' && q.relicItemId) {
      doneKeys.add(relicKey(q.relicItemId));
      usedRelics.add(q.relicItemId);
    }
  }

  const usedTiles = new Set<number>();
  const boardKeys = new Set<string>();
  const boardHuntEnemies = new Set<string>();

  const keyOf = (q: Quest) => q.kind === 'hunt' ? huntKey(q.enemyId ?? '', q.targetTileId) : q.kind === 'purge' ? purgeKey(q.targetTileId) : relicKey(q.relicItemId ?? '');
  // Every job the player already took, this week's included. A finished or
  // active job is never offered again, even if a slot rolls a different notice.
  const takenKeys = new Set(state.quests.map(keyOf));

  /** Nearer jobs come up more often, but the board keeps some variety. */
  const pickNear = <T extends { dist: number }>(pool: T[]): T => {
    const sorted = [...pool].sort((a, b) => a.dist - b.dist);
    const window = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.65)));
    return pick(rng, window);
  };

  const pickHunt = (offerId: string): Quest | null => {
    let tiles = reachable.filter((r) => !usedTiles.has(r.tile.id) && !doneTiles.has(r.tile.id));
    if (!tiles.length) tiles = reachable.filter((r) => !usedTiles.has(r.tile.id));
    if (!tiles.length) tiles = reachable;
    const options: { tile: Tile; dist: number; def: EnemyDef }[] = [];
    // Prefer a creature that has not been hunted yet on a place with no past job.
    // Relax one condition at a time when the pool runs thin, but never offer the
    // exact same creature at the exact same place again.
    for (const [freshEnemy, freshTile] of [[true, true], [false, true], [true, false], [false, false]] as const) {
      for (const r of tiles) {
        if (freshTile && doneTiles.has(r.tile.id)) continue;
        for (const def of huntCandidates(r.tile.danger, r.tile.biome)) {
          const key = huntKey(def.id, r.tile.id);
          if (doneKeys.has(key) || boardKeys.has(key)) continue;
          if (freshEnemy && (doneHuntEnemies.has(def.id) || boardHuntEnemies.has(def.id))) continue;
          options.push({ tile: r.tile, dist: r.dist, def });
        }
      }
      if (options.length) break;
    }
    if (!options.length) return null;
    const choice = pickNear(options);
    const tile = choice.tile;
    const def = choice.def;
    usedTiles.add(tile.id);
    boardKeys.add(huntKey(def.id, tile.id));
    boardHuntEnemies.add(def.id);
    const gold = 24 + tile.danger * 20 + Math.floor(rng() * 12);
    const xp = 45 + tile.danger * 34 + Math.floor(rng() * 10);
    const rewardItem = rng() < 0.55 ? (tile.danger >= 3 ? 'potion_greater' : 'potion_minor') : undefined;
    const beast = capIndef(def.name);
    const title = pick(rng, [`Wanted: ${def.name}`, `Bounty: ${def.name}`, `Hunt: ${def.name}`]);
    const description = pick(rng, [
      `${beast} has been preying on travelers near ${tile.name}. Track it down and end the threat. Reward is paid on proof of the kill.`,
      `${beast} was seen near ${tile.name}, and the locals want it gone. Find its trail, finish it, and bring proof of the kill.`,
      `Livestock and tempers are both thin around ${tile.name}. ${beast} is to blame. Put it down and the purse is yours.`,
      `The road near ${tile.name} is no longer safe. ${beast} is the cause. Track it down and end the threat. Reward is paid on proof of the kill.`,
    ]);
    return {
      id: offerId, offerId, kind: 'hunt', title, description,
      giver, targetTileId: tile.id, targetName: tile.name, enemyId: def.id, targetCount: 1, progress: 0, rewardGold: gold, rewardXp: xp, rewardItem, accepted: false, objectiveMet: false, claimed: false,
    };
  };

  const pickPurge = (offerId: string): Quest | null => {
    const eligible = reachable.filter(({ tile }) => {
      if (!tile.site) return false;
      if (!['lair', 'ruin', 'tower'].includes(tile.site.type)) return false;
      if (cleared[String(tile.id)]) return false;
      if (doneKeys.has(purgeKey(tile.id))) return false;
      return true;
    });
    let tiles = eligible.filter((r) => !usedTiles.has(r.tile.id) && !doneTiles.has(r.tile.id));
    if (!tiles.length) tiles = eligible.filter((r) => !usedTiles.has(r.tile.id));
    if (!tiles.length) return null;
    const tile = pickNear(tiles).tile;
    const site = tile.site!;
    usedTiles.add(tile.id);
    boardKeys.add(purgeKey(tile.id));
    const gold = 34 + tile.danger * 22 + Math.floor(rng() * 14);
    const xp = 55 + tile.danger * 38 + Math.floor(rng() * 12);
    const rewardItem = rng() < 0.5 ? (tile.danger >= 3 ? 'potion_greater' : 'potion_minor') : undefined;
    const title = pick(rng, [`Clear ${site.name}`, `Drive them out of ${site.name}`, `Break the nest at ${site.name}`]);
    const description = pick(rng, [
      `The ${site.type} at ${tile.name} has grown bold, and the roads nearby are poorer for it. Go in, break what nests there, and come back with the job done.`,
      `Travelers now avoid the road past ${tile.name}, and the ${site.type} at ${tile.name} is why. Go in, break what nests there, and come back with the job done.`,
      `The ${site.type} at ${tile.name} is no longer empty, and the town wants quiet on that road again. Go in, break what nests there, and come back with the job done.`,
    ]);
    return {
      id: offerId, offerId, kind: 'purge', title, description,
      giver, targetTileId: tile.id, targetName: tile.name, siteName: site.name, targetCount: 1, progress: 0, rewardGold: gold, rewardXp: xp, rewardItem, accepted: false, objectiveMet: false, claimed: false,
    };
  };

  const pickRelic = (offerId: string): Quest | null => {
    const availableRelics = QUEST_ITEMS.filter((q) => !usedRelics.has(q.id));
    if (!availableRelics.length) return null;
    let tiles = reachable.filter((r) => !usedTiles.has(r.tile.id) && !doneTiles.has(r.tile.id));
    if (!tiles.length) tiles = reachable.filter((r) => !usedTiles.has(r.tile.id));
    if (!tiles.length) tiles = reachable;
    const tile = pickNear(tiles).tile;
    const relic = pick(rng, availableRelics);
    usedRelics.add(relic.id);
    usedTiles.add(tile.id);
    boardKeys.add(relicKey(relic.id));
    const gold = 30 + tile.danger * 20 + Math.floor(rng() * 12);
    const xp = 50 + tile.danger * 36 + Math.floor(rng() * 10);
    const rewardItem = rng() < 0.5 ? (tile.danger >= 3 ? 'potion_greater' : 'potion_minor') : undefined;
    const title = pick(rng, [`Recover the ${relic.name}`, `Fetch the ${relic.name}`, `Find the ${relic.name}`]);
    const description = pick(rng, [
      `${relic.name} was lost near ${tile.name}. ${relic.description} Find it and bring it back — the reward is good, and the owner is impatient.`,
      `The owner of ${relic.name} wants it back, and it was last seen near ${tile.name}. ${relic.description} Recover it and the reward is yours.`,
      `${capIndef(relic.name)} lies lost in the country near ${tile.name}. ${relic.description} Bring it back to ${giver} and the reward is yours.`,
    ]);
    return {
      id: offerId, offerId, kind: 'relic', title, description,
      giver, targetTileId: tile.id, targetName: tile.name, relicItemId: relic.id, targetCount: 1, progress: 0, rewardGold: gold, rewardXp: xp, rewardItem, accepted: false, objectiveMet: false, claimed: false,
    };
  };

  const offers: Quest[] = [];
  for (let i = 0; i < 3; i++) {
    const offerId = `${prefix}${i}`;
    const kindRoll = rng();
    const wanted: Quest['kind'] = kindRoll < 0.45 ? 'hunt' : kindRoll < 0.78 ? 'purge' : 'relic';
    const order: Quest['kind'][] = wanted === 'hunt' ? ['hunt', 'purge', 'relic'] : wanted === 'purge' ? ['purge', 'hunt', 'relic'] : ['relic', 'hunt', 'purge'];
    let quest: Quest | null = null;
    for (const kind of order) {
      quest = kind === 'hunt' ? pickHunt(offerId) : kind === 'purge' ? pickPurge(offerId) : pickRelic(offerId);
      if (quest) break;
    }
    if (quest && !takenKeys.has(keyOf(quest))) offers.push(quest);
  }
  // Offers taken from this board are hidden, but they were still rolled above,
  // so taking one notice does not change the other notices on the board.
  const open = offers.filter((q) => !state.acceptedOfferIds.includes(q.offerId));
  // After the ending, Hearthglen adds Marda Thorne's three Crown's Hunts ahead of the usual notices.
  return [...getCrownHuntOffers(state, townTileId), ...open];
}

export function questLabel(q: Pick<Quest, 'kind' | 'epilogue' | 'companionId'>): string {
  if (q.companionId) return 'Companion Quest';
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
