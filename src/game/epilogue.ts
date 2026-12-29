import type { BattleSetup, EpilogueState, GameState, Quest, Tile } from './types';
import { reachableLand } from './world';
import { MAIN_QUEST_SPIRE_NAME, MAIN_QUEST_THRONE_NAME } from './mainQuest';

/** Trinket and gold paid when the whole vigil is done. */
export const CROWN_REWARD_ITEM = 't_crown_whole';
export const CROWN_REWARD_GOLD = 300;

export function defaultEpilogue(): EpilogueState {
  return { spireCleared: false, throneCleared: false, crownClaimed: false };
}

/** Add the epilogue fields to older saves, or repair them when they are damaged. */
export function ensureEpilogue(state: GameState): void {
  const ep = state.epilogue as Partial<EpilogueState> | undefined;
  state.epilogue = {
    spireCleared: typeof ep?.spireCleared === 'boolean' ? ep.spireCleared : false,
    throneCleared: typeof ep?.throneCleared === 'boolean' ? ep.throneCleared : false,
    crownClaimed: typeof ep?.crownClaimed === 'boolean' ? ep.crownClaimed : false,
  };
}

interface CrownHuntDef {
  offerId: string;
  enemyId: string;
  title: string;
  ask: string;
  battleName: string;
  subtitle: string;
  enemies: { id: string; elite?: boolean }[];
  rewardGold: number;
  rewardXp: number;
  rewardItem: string;
}

/** The three high-danger hunts Marda Thorne posts after the ending. */
export const CROWN_HUNTS: CrownHuntDef[] = [
  {
    offerId: 'crown_hunt_drake',
    enemyId: 'young_shadow_drake',
    title: 'The Shadow Drake',
    ask: 'The young shadow drake has taken a whole valley for its own. Shepherds count their flocks by what is left.',
    battleName: "Crown's Hunt: The Shadow Drake",
    subtitle: 'Older than the crown, and not glad to see it whole.',
    enemies: [{ id: 'young_shadow_drake' }, { id: 'dusk_wraith', elite: true }],
    rewardGold: 280,
    rewardXp: 420,
    rewardItem: 'potion_supreme',
  },
  {
    offerId: 'crown_hunt_colossus',
    enemyId: 'bone_colossus',
    title: 'The Bone Colossus',
    ask: 'A bone colossus has walked out of the barrows, and the dead are following it.',
    battleName: "Crown's Hunt: The Bone Colossus",
    subtitle: 'Hundreds of soldiers, one grudge, and a new crown to hate.',
    enemies: [{ id: 'bone_colossus', elite: true }, { id: 'barrow_knight', elite: true }],
    rewardGold: 250,
    rewardXp: 380,
    rewardItem: 'potion_supreme',
  },
  {
    offerId: 'crown_hunt_caller',
    enemyId: 'storm_caller',
    title: 'The Storm Caller',
    ask: 'A storm caller is burning the high roads black. No cart will roll while it stands.',
    battleName: "Crown's Hunt: The Storm Caller",
    subtitle: 'It calls the thunder down like a dog to heel.',
    enemies: [{ id: 'storm_caller', elite: true }, { id: 'cliff_wyvern', elite: true }],
    rewardGold: 300,
    rewardXp: 440,
    rewardItem: 'potion_supreme',
  },
];

/** Three far, dangerous, reachable tiles, one per region where the map allows it. */
function huntTiles(state: GameState): Tile[] {
  const world = state.world;
  const mq = state.mainQuest;
  const usable = (t: Tile) =>
    t.biome !== 'water' && t.id !== world.startTile && t.site?.type !== 'town' && t.site?.type !== 'waystone' &&
    t.id !== mq?.spireTileId && t.id !== mq?.throneTileId;
  const reachable = reachableLand(world, world.startTile).map((r) => r.tile).filter(usable);
  const pool = reachable.length >= CROWN_HUNTS.length ? reachable : world.tiles.filter(usable);
  const ordered = [...pool].sort((a, b) => b.danger - a.danger || a.id - b.id);
  const picks: Tile[] = [];
  for (const t of ordered) {
    if (picks.length >= CROWN_HUNTS.length) break;
    if (picks.some((p) => p.region === t.region)) continue;
    picks.push(t);
  }
  for (const t of ordered) {
    if (picks.length >= CROWN_HUNTS.length) break;
    if (!picks.includes(t)) picks.push(t);
  }
  return picks;
}

/** Crown's Hunts are posted only on the Hearthglen board, and only after the ending. */
export function getCrownHuntOffers(state: GameState, townTileId: number): Quest[] {
  const mq = state.mainQuest;
  if (!mq || mq.stage < 3 || townTileId !== state.world.startTile) return [];
  const townTile = state.world.tiles[townTileId];
  if (townTile?.site?.type !== 'town' || !townTile.site.town) return [];
  const giver = `${townTile.site.town.steward} of ${townTile.site.name}`;
  const tiles = huntTiles(state);
  const offers: Quest[] = [];
  CROWN_HUNTS.forEach((hunt, i) => {
    if (state.acceptedOfferIds.includes(hunt.offerId)) return;
    const tile = tiles[i];
    if (!tile) return;
    offers.push({
      id: hunt.offerId,
      offerId: hunt.offerId,
      kind: 'hunt',
      title: `Crown's Hunt: ${hunt.title}`,
      description: `One last service for the reforged crown. ${hunt.ask} ${giver} has marked ${tile.name} on your map. Track it there and end it.`,
      giver,
      targetTileId: tile.id,
      targetName: tile.name,
      enemyId: hunt.enemyId,
      targetCount: 1,
      progress: 0,
      rewardGold: hunt.rewardGold,
      rewardXp: hunt.rewardXp,
      rewardItem: hunt.rewardItem,
      accepted: false,
      objectiveMet: false,
      claimed: false,
      epilogue: true,
    });
  });
  return offers;
}

/** Battle for a Crown's Hunt. Each hunt is a small elite group. */
export function buildCrownHuntBattle(state: GameState, quest: Quest): BattleSetup | null {
  const hunt = CROWN_HUNTS.find((h) => h.offerId === quest.offerId || h.offerId === quest.id);
  if (!hunt) return null;
  const tile = state.world.tiles[state.tileId];
  return {
    name: hunt.battleName,
    subtitle: hunt.subtitle,
    enemies: hunt.enemies.map((e) => ({ ...e })),
    context: {
      tileId: state.tileId,
      source: 'hunt',
      huntQuestId: quest.id,
      enemyIdForQuest: hunt.enemyId,
      bonusXp: 180,
      bonusGold: 160,
      lootTier: tile.danger,
      siteName: quest.targetName,
      fleeable: true,
    },
  };
}

/** The two harder rematch battles at the story sites. */
export function buildEchoBattle(state: GameState, kind: 'spire' | 'throne'): BattleSetup {
  const mq = state.mainQuest;
  if (kind === 'spire') {
    const tileId = mq.spireTileId;
    const tile = state.world.tiles[tileId];
    return {
      name: 'The Second Pyre',
      subtitle: 'An echo of the Ashen Hierophant has rekindled on the cold pyre, and two of the faithful feed it their lives.',
      enemies: [{ id: 'ashen_hierophant' }, { id: 'flame_priest', elite: true }, { id: 'cult_acolyte', elite: true }],
      context: {
        tileId,
        source: 'site',
        siteKey: String(tileId),
        siteName: tile.site?.name ?? MAIN_QUEST_SPIRE_NAME,
        bonusXp: 260,
        bonusGold: 320,
        lootTier: 5,
        boss: true,
        fleeable: true,
        mainQuest: 'spire_echo',
      },
    };
  }
  const tileId = mq.throneTileId;
  const tile = state.world.tiles[tileId];
  return {
    name: 'The Second Throne',
    subtitle: 'The Hollow King\'s shadow has gathered itself on the broken throne, and the barrow dead kneel to it again.',
    enemies: [{ id: 'hollow_king' }, { id: 'dusk_wraith', elite: true }, { id: 'barrow_knight', elite: true }],
    context: {
      tileId,
      source: 'site',
      siteKey: String(tileId),
      siteName: tile.site?.name ?? MAIN_QUEST_THRONE_NAME,
      bonusXp: 360,
      bonusGold: 420,
      lootTier: 5,
      boss: true,
      fleeable: false,
      mainQuest: 'throne_echo',
    },
  };
}

export interface EpilogueGoal {
  id: string;
  kind: 'rematch' | 'hunt';
  title: string;
  detail: string;
  targetTileId: number;
  targetName: string;
  /** The player stands on the tile where the next step happens. */
  atTarget: boolean;
  done: boolean;
  /** A Crown's Hunt that is still waiting on the Hearthglen board. */
  posted: boolean;
}

export interface EpilogueInfo {
  active: boolean;
  goals: EpilogueGoal[];
  doneCount: number;
  total: number;
  complete: boolean;
  crownClaimed: boolean;
}

/** The five post-ending deeds: two echoes and three Crown's Hunts. */
export function epilogueInfo(state: GameState): EpilogueInfo {
  const mq = state.mainQuest;
  const total = CROWN_HUNTS.length + 2;
  if (!mq || mq.stage < 3) {
    return { active: false, goals: [], doneCount: 0, total, complete: false, crownClaimed: false };
  }
  const ep = state.epilogue ?? defaultEpilogue();
  const goals: EpilogueGoal[] = [];

  const spireTile = state.world.tiles[mq.spireTileId];
  const spireName = spireTile?.site?.name ?? MAIN_QUEST_SPIRE_NAME;
  goals.push({
    id: 'spire',
    kind: 'rematch',
    title: 'The Second Pyre',
    detail: `An echo of the Ashen Hierophant has rekindled at ${spireName}. Put it out.`,
    targetTileId: mq.spireTileId,
    targetName: spireName,
    atTarget: state.tileId === mq.spireTileId,
    done: !!ep.spireCleared,
    posted: false,
  });

  const throneTile = state.world.tiles[mq.throneTileId];
  const throneName = throneTile?.site?.name ?? MAIN_QUEST_THRONE_NAME;
  goals.push({
    id: 'throne',
    kind: 'rematch',
    title: 'The Second Throne',
    detail: `A shadow of the Hollow King sits again at ${throneName}. End it.`,
    targetTileId: mq.throneTileId,
    targetName: throneName,
    atTarget: state.tileId === mq.throneTileId,
    done: !!ep.throneCleared,
    posted: false,
  });

  const homeTile = state.world.tiles[state.world.startTile];
  const homeName = homeTile?.site?.name ?? 'Hearthglen';
  const tiles = huntTiles(state);
  CROWN_HUNTS.forEach((hunt, i) => {
    const q = state.quests.find((x) => x.epilogue && (x.offerId === hunt.offerId || x.id === hunt.offerId));
    const done = !!q?.objectiveMet;
    const targetTileId = q ? q.targetTileId : state.world.startTile;
    const targetName = q ? q.targetName : homeName;
    goals.push({
      id: hunt.offerId,
      kind: 'hunt',
      title: `Crown's Hunt: ${hunt.title}`,
      detail: q ? `Track the quarry at ${targetName}.` : `Take the notice from the ${homeName} town board.`,
      targetTileId,
      targetName,
      atTarget: state.tileId === targetTileId,
      done,
      posted: !q && !!tiles[i],
    });
  });

  const doneCount = goals.filter((g) => g.done).length;
  const complete = doneCount === goals.length;
  return { active: true, goals, doneCount, total: goals.length, complete, crownClaimed: !!ep.crownClaimed };
}

/** Map pins for the epilogue: the two story sites, and Hearthglen while hunts wait on its board. */
export function epiloguePins(state: GameState): { tileId: number; label: string }[] {
  const info = epilogueInfo(state);
  if (!info.active) return [];
  const pins: { tileId: number; label: string }[] = [];
  for (const g of info.goals) {
    if (g.done) continue;
    if (g.kind === 'rematch' || g.posted) {
      if (pins.some((p) => p.tileId === g.targetTileId)) continue;
      pins.push({
        tileId: g.targetTileId,
        label: g.kind === 'hunt' ? "Epilogue · Crown's Hunts: read the notices in Hearthglen" : `Epilogue · ${g.title}`,
      });
    }
  }
  return pins;
}
