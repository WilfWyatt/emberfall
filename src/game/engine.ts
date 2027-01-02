import {
  ANCESTRY_MAP,
  BOONS,
  CLASS_MAP,
  LEVEL_CAP,
  STATUSES,
  WEATHERS,
  statMod,
} from './data';
import { ENEMIES, buildEncounter } from './enemies';
import { buildCampEvent, buildLairBattle, buildRoadEvent, buildSearchEvent, buildSiteEvent, type EventCtx } from './events';
import {
  CONSUMABLE_STOCK,
  ITEMS,
  RATION_PRICE,
  sellPrice,
} from './items';
import { derivePlayer, rollBoonChoices, rollDice, rollDie, unmetRequirements, xpToReach } from './rules';
import { buildMainQuestBattle, ensureMainQuest } from './mainQuest';
import {
  buildCrownHuntBattle,
  buildEchoBattle,
  CROWN_REWARD_GOLD,
  CROWN_REWARD_ITEM,
  defaultEpilogue,
  ensureEpilogue,
  epilogueInfo,
} from './epilogue';
import {
  battleAutoStep,
  battlePlayerAction,
  createBattle,
  playerCombatant,
  type PlayerAction,
} from './battle';
import { BIOME_INFO, advanceClock, findPath, generateWorld, getTile, isValidWorldSeed, randomWorldSeed, weatherForDay, weatherDef } from './world';
import { COMPANIONS, COMPANION_ERRAND_ROADS, COMPANION_GOLD_SHARE_PCT, companionById } from './companions';
import { DEFAULT_DIFFICULTY, DIFFICULTY_IDS, difficultyOf } from './difficulty';
import {
  buildCompanionErrand,
  companionErrandOfferId,
  companionErrandQuest,
  companionRoads,
  isCompanionUpgraded,
} from './companionQuests';
import { STAT_KEYS, STAT_NAMES } from './types';
import type {
  BattleSetup,
  DifficultyId,
  EventOutcome,
  GameEvent,
  GameState,
  GameStats,
  Player,
  Quest,
  Site,
  StatKey,
  Stats,
  Tile,
} from './types';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'emberfall_save_v1';

// ─── Small state helpers ─────────────────────────────────────────────────────
function clone<T>(value: T): T {
  return structuredClone(value);
}

let noticeCounter = 0;
function notify(state: GameState, text: string, tone: 'info' | 'good' | 'bad' = 'info') {
  noticeCounter += 1;
  state.notice = { id: Date.now() + noticeCounter, text, tone };
}

function addJournal(state: GameState, text: string, kind: GameState['journal'][number]['kind']) {
  state.journal.push({ day: state.day, text, kind });
  if (state.journal.length > 120) state.journal.splice(0, state.journal.length - 120);
}

function blockReason(state: GameState): string | null {
  if (state.battle) return 'Finish the battle first.';
  if (state.event) return 'Resolve the encounter first.';
  if (state.pendingBoonChoices || state.pendingLevelUps > 0) return 'Choose your new boon first.';
  return null;
}

function addItem(state: GameState, id: string, qty = 1) {
  if (qty <= 0) return;
  const row = state.player.inventory.find((r) => r.id === id);
  if (row) row.qty += qty;
  else state.player.inventory.push({ id, qty });
}

function removeItem(state: GameState, id: string, qty = 1): boolean {
  const row = state.player.inventory.find((r) => r.id === id);
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) state.player.inventory = state.player.inventory.filter((r) => r.id !== id);
  return true;
}

function itemCount(state: GameState, id: string): number {
  return state.player.inventory.find((r) => r.id === id)?.qty ?? 0;
}

function addTime(state: GameState, hours: number) {
  const prevDay = state.day;
  const next = advanceClock(state.day, state.hour, hours);
  state.day = next.day;
  state.hour = next.hour;
  if (state.day > prevDay) {
    state.weather = weatherForDay(state.world.seed, state.day, state.weather);
  }
}

function healPlayer(state: GameState, amount: number): number {
  const d = derivePlayer(state.player);
  const before = state.player.hp;
  state.player.hp = Math.max(1, Math.min(d.maxHp, state.player.hp + Math.round(amount)));
  return state.player.hp - before;
}

function restoreResource(state: GameState, amount: number): number {
  const d = derivePlayer(state.player);
  const before = state.player.resource;
  state.player.resource = Math.max(0, Math.min(d.maxResource, state.player.resource + Math.round(amount)));
  return state.player.resource - before;
}

function markVisited(state: GameState, tileId: number) {
  if (!state.visited.includes(tileId)) state.visited.push(tileId);
  if (!state.discovered.includes(tileId)) state.discovered.push(tileId);
  for (const n of neighborIds(state.world.width, state.world.height, tileId)) {
    const t = state.world.tiles[n];
    if (t.biome !== 'water' && !state.discovered.includes(n)) state.discovered.push(n);
  }
  state.stats.tilesVisited = state.visited.length;
}

function neighborIds(width: number, height: number, id: number): number[] {
  const x = id % width;
  const y = Math.floor(id / width);
  const out: number[] = [];
  if (x > 0) out.push(id - 1);
  if (x < width - 1) out.push(id + 1);
  if (y > 0) out.push(id - width);
  if (y < height - 1) out.push(id + width);
  return out;
}

/** Add XP and process any level gains. Boon choices are opened later, when nothing else is pending. */
function grantXp(state: GameState, amount: number) {
  if (amount <= 0) return;
  state.player.xp += amount;
  while (state.player.level < LEVEL_CAP && state.player.xp >= xpToReach(state.player.level + 1)) {
    const before = derivePlayer(state.player);
    state.player.level += 1;
    const after = derivePlayer(state.player);
    const hpGain = Math.max(0, after.maxHp - before.maxHp);
    const resGain = Math.max(0, after.maxResource - before.maxResource);
    state.player.hp = Math.min(after.maxHp, state.player.hp + hpGain);
    state.player.resource = Math.min(after.maxResource, state.player.resource + resGain);
    state.pendingLevelUps += 1;
    addJournal(state, `You have reached level ${state.player.level}.`, 'story');
  }
}

/** Open a boon choice if one is due and nothing else is blocking the screen. */
function settleLevelUps(state: GameState) {
  if (state.pendingLevelUps <= 0) {
    state.pendingBoonChoices = null;
    return;
  }
  if (state.battle || state.event) return;
  if (state.pendingBoonChoices) return;
  const newLevel = state.player.level - state.pendingLevelUps + 1;
  state.pendingBoonChoices = rollBoonChoices(state.player, newLevel);
  state.notice = null;
}

function applyBoon(state: GameState, boonId: string) {
  if (!state.pendingBoonChoices) return;
  const boon = state.pendingBoonChoices.find((b) => b.id === boonId);
  if (!boon) {
    notify(state, 'That boon is not on offer.', 'bad');
    return;
  }
  const before = derivePlayer(state.player);
  state.player.boons.push(boon.id);
  if (boon.stats) {
    for (const [k, v] of Object.entries(boon.stats)) {
      const key = k as keyof Stats;
      state.player.stats[key] += v as number;
    }
  }
  const after = derivePlayer(state.player);
  state.player.hp = Math.min(after.maxHp, state.player.hp + Math.max(0, after.maxHp - before.maxHp));
  state.player.resource = Math.min(after.maxResource, state.player.resource + Math.max(0, after.maxResource - before.maxResource));
  state.pendingLevelUps = Math.max(0, state.pendingLevelUps - 1);
  state.pendingBoonChoices = null;
  notify(state, `${boon.name} chosen.`, 'good');
  settleLevelUps(state);
}

// ─── Quests ──────────────────────────────────────────────────────────────────
function progressQuests(state: GameState, trigger: { siteTileId?: number; huntQuestId?: string; relicItemId?: string }) {
  for (const q of state.quests) {
    if (q.objectiveMet) continue;
    let done = false;
    if (q.kind === 'purge' && trigger.siteTileId !== undefined && q.targetTileId === trigger.siteTileId) done = true;
    if (q.kind === 'hunt' && trigger.huntQuestId && q.id === trigger.huntQuestId) done = true;
    if (q.kind === 'relic' && trigger.relicItemId && q.relicItemId === trigger.relicItemId) done = true;
    if (done) {
      q.progress = q.targetCount;
      q.objectiveMet = true;
      addJournal(state, `Objective complete: ${q.title}. Claim the reward in your Journal.`, 'quest');
      notify(state, `Objective complete: ${q.title}. Claim it in your Journal.`, 'good');
    }
  }
}

function acquireRelic(state: GameState, itemId: string) {
  addItem(state, itemId, 1);
  progressQuests(state, { relicItemId: itemId });
}

function clearSiteByTile(state: GameState, tileId: number) {
  const tile = state.world.tiles[tileId];
  if (!tile.site || tile.site.type === 'town') return;
  const key = String(tileId);
  if (state.cleared[key]) return;
  state.cleared[key] = true;
  state.stats.sitesCleared += 1;
  addJournal(state, `You clear ${tile.site.name}.`, 'discovery');
  progressQuests(state, { siteTileId: tileId });
}

/** Split earned gold with the active companion. Returns what the player keeps and the cut. */
function companionCut(state: GameState, amount: number): { kept: number; cut: number; by: string | null } {
  const def = companionById(state.player.companionId);
  if (!def || amount <= 0) return { kept: amount, cut: 0, by: null };
  const cut = Math.round((amount * COMPANION_GOLD_SHARE_PCT) / 100);
  if (cut <= 0) return { kept: amount, cut: 0, by: null };
  return { kept: amount - cut, cut, by: def.name.split(' ')[0] };
}

/** Count a shared road with the active companion and announce their personal request when it unlocks. */
function bumpCompanionRoads(state: GameState, amount: number) {
  const def = companionById(state.player.companionId);
  if (!def) return;
  const p = state.player;
  const roads = p.companionRoads ?? (p.companionRoads = {});
  const before = roads[def.id] ?? 0;
  const after = before + amount;
  roads[def.id] = after;
  if (before >= COMPANION_ERRAND_ROADS || after < COMPANION_ERRAND_ROADS) return;
  if (isCompanionUpgraded(state, def.id) || companionErrandQuest(state, def.id)) return;
  addJournal(state, `${def.name} has shared enough roads with you to ask a personal request. Visit the Companion tab in any town.`, 'story');
  notify(state, `${def.name} has a personal request for you. Visit the Companion tab in any town.`, 'good');
}

/** Add earned gold to the purse, with the companion's share removed. */
function earnGold(state: GameState, amount: number): { kept: number; cut: number; by: string | null } {
  const pay = companionCut(state, amount);
  state.player.gold += pay.kept;
  state.stats.goldEarned += pay.kept;
  return pay;
}

function claimQuest(state: GameState, questId: string) {
  const q = state.quests.find((x) => x.id === questId);
  if (!q) return;
  if (q.claimed) {
    notify(state, 'That reward has already been paid.', 'info');
    return;
  }
  if (!q.objectiveMet) {
    notify(state, 'That job is not finished yet.', 'bad');
    return;
  }
  if (q.kind === 'relic' && q.relicItemId) {
    if (!removeItem(state, q.relicItemId, 1)) {
      notify(state, 'You no longer carry the relic.', 'bad');
      return;
    }
  }
  if (q.companionId) {
    const comp = companionById(q.companionId);
    q.claimed = true;
    state.stats.questsCompleted += 1;
    if (q.rewardItem) addItem(state, q.rewardItem, 1);
    const ups = state.player.upgradedCompanions ?? (state.player.upgradedCompanions = []);
    if (comp && !ups.includes(comp.id)) ups.push(comp.id);
    const keepsakeName = q.rewardItem ? ITEMS[q.rewardItem]?.name ?? 'keepsake' : 'keepsake';
    if (comp) {
      addJournal(state, `Completed: ${q.title}. ${comp.name} gives you ${keepsakeName}, and their support action grows stronger: ${comp.upgrade.name}.`, 'story');
      notify(state, `${comp.name} gives you ${keepsakeName}. ${comp.support.name} is now upgraded.`, 'good');
    } else {
      addJournal(state, `Completed: ${q.title}.`, 'quest');
      notify(state, `Request complete: +${q.rewardXp} XP.`, 'good');
    }
    grantXp(state, q.rewardXp);
    settleLevelUps(state);
    return;
  }
  q.claimed = true;
  const pay = earnGold(state, q.rewardGold);
  state.stats.questsCompleted += 1;
  if (q.rewardItem) addItem(state, q.rewardItem, 1);
  const shareText = pay.cut > 0 ? ` (${pay.by} takes ${pay.cut})` : '';
  addJournal(state, `Completed: ${q.title}. Earned ${pay.kept} gold${shareText}${q.rewardItem ? ` and ${ITEMS[q.rewardItem].name}` : ''}.`, 'quest');
  notify(state, `Reward claimed: +${pay.kept} gold${shareText}, +${q.rewardXp} XP.`, 'good');
  grantXp(state, q.rewardXp);
  settleLevelUps(state);
}

function acceptQuest(state: GameState, offer: Quest) {
  if (!offer || !offer.offerId) return;
  if (state.acceptedOfferIds.includes(offer.offerId)) {
    notify(state, 'You have already taken that job.', 'bad');
    return;
  }
  state.acceptedOfferIds.push(offer.offerId);
  state.quests.push({ ...clone(offer), accepted: true, progress: 0, objectiveMet: false, claimed: false });
  addJournal(state, `Accepted: ${offer.title}. ${offer.description}`, 'quest');
  notify(state, `Quest accepted: ${offer.title}.`, 'good');
}

// ─── Events ──────────────────────────────────────────────────────────────────
function makeCtx(state: GameState, source: EventCtx['source']): EventCtx {
  return { state, tile: state.world.tiles[state.tileId], world: state.world, rng: Math.random, source };
}

function openEvent(state: GameState, event: GameEvent) {
  state.event = event;
  state.stats.eventsSeen += 1;
  state.autoTravel = false;
}

/** Apply an event outcome to the state. Returns short human-readable effect lines. */
function applyOutcome(state: GameState, outcome: EventOutcome, event: GameEvent): string[] {
  const effects: string[] = [];
  const player = state.player;
  const d = derivePlayer(player);

  if (outcome.gold) {
    const before = player.gold;
    player.gold = Math.max(0, player.gold + outcome.gold);
    const delta = player.gold - before;
    if (delta > 0) {
      const pay = companionCut(state, delta);
      player.gold -= pay.cut;
      state.stats.goldEarned += pay.kept;
      effects.push(pay.cut > 0 ? `+${pay.kept} gold (${pay.by} takes ${pay.cut})` : `+${delta} gold`);
    } else if (delta < 0) effects.push(`${delta} gold`);
  }
  if (outcome.hp) {
    const before = player.hp;
    player.hp = Math.max(1, Math.min(d.maxHp, player.hp + outcome.hp));
    const delta = player.hp - before;
    if (delta > 0) effects.push(`+${delta} HP`);
    else if (delta < 0) effects.push(`${delta} HP`);
  }
  if (outcome.hpPercent) {
    const before = player.hp;
    player.hp = Math.max(1, Math.min(d.maxHp, player.hp + Math.round(d.maxHp * outcome.hpPercent)));
    const delta = player.hp - before;
    if (delta > 0) effects.push(`+${delta} HP`);
    else if (delta < 0) effects.push(`${delta} HP`);
  }
  if (outcome.resource) {
    const before = player.resource;
    player.resource = Math.max(0, Math.min(d.maxResource, player.resource + outcome.resource));
    const delta = player.resource - before;
    if (delta > 0) effects.push(`+${delta} ${d.resourceLabel}`);
  }
  if (outcome.rations) {
    player.rations = Math.max(0, player.rations + outcome.rations);
    effects.push(outcome.rations > 0 ? `+${outcome.rations} rations` : `${outcome.rations} rations`);
  }
  if (outcome.blessings) {
    player.blessings += outcome.blessings;
    effects.push(`Blessed for your next battle`);
  }
  if (outcome.item) {
    const qty = outcome.itemQty ?? 1;
    addItem(state, outcome.item, qty);
    effects.push(`+${ITEMS[outcome.item]?.name ?? outcome.item}${qty > 1 ? ` ×${qty}` : ''}`);
  }
  if (outcome.xp) {
    const xpPct = companionById(player.companionId)?.eventXpPct ?? 0;
    const xpGain = Math.round(outcome.xp * (1 + xpPct / 100));
    grantXp(state, xpGain);
    effects.push(`+${xpGain} XP`);
    if (state.pendingLevelUps > 0) effects.push('Level up!');
  }
  if (outcome.sanctuary) {
    state.sanctuaryTileId = event.tileId;
    const site = state.world.tiles[event.tileId].site;
    if (site?.type === 'waystone' && !state.waystones.includes(event.tileId)) state.waystones.push(event.tileId);
    addJournal(state, `${site?.name ?? 'This place'} is now your sanctuary.`, 'discovery');
    effects.push(site?.type === 'waystone' ? 'Waystone bound · new sanctuary' : 'Sanctuary bound');
  }
  if (outcome.battle) {
    state.event!.pendingBattle = outcome.battle;
    effects.push('A battle begins');
  }
  if (outcome.relicItemId) {
    acquireRelic(state, outcome.relicItemId);
    effects.push(`+${ITEMS[outcome.relicItemId]?.name ?? 'relic'}`);
  }
  if (outcome.clearSite) {
    clearSiteByTile(state, event.tileId);
  }
  return effects;
}

function buildEventResult(state: GameState, event: GameEvent, outcome: EventOutcome): EventChoiceResultInternal {
  const effects = applyOutcome(state, outcome, event);
  return { text: outcome.text, tone: outcome.tone ?? 'neutral', effects };
}

interface EventChoiceResultInternal {
  text: string;
  tone: 'good' | 'bad' | 'neutral' | 'mystic' | 'danger';
  check?: { stat: StatKey; roll: number; mod: number; dc: number; success: boolean };
  effects: string[];
}

// ─── Battles: starting, syncing, resolving ───────────────────────────────────
function startBattle(state: GameState, setup: BattleSetup) {
  const tile = getTile(state.world, state.tileId);
  const b = createBattle(setup, state.player, tile.biome, Math.random, difficultyOf(state).enemyHpMult);
  if (state.player.blessings > 0) state.player.blessings -= 1;
  state.battle = b;
  state.event = null;
  state.autoTravel = false;
  state.pendingBoonChoices = null;
}

function syncBattleToPlayer(state: GameState) {
  const b = state.battle;
  if (!b) return;
  const pc = playerCombatant(b);
  if (!pc) return;
  if (b.phase === 'active' || b.phase === 'won') {
    state.player.hp = Math.max(1, Math.min(pc.maxHp, pc.hp));
    if (pc.resource) state.player.resource = Math.max(0, Math.min(pc.resource.max, pc.resource.value));
  }
}

function handleBattleResolution(state: GameState) {
  const b = state.battle;
  if (!b) return;
  const totalCrits = b.crits ?? 0;
  const countedCrits = b.critsApplied ?? 0;
  if (totalCrits > countedCrits) {
    state.stats.crits += totalCrits - countedCrits;
    b.critsApplied = totalCrits;
  }
  if (b.phase === 'active') {
    syncBattleToPlayer(state);
    return;
  }
  if (b.phase === 'won') {
    if (b.rewardsApplied) return;
    b.rewardsApplied = true;
    syncBattleToPlayer(state);
    const rw = b.rewards ?? { xp: 0, gold: 0, items: [] };
    const pay = earnGold(state, rw.gold);
    if (pay.cut > 0) {
      rw.gold = pay.kept;
      rw.companionCut = pay.cut;
      if (pay.by) rw.companionName = pay.by;
    }
    for (const it of rw.items) addItem(state, it.id, it.qty);
    if (rw.xp > 0) grantXp(state, rw.xp);
    state.stats.battlesWon += 1;
    state.stats.enemiesSlain += b.enemyCount;
    const ctx = b.context;
    const tile = state.world.tiles[ctx.tileId];
    if (ctx.siteKey !== undefined) clearSiteByTile(state, Number(ctx.siteKey));
    if (ctx.huntQuestId) progressQuests(state, { huntQuestId: ctx.huntQuestId });
    if (ctx.questItemOnWin) {
      acquireRelic(state, ctx.questItemOnWin);
      addJournal(state, `You recover the ${ITEMS[ctx.questItemOnWin]?.name ?? 'relic'}.`, 'quest');
    }
    const lootText = rw.items.length ? ` Loot: ${rw.items.map((i) => `${ITEMS[i.id]?.name ?? i.id}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(', ')}.` : '';
    addJournal(state, `You win the fight at ${ctx.siteName ?? tile.name}. +${rw.xp} XP, +${pay.kept} gold${pay.cut > 0 ? ` (${pay.by} takes ${pay.cut})` : ''}.${lootText}`, 'battle');
    bumpCompanionRoads(state, 1);
    if (ctx.mainQuest && state.mainQuest) {
      if (ctx.mainQuest === 'spire' && state.mainQuest.stage === 1) {
        state.mainQuest.stage = 2;
        const throneName = state.world.tiles[state.mainQuest.throneTileId]?.site?.name ?? 'The Hollow Throne';
        addJournal(state, `The Ashen Hierophant crumbles to ash. You lift the Ember Shard from the cold pyre. The Hollow Shard lies at ${throneName}, held by the Hollow King.`, 'story');
        notify(state, 'The Ember Shard is yours. The Hollow Throne is now marked on your map.', 'good');
      } else if (ctx.mainQuest === 'throne' && state.mainQuest.stage === 2) {
        state.mainQuest.stage = 3;
        state.mainQuest.endingSeen = false;
        addJournal(state, 'The Hollow King falls from his throne. Ember and Hollow meet in your hands, and the Sundered Crown is whole again. The realm has its crown back — and you have a story to carry home.', 'story');
      } else if (ctx.mainQuest === 'spire_echo') {
        if (!state.epilogue.spireCleared) {
          state.epilogue.spireCleared = true;
          addJournal(state, `The echo at ${ctx.siteName ?? tile.site?.name ?? 'the spire'} breaks apart, and the pyre goes cold for good. The Second Pyre is done.`, 'story');
          notify(state, 'The Second Pyre is out. One echo is laid to rest.', 'good');
        }
      } else if (ctx.mainQuest === 'throne_echo') {
        if (!state.epilogue.throneCleared) {
          state.epilogue.throneCleared = true;
          addJournal(state, 'The shadow on the throne scatters like ash on the wind. The Second Throne is empty at last.', 'story');
          notify(state, 'The Second Throne is empty. The Hollow King is truly gone.', 'good');
        }
      }
    }
    return;
  }
  if (b.phase === 'lost' && b.rewards && !('goldLost' in b.rewards)) {
    const d = derivePlayer(state.player);
    const diff = difficultyOf(state);
    const goldLost = Math.floor(state.player.gold * diff.defeatGoldPct);
    state.player.gold = Math.max(0, state.player.gold - goldLost);
    state.stats.deaths += 1;
    const sanctuaryTile = state.world.tiles[state.sanctuaryTileId];
    const retreatTo = sanctuaryTile.site?.name ?? sanctuaryTile.name;
    const daysLost = diff.defeatDaysLost;
    state.day += daysLost;
    if (daysLost > 0) {
      state.hour = 8;
      state.weather = weatherForDay(state.world.seed, state.day, state.weather);
    }
    state.tileId = state.sanctuaryTileId;
    markVisited(state, state.tileId);
    state.player.hp = Math.max(1, Math.floor(d.maxHp * 0.5));
    state.player.resource = Math.floor(d.maxResource * 0.5);
    b.rewards = { xp: 0, gold: 0, items: [], goldLost, retreatTo, daysLost };
    addJournal(state, daysLost > 0
      ? `You wake at ${retreatTo} on day ${state.day}, lighter by ${goldLost} gold and carrying new scars.`
      : `You wake at ${retreatTo}, lighter by ${goldLost} gold and carrying new scars.`, 'battle');
  }
}

export { buildEventResult };

// ─── New game ────────────────────────────────────────────────────────────────
export function createNewGame(player: Player, fixedSeed?: number, difficulty: DifficultyId = DEFAULT_DIFFICULTY): GameState {
  const seed = isValidWorldSeed(fixedSeed) ? fixedSeed : randomWorldSeed();
  const world = generateWorld(seed);
  const start = world.startTile;
  const anc = ANCESTRY_MAP[player.ancestryId];
  const cls = CLASS_MAP[player.classId];
  const state: GameState = {
    version: SAVE_VERSION,
    world,
    player,
    difficulty,
    mainQuest: { stage: 0, spireTileId: start, throneTileId: start, endingSeen: false },
    epilogue: defaultEpilogue(),
    tileId: start,
    sanctuaryTileId: start,
    waystones: [],
    day: 1,
    hour: 8,
    weather: weatherForDay(seed, 1),
    visited: [],
    cleared: {},
    discovered: [],
    quests: [],
    acceptedOfferIds: [],
    event: null,
    battle: null,
    pendingLevelUps: 0,
    pendingBoonChoices: null,
    stats: { battlesWon: 0, enemiesSlain: 0, stepsWalked: 0, tilesVisited: 0, sitesCleared: 0, goldEarned: 0, eventsSeen: 0, questsCompleted: 0, crits: 0, deaths: 0 },
    journal: [],
    autoTravel: false,
    notice: null,
  };
  state.visited.push(start);
  markVisited(state, start);
  ensureMainQuest(state);
  addJournal(state, `${player.name}, ${anc.name} ${cls.title}, begins their road out of Hearthglen with a full purse and an unfinished story.`, 'story');
  addJournal(state, "Jobs are posted on the Gilded Stag's rumor board. The wilds beyond the gate are waiting.", 'story');
  addJournal(state, 'The old crown lies broken, and the roads have been uneasy since. Steward Marda Thorne of Hearthglen keeps the oldest records of what was lost. It may be time to ask her about the Sundered Crown.', 'story');
  return state;
}

// ─── Actions ─────────────────────────────────────────────────────────────────
export type GameAction =
  | { type: 'TRAVEL'; tileId: number }
  | { type: 'FAST_TRAVEL'; tileId: number }
  | { type: 'SEARCH' }
  | { type: 'CAMP' }
  | { type: 'REST_INN' }
  | { type: 'TEMPLE'; service: TempleService }
  | { type: 'BUY_ITEM'; itemId: string }
  | { type: 'BUY_RATION'; qty: number }
  | { type: 'SELL_ITEM'; itemId: string; qty?: number }
  | { type: 'ACCEPT_QUEST'; offer: Quest }
  | { type: 'CLAIM_QUEST'; questId: string }
  | { type: 'TRACK_HUNT'; questId: string }
  | { type: 'RECOVER_RELIC'; questId: string }
  | { type: 'EVENT_CHOOSE'; choiceId: string }
  | { type: 'EVENT_CONTINUE' }
  | { type: 'BATTLE_ACTION'; action: PlayerAction }
  | { type: 'BATTLE_STEP' }
  | { type: 'BATTLE_CONTINUE' }
  | { type: 'EQUIP_ITEM'; itemId: string }
  | { type: 'UNEQUIP_TRINKET' }
  | { type: 'USE_ITEM'; itemId: string }
  | { type: 'CHOOSE_BOON'; boonId: string }
  | { type: 'MAIN_TALK' }
  | { type: 'RECRUIT_COMPANION'; companionId: string }
  | { type: 'DISMISS_COMPANION' }
  | { type: 'ACCEPT_COMPANION_ERRAND' }
  | { type: 'ACK_ENDING' }
  | { type: 'CLAIM_EPILOGUE' }
  | { type: 'CLEAR_NOTICE' };

function currentTown(state: GameState): { tile: Tile; site: Site; town: NonNullable<Site['town']> } | null {
  const tile = state.world.tiles[state.tileId];
  if (tile.site?.type === 'town' && tile.site.town) return { tile, site: tile.site, town: tile.site.town };
  return null;
}

// ─── Travel, search & camp ───────────────────────────────────────────────────
function doTravel(state: GameState, tileId: number) {
  const blocked = blockReason(state);
  if (blocked) {
    notify(state, blocked, 'bad');
    return;
  }
  const target = state.world.tiles[tileId];
  if (!target) return;
  if (target.biome === 'water') {
    notify(state, 'Open water. There is no road across it.', 'bad');
    return;
  }
  if (tileId === state.tileId) {
    notify(state, 'You are already there.', 'info');
    return;
  }
  const path = findPath(state.world, state.tileId, tileId);
  if (path.length < 2) {
    notify(state, 'There is no passable road to that place.', 'bad');
    return;
  }
  const steps = path.length - 1;
  addTime(state, steps * 2);
  for (const id of path) markVisited(state, id);
  state.tileId = tileId;
  state.autoTravel = false;
  state.stats.stepsWalked += steps;
  if (target.site?.type === 'town') {
    const isNew = state.sanctuaryTileId !== tileId;
    state.sanctuaryTileId = tileId;
    addJournal(state, `You arrive at ${target.site.name}${isNew ? ' — your new sanctuary' : ''}.`, 'travel');
  } else if (target.site && !state.cleared[String(tileId)]) {
    addJournal(state, `You reach ${target.name}. ${target.site.name} lies nearby, unexplored.`, 'travel');
  }
  bumpCompanionRoads(state, 1);
  const w = weatherDef(state.weather);
  const roadMod = companionById(state.player.companionId)?.roadEncounterMod ?? 0;
  const chance = Math.min(0.62, Math.max(0, 0.14 + steps * 0.025 + w.encounterBonus + target.danger * 0.012 + roadMod));
  if (Math.random() < chance) {
    openEvent(state, buildRoadEvent(makeCtx(state, 'road')));
  }
}

export const WAYSTONE_TRAVEL_HOURS = 4;

/** Fast travel between bound waystones. No road encounters on the waystone road. */
function doFastTravel(state: GameState, tileId: number) {
  const blocked = blockReason(state);
  if (blocked) {
    notify(state, blocked, 'bad');
    return;
  }
  const here = state.world.tiles[state.tileId];
  if (here.site?.type !== 'waystone' || !state.waystones.includes(state.tileId)) {
    notify(state, 'You must stand at a bound waystone to use the waystone road.', 'bad');
    return;
  }
  if (tileId === state.tileId) {
    notify(state, 'You are already at this waystone.', 'info');
    return;
  }
  const dest = state.world.tiles[tileId];
  if (!dest || dest.site?.type !== 'waystone' || !state.waystones.includes(tileId)) {
    notify(state, 'That waystone is not bound to you.', 'bad');
    return;
  }
  addTime(state, WAYSTONE_TRAVEL_HOURS);
  markVisited(state, tileId);
  state.tileId = tileId;
  state.autoTravel = false;
  addJournal(state, `You step through ${here.site.name} and come out at ${dest.site.name}, ${WAYSTONE_TRAVEL_HOURS} hours down the road.`, 'travel');
  notify(state, `The waystone road carries you to ${dest.site.name}. +${WAYSTONE_TRAVEL_HOURS} hours.`, 'good');
}

function doSearch(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) {
    notify(state, blocked, 'bad');
    return;
  }
  const tile = state.world.tiles[state.tileId];
  const site = tile.site;
  const mq = state.mainQuest;
  if (mq && (tile.id === mq.spireTileId || tile.id === mq.throneTileId)) {
    const kind = tile.id === mq.spireTileId ? 'spire' : 'throne';
    if (mq.stage >= 3) {
      const echoDone = kind === 'spire' ? state.epilogue.spireCleared : state.epilogue.throneCleared;
      if (!echoDone) {
        addTime(state, 2);
        markVisited(state, tile.id);
        state.autoTravel = false;
        startBattle(state, buildEchoBattle(state, kind));
        return;
      }
    }
    const ready = (kind === 'spire' && mq.stage === 1) || (kind === 'throne' && mq.stage === 2);
    if (ready) {
      addTime(state, 2);
      markVisited(state, tile.id);
      state.autoTravel = false;
      startBattle(state, buildMainQuestBattle(state, kind));
      return;
    }
    if (!state.cleared[String(tile.id)]) {
      if (kind === 'spire') {
        notify(state, mq.stage < 1 ? 'The Ashen Spire is sealed by old ash. Ask Steward Marda Thorne in Hearthglen about the Sundered Crown.' : 'The pyre is cold. You have already taken the Ember Shard from this place.', 'info');
      } else {
        notify(state, mq.stage < 2 ? 'A cold weight seals The Hollow Throne. The Ember Shard must be found first.' : 'The throne stands empty. The Hollow King is gone.', 'info');
      }
      return;
    }
  }
  addTime(state, 2);
  markVisited(state, tile.id);
  state.autoTravel = false;
  const unboundWaystone = site?.type === 'waystone' && !state.waystones.includes(tile.id);
  if (site && site.type !== 'town' && (!state.cleared[String(tile.id)] || unboundWaystone)) {
    if (site.type === 'lair') {
      startBattle(state, buildLairBattle(makeCtx(state, 'site')));
    } else {
      openEvent(state, buildSiteEvent(makeCtx(state, 'site')));
    }
    return;
  }
  openEvent(state, buildSearchEvent(makeCtx(state, 'search')));
}

function doCamp(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) {
    notify(state, blocked, 'bad');
    return;
  }
  if (state.player.rations < 1) {
    notify(state, 'You have no rations. Buy some in town or search for supplies.', 'bad');
    return;
  }
  state.player.rations -= 1;
  addTime(state, 8);
  const d = derivePlayer(state.player);
  state.player.hp = d.maxHp;
  state.player.resource = d.maxResource;
  state.autoTravel = false;
  const at = state.world.tiles[state.tileId].name;
  const companion = companionById(state.player.companionId);
  const campReaction = companion ? companion.reactions.camp : null;
  addJournal(state, `You make camp near ${at}, eat one ration, and wake restored.${campReaction ? ` ${campReaction}` : ''}`, 'travel');
  bumpCompanionRoads(state, 1);
  const campEventChance = 0.32 * (companion?.campEventMod ?? 1);
  if (Math.random() < campEventChance) {
    openEvent(state, buildCampEvent(makeCtx(state, 'camp')));
  } else {
    notify(state, `You make camp, eat a ration, and wake fully restored.${campReaction ? ` ${campReaction}` : ''}`, 'good');
  }
}

// ─── Town services ───────────────────────────────────────────────────────────
type TempleService = 'heal' | 'restore' | 'bless';

export function innCost(level: number): number {
  return 8 + level * 3;
}

export function templeCost(level: number, service: TempleService): number {
  if (service === 'heal') return 10 + level * 2;
  if (service === 'restore') return 24 + level * 4;
  return 18 + level * 2;
}

function doRestInn(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'You need an inn for that.', 'bad');
  const cost = innCost(state.player.level);
  if (state.player.gold < cost) return notify(state, `The innkeeper wants ${cost} gold. You do not have it.`, 'bad');
  state.player.gold -= cost;
  const hours = ((8 - state.hour + 24) % 24) || 24;
  addTime(state, hours);
  const d = derivePlayer(state.player);
  state.player.hp = d.maxHp;
  state.player.resource = d.maxResource;
  addJournal(state, `You sleep at ${town.town.tavern} in ${town.site.name}.`, 'travel');
  notify(state, `You sleep at ${town.town.tavern}. −${cost} gold. Fully rested.`, 'good');
}

function doTemple(state: GameState, service: TempleService) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'You need a town temple for that.', 'bad');
  const level = state.player.level;
  const d = derivePlayer(state.player);
  const cost = templeCost(level, service);
  if (service === 'heal') {
    if (state.player.hp >= d.maxHp) return notify(state, 'You are already at full health.', 'info');
    if (state.player.gold < cost) return notify(state, `The temple asks ${cost} gold for a healing.`, 'bad');
    state.player.gold -= cost;
    const healed = healPlayer(state, Math.ceil(d.maxHp * 0.7));
    notify(state, `Dawnlight closes your wounds. +${healed} HP. −${cost} gold.`, 'good');
  } else if (service === 'restore') {
    if (state.player.hp >= d.maxHp && state.player.resource >= d.maxResource) return notify(state, 'You are already whole in body and spirit.', 'info');
    if (state.player.gold < cost) return notify(state, `The temple asks ${cost} gold for a full restoration.`, 'bad');
    state.player.gold -= cost;
    state.player.hp = d.maxHp;
    state.player.resource = d.maxResource;
    notify(state, `A full restoration. HP and ${d.resourceLabel} restored. −${cost} gold.`, 'good');
  } else {
    if (state.player.gold < cost) return notify(state, `The temple asks ${cost} gold for a blessing.`, 'bad');
    state.player.gold -= cost;
    state.player.blessings += 1;
    notify(state, `The priest marks your brow with ash and light. Your next battle begins Blessed. −${cost} gold.`, 'good');
  }
}

function doBuyItem(state: GameState, itemId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'There is no market here.', 'bad');
  const item = ITEMS[itemId];
  if (!item) return notify(state, 'That item is not for sale.', 'bad');
  const tier = town.town.marketTier;
  let allowed = false;
  if (item.kind === 'consumable') {
    allowed = CONSUMABLE_STOCK.some((s) => s.id === itemId && s.tier <= tier);
  } else if (item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'trinket') {
    allowed = (town.tile.marketStock ?? []).includes(itemId);
  }
  if (!allowed) return notify(state, `${item.name} is not sold here.`, 'bad');
  if (state.player.gold < item.value) return notify(state, `You need ${item.value} gold for ${item.name}.`, 'bad');
  state.player.gold -= item.value;
  addItem(state, itemId, 1);
  if (item.kind !== 'consumable' && town.tile.marketStock) {
    const idx = town.tile.marketStock.indexOf(itemId);
    if (idx >= 0) town.tile.marketStock.splice(idx, 1);
  }
  notify(state, `Bought ${item.name} for ${item.value} gold.`, 'good');
}

function doBuyRation(state: GameState, qty: number) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'There is no market here.', 'bad');
  const n = Math.max(1, Math.min(20, Math.floor(qty || 1)));
  const cost = RATION_PRICE * n;
  if (state.player.gold < cost) return notify(state, `You need ${cost} gold for ${n} ration${n > 1 ? 's' : ''}.`, 'bad');
  state.player.gold -= cost;
  state.player.rations += n;
  notify(state, `Bought ${n} ration${n > 1 ? 's' : ''} for ${cost} gold.`, 'good');
}

function doSellItem(state: GameState, itemId: string, qty = 1) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'There is no market here.', 'bad');
  const item = ITEMS[itemId];
  if (!item) return notify(state, 'That cannot be sold.', 'bad');
  if (item.kind === 'quest') return notify(state, 'Quest items cannot be sold.', 'bad');
  const n = Math.max(1, Math.floor(qty || 1));
  if (itemCount(state, itemId) < n) return notify(state, `You do not have ${n} of those.`, 'bad');
  const price = sellPrice(itemId) * n;
  removeItem(state, itemId, n);
  state.player.gold += price;
  state.stats.goldEarned += price;
  notify(state, `Sold ${item.name}${n > 1 ? ` ×${n}` : ''} for ${price} gold.`, 'good');
}

// ─── Quests & jobs ───────────────────────────────────────────────────────────
function doAcceptQuest(state: GameState, offer: Quest) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'Take jobs from a town rumor board.', 'bad');
  acceptQuest(state, offer);
}

function doClaimQuest(state: GameState, questId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  claimQuest(state, questId);
}

function doTrackHunt(state: GameState, questId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const q = state.quests.find((x) => x.id === questId);
  if (!q || q.kind !== 'hunt' || q.objectiveMet) return;
  if (q.targetTileId !== state.tileId) return notify(state, `Travel to ${q.targetName} to pick up the trail.`, 'bad');
  const def = q.enemyId ? ENEMIES[q.enemyId] : null;
  if (!def) return;
  if (q.epilogue) {
    const setup = buildCrownHuntBattle(state, q);
    if (!setup) return notify(state, 'That hunt has no trail to follow.', 'bad');
    addTime(state, 2);
    state.autoTravel = false;
    startBattle(state, setup);
    return;
  }
  addTime(state, 2);
  const tile = state.world.tiles[state.tileId];
  state.autoTravel = false;
  startBattle(state, {
    name: `Hunt: ${def.name}`,
    subtitle: 'It is older, larger, and far harder to kill than its kin.',
    enemies: [{ id: def.id, elite: true }],
    context: {
      tileId: state.tileId,
      source: 'hunt',
      huntQuestId: q.id,
      enemyIdForQuest: def.id,
      bonusXp: 16 + tile.danger * 7,
      bonusGold: 12 + tile.danger * 8,
      lootTier: tile.danger,
      siteName: q.targetName,
      fleeable: true,
    },
  });
}

function doRecoverRelic(state: GameState, questId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const q = state.quests.find((x) => x.id === questId);
  if (!q || q.kind !== 'relic' || q.objectiveMet || !q.relicItemId) return;
  if (q.targetTileId !== state.tileId) return notify(state, `The relic was lost near ${q.targetName}. Travel there first.`, 'bad');
  const relicName = ITEMS[q.relicItemId]?.name ?? 'relic';
  addTime(state, 2);
  state.autoTravel = false;
  const tile = state.world.tiles[state.tileId];
  const ambushChance = 0.45 * (companionById(state.player.companionId)?.ambushMod ?? 1);
  if (Math.random() < ambushChance) {
    const spawns = buildEncounter(tile.danger, tile.biome, Math.random, 'standard');
    startBattle(state, {
      name: `Ambush at ${q.targetName}`,
      subtitle: 'The relic was bait. So were you, almost.',
      enemies: spawns,
      context: {
        tileId: state.tileId,
        source: 'relic',
        relicQuestId: q.id,
        questItemOnWin: q.relicItemId,
        bonusXp: 10 + tile.danger * 6,
        bonusGold: 6 + tile.danger * 5,
        lootTier: tile.danger,
        siteName: q.targetName,
      },
    });
  } else {
    acquireRelic(state, q.relicItemId);
    grantXp(state, 10 + tile.danger * 6);
    addJournal(state, `You search ${q.targetName} and recover the ${relicName}.`, 'quest');
    if (state.pendingLevelUps > 0) settleLevelUps(state);
    else notify(state, `You recover the ${relicName}. Claim your reward in the Journal.`, 'good');
  }
}

// ─── Event actions ───────────────────────────────────────────────────────────
function doEventChoose(state: GameState, choiceId: string) {
  const ev = state.event;
  if (!ev || ev.result) return;
  const choice = ev.choices.find((c) => c.id === choiceId);
  if (!choice) return;
  const p = state.player;
  const effStats = derivePlayer(p).stats;
  const req = choice.requirement;
  if (req?.stat !== undefined && req.min !== undefined && effStats[req.stat] < req.min) return notify(state, `You need ${STAT_NAMES[req.stat]} ${req.min} for that.`, 'bad');
  if (req?.gold !== undefined && p.gold < req.gold) return notify(state, `You need ${req.gold} gold for that.`, 'bad');
  if (req?.rations !== undefined && p.rations < req.rations) return notify(state, 'You do not have enough rations for that.', 'bad');
  if (req?.resource !== undefined && p.resource < req.resource) return notify(state, 'You do not have enough reserve for that.', 'bad');
  if (req?.item !== undefined && itemCount(state, req.item) < 1) return notify(state, 'You do not have the item that requires.', 'bad');
  const cost = choice.cost;
  if (cost?.gold !== undefined && p.gold < cost.gold) return notify(state, `You need ${cost.gold} gold for that.`, 'bad');
  if (cost?.rations !== undefined && p.rations < cost.rations) return notify(state, 'You do not have enough rations for that.', 'bad');
  if (cost?.resource !== undefined && p.resource < cost.resource) return notify(state, 'You do not have enough reserve for that.', 'bad');

  let outcome: EventOutcome | undefined;
  let checkInfo: { stat: StatKey; roll: number; mod: number; dc: number; success: boolean } | undefined;
  if (choice.check) {
    const anc = ANCESTRY_MAP[p.ancestryId];
    const stat = choice.check.stat;
    const mod = statMod(effStats[stat]) + (anc.checkBonuses?.[stat] ?? 0);
    const roll = rollDie(20);
    const success = roll + mod >= choice.check.dc;
    checkInfo = { stat, roll, mod, dc: choice.check.dc, success };
    outcome = success ? choice.success : choice.failure;
  } else {
    outcome = choice.outcome;
  }
  if (!outcome) {
    notify(state, 'Nothing happens.', 'info');
    return;
  }

  const costEffects: string[] = [];
  if (cost?.gold) {
    p.gold -= cost.gold;
    costEffects.push(`−${cost.gold} gold`);
  }
  if (cost?.rations) {
    p.rations -= cost.rations;
    costEffects.push(`−${cost.rations} ration${cost.rations > 1 ? 's' : ''}`);
  }
  if (cost?.resource) {
    p.resource = Math.max(0, p.resource - cost.resource);
    costEffects.push(`−${cost.resource} ${derivePlayer(p).resourceLabel}`);
  }

  const result = buildEventResult(state, ev, outcome);
  ev.result = { ...result, check: checkInfo, effects: [...costEffects, ...result.effects] };
}

function doEventContinue(state: GameState) {
  const ev = state.event;
  if (!ev) return;
  const pending = ev.pendingBattle;
  if (pending) {
    startBattle(state, pending);
    return;
  }
  state.event = null;
  settleLevelUps(state);
}

// ─── Battle actions ──────────────────────────────────────────────────────────
function doBattleAction(state: GameState, action: PlayerAction) {
  const b = state.battle;
  if (!b) return;
  if (b.phase !== 'active') return notify(state, 'The battle is already over.', 'info');
  const res = battlePlayerAction(b, action, state.player.inventory);
  if (!res.ok) {
    notify(state, res.error ?? 'That action is not possible.', 'bad');
    return;
  }
  if (res.consumedItem) removeItem(state, res.consumedItem, 1);
  handleBattleResolution(state);
}

function doBattleStep(state: GameState) {
  const b = state.battle;
  if (!b || b.phase !== 'active') return;
  battleAutoStep(b);
  handleBattleResolution(state);
}

function doBattleContinue(state: GameState) {
  const b = state.battle;
  if (!b) return;
  if (b.phase === 'active') return;
  state.battle = null;
  state.autoTravel = false;
  settleLevelUps(state);
}

// ─── Inventory & progression ────────────────────────────────────────────────
function doEquipItem(state: GameState, itemId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const item = ITEMS[itemId];
  if (!item || (item.kind !== 'weapon' && item.kind !== 'armor' && item.kind !== 'trinket')) return notify(state, 'That cannot be equipped.', 'bad');
  if (itemCount(state, itemId) < 1) return notify(state, 'You do not have that item.', 'bad');
  const unmet = unmetRequirements(derivePlayer(state.player).stats, item);
  if (unmet.length) return notify(state, `Requires ${unmet.join(', ')}.`, 'bad');
  const slot = item.kind;
  const p = state.player;
  const prev = p.equipment[slot];
  removeItem(state, itemId, 1);
  if (prev) addItem(state, prev, 1);
  p.equipment[slot] = itemId;
  const d = derivePlayer(p);
  p.hp = Math.max(1, Math.min(p.hp, d.maxHp));
  p.resource = Math.max(0, Math.min(p.resource, d.maxResource));
  notify(state, `Equipped ${item.name}.`, 'good');
}

function doUnequipTrinket(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const p = state.player;
  if (!p.equipment.trinket) return;
  const prev = p.equipment.trinket;
  addItem(state, prev, 1);
  p.equipment.trinket = null;
  const d = derivePlayer(p);
  p.hp = Math.max(1, Math.min(p.hp, d.maxHp));
  p.resource = Math.max(0, Math.min(p.resource, d.maxResource));
  notify(state, `Removed ${ITEMS[prev]?.name ?? 'trinket'}.`, 'info');
}

function doUseItem(state: GameState, itemId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const item = ITEMS[itemId];
  if (!item || item.kind !== 'consumable') return notify(state, 'That cannot be used.', 'bad');
  if (itemCount(state, itemId) < 1) return notify(state, 'You do not have that item.', 'bad');
  const p = state.player;
  const d = derivePlayer(p);
  if (item.use.effect === 'heal') {
    if (p.hp >= d.maxHp) return notify(state, 'You are already at full health.', 'info');
    const healed = healPlayer(state, rollDice(item.use.dice ?? '1d4') + (item.use.flat ?? 0));
    removeItem(state, itemId, 1);
    notify(state, `${item.name}: +${healed} HP.`, 'good');
  } else if (item.use.effect === 'resource') {
    if (p.resource >= d.maxResource) return notify(state, `Your ${d.resourceLabel} is already full.`, 'info');
    const gained = restoreResource(state, item.use.amount ?? 0);
    removeItem(state, itemId, 1);
    notify(state, `${item.name}: +${gained} ${d.resourceLabel}.`, 'good');
  } else {
    notify(state, `${item.name} can only be used in battle.`, 'info');
  }
}

function doMainTalk(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const mq = state.mainQuest;
  if (!mq) return;
  if (mq.stage > 0) return notify(state, 'Steward Marda Thorne has already told you what she knows about the crown.', 'info');
  const home = state.world.tiles[state.world.startTile];
  const homeName = home.site?.name ?? 'Hearthglen';
  const tile = state.world.tiles[state.tileId];
  if (state.tileId !== state.world.startTile || tile.site?.type !== 'town') {
    return notify(state, `Steward Marda Thorne keeps the old records in ${homeName}. Speak with her there.`, 'info');
  }
  mq.stage = 1;
  for (const id of [mq.spireTileId, mq.throneTileId]) if (!state.discovered.includes(id)) state.discovered.push(id);
  const spireName = state.world.tiles[mq.spireTileId].site?.name ?? 'The Ashen Spire';
  const throneName = state.world.tiles[mq.throneTileId].site?.name ?? 'The Hollow Throne';
  addJournal(state, `Steward Marda Thorne spreads the old charts across the table. The Sundered Crown broke in two: the Ashen Hierophant keeps the Ember Shard at ${spireName}, and the Hollow King keeps the Hollow Shard at ${throneName}. She marks both places on your map.`, 'story');
  notify(state, `The Sundered Crown: two shards, two keepers. ${spireName} and ${throneName} are marked on your map.`, 'good');
}

function clampVitals(player: Player) {
  const d = derivePlayer(player);
  player.hp = Math.max(1, Math.min(player.hp, d.maxHp));
  player.resource = Math.max(0, Math.min(player.resource, d.maxResource));
}

function doRecruitCompanion(state: GameState, companionId: string) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const town = currentTown(state);
  if (!town) return notify(state, 'Companions are recruited in towns.', 'bad');
  const def = COMPANIONS.find((c) => c.id === companionId);
  if (!def) return notify(state, 'That companion is not available.', 'bad');
  if (state.player.companionId) return notify(state, 'Dismiss your current companion first.', 'bad');
  const hired = state.player.hiredCompanions ?? (state.player.hiredCompanions = []);
  const alreadyHired = hired.includes(def.id);
  if (!alreadyHired && state.player.gold < def.cost) return notify(state, `You need ${def.cost} gold to recruit ${def.name}.`, 'bad');
  if (!alreadyHired) {
    state.player.gold -= def.cost;
    hired.push(def.id);
  }
  state.player.companionId = def.id;
  clampVitals(state.player);
  addJournal(state, alreadyHired ? `${def.name} rejoins your road.` : `${def.name} joins your road.`, 'story');
  notify(state, alreadyHired ? `${def.name} rejoins you. A hired companion travels with you again for free.` : `${def.name} joins you.`, 'good');
}

function doAcceptCompanionErrand(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  if (!currentTown(state)) return notify(state, 'Take up a companion request in a town.', 'bad');
  const def = companionById(state.player.companionId);
  if (!def) return notify(state, 'Travel with a companion first.', 'bad');
  if (isCompanionUpgraded(state, def.id)) return notify(state, `${def.name}'s request is already done.`, 'info');
  if (companionErrandQuest(state, def.id)) return notify(state, `${def.name}'s request is already in your Journal.`, 'info');
  const roads = companionRoads(state, def.id);
  if (roads < COMPANION_ERRAND_ROADS) return notify(state, `Share ${COMPANION_ERRAND_ROADS} roads with ${def.name} first. (${roads}/${COMPANION_ERRAND_ROADS})`, 'info');
  if (state.acceptedOfferIds.includes(companionErrandOfferId(def.id))) return notify(state, 'You have already taken that request.', 'info');
  const quest = buildCompanionErrand(state, def.id);
  if (!quest) return notify(state, `${def.name} has no task to offer right now.`, 'bad');
  acceptQuest(state, quest);
  notify(state, `Personal request accepted: ${quest.title}. Target: ${quest.targetName}.`, 'good');
}

function doDismissCompanion(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const def = companionById(state.player.companionId);
  if (!def) return notify(state, 'You travel alone.', 'info');
  state.player.companionId = null;
  clampVitals(state.player);
  addJournal(state, `${def.name} parts ways with you.`, 'story');
  notify(state, `${def.name} leaves your company.`, 'info');
}

function doAckEnding(state: GameState) {
  const mq = state.mainQuest;
  if (!mq || mq.stage < 3 || mq.endingSeen) return;
  mq.endingSeen = true;
  notify(state, 'The crown rests in Hearthglen. The road goes on — explore the realm as you wish.', 'good');
}

function doClaimEpilogue(state: GameState) {
  const blocked = blockReason(state);
  if (blocked) return notify(state, blocked, 'bad');
  const mq = state.mainQuest;
  if (!mq || mq.stage < 3) return notify(state, 'The crown is not yet reforged.', 'bad');
  if (state.epilogue.crownClaimed) return notify(state, 'You already carry the Reforged Crown.', 'info');
  const info = epilogueInfo(state);
  if (!info.complete) return notify(state, `The crown's vigil is not done yet. ${info.doneCount} of ${info.total} tasks are finished.`, 'bad');
  state.epilogue.crownClaimed = true;
  addItem(state, CROWN_REWARD_ITEM, 1);
  const pay = earnGold(state, CROWN_REWARD_GOLD);
  const shareText = pay.cut > 0 ? ` (${pay.by} takes ${pay.cut})` : '';
  const splitText = pay.cut > 0 ? `, and ${pay.cut} gold goes to ${pay.by}` : '';
  addJournal(state, `The echoes are quiet and the hunts are done. Steward Marda Thorne sets the Reforged Crown in your hands: "Not to rule with. To remember what you held together." She pays ${pay.kept} gold${splitText} for the last of the notices.`, 'story');
  notify(state, `The Reforged Crown is yours, with ${pay.kept} gold${shareText}. Equip it from your pack.`, 'good');
}

// ─── Reducer ─────────────────────────────────────────────────────────────────
export function gameReducer(prev: GameState, action: GameAction): GameState {
  if (action.type === 'CLEAR_NOTICE') return prev.notice ? { ...prev, notice: null } : prev;
  const state = clone(prev);
  switch (action.type) {
    case 'TRAVEL': doTravel(state, action.tileId); break;
    case 'FAST_TRAVEL': doFastTravel(state, action.tileId); break;
    case 'SEARCH': doSearch(state); break;
    case 'CAMP': doCamp(state); break;
    case 'REST_INN': doRestInn(state); break;
    case 'TEMPLE': doTemple(state, action.service); break;
    case 'BUY_ITEM': doBuyItem(state, action.itemId); break;
    case 'BUY_RATION': doBuyRation(state, action.qty); break;
    case 'SELL_ITEM': doSellItem(state, action.itemId, action.qty ?? 1); break;
    case 'ACCEPT_QUEST': doAcceptQuest(state, action.offer); break;
    case 'CLAIM_QUEST': doClaimQuest(state, action.questId); break;
    case 'TRACK_HUNT': doTrackHunt(state, action.questId); break;
    case 'RECOVER_RELIC': doRecoverRelic(state, action.questId); break;
    case 'EVENT_CHOOSE': doEventChoose(state, action.choiceId); break;
    case 'EVENT_CONTINUE': doEventContinue(state); break;
    case 'BATTLE_ACTION': doBattleAction(state, action.action); break;
    case 'BATTLE_STEP': doBattleStep(state); break;
    case 'BATTLE_CONTINUE': doBattleContinue(state); break;
    case 'EQUIP_ITEM': doEquipItem(state, action.itemId); break;
    case 'UNEQUIP_TRINKET': doUnequipTrinket(state); break;
    case 'USE_ITEM': doUseItem(state, action.itemId); break;
    case 'CHOOSE_BOON': applyBoon(state, action.boonId); break;
    case 'MAIN_TALK': doMainTalk(state); break;
    case 'RECRUIT_COMPANION': doRecruitCompanion(state, action.companionId); break;
    case 'DISMISS_COMPANION': doDismissCompanion(state); break;
    case 'ACCEPT_COMPANION_ERRAND': doAcceptCompanionErrand(state); break;
    case 'ACK_ENDING': doAckEnding(state); break;
    case 'CLAIM_EPILOGUE': doClaimEpilogue(state); break;
    default:
      notify(state, 'Unknown action.', 'bad');
  }
  return state;
}

// ─── Persistence ─────────────────────────────────────────────────────────────
export function saveGame(state: GameState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be full or disabled; the game still works in memory.
  }
}

const GAME_STAT_FIELDS: (keyof GameStats)[] = ['battlesWon', 'enemiesSlain', 'stepsWalked', 'tilesVisited', 'sitesCleared', 'goldEarned', 'eventsSeen', 'questsCompleted', 'crits', 'deaths'];
const SITE_TYPES = new Set(['town', 'ruin', 'lair', 'shrine', 'grove', 'tower', 'mine', 'waystone']);
const QUEST_KINDS = new Set(['hunt', 'purge', 'relic']);
const JOURNAL_KINDS = new Set(['travel', 'battle', 'quest', 'discovery', 'story']);
const EVENT_SOURCES = new Set(['road', 'site', 'search', 'camp']);
const BATTLE_PHASES = new Set(['active', 'won', 'lost', 'fled']);
const FX_KINDS = new Set(['damage', 'heal', 'crit', 'miss', 'resist', 'status', 'shield']);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown, min: number, max: number): v is number => isNum(v) && Number.isInteger(v) && v >= min && v <= max;
const own = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

function validOutcome(o: unknown, tileCount: number): boolean {
  if (!isRecord(o) || !isStr(o.text)) return false;
  for (const k of ['hp', 'hpPercent', 'gold', 'xp', 'resource', 'rations', 'itemQty', 'boons', 'blessings']) {
    if (o[k] !== undefined && !isNum(o[k])) return false;
  }
  if (o.item !== undefined && (!isStr(o.item) || !own(ITEMS, o.item))) return false;
  if (o.relicItemId !== undefined && (!isStr(o.relicItemId) || !own(ITEMS, o.relicItemId))) return false;
  if (o.tone !== undefined && !['good', 'bad', 'neutral', 'mystic', 'danger'].includes(o.tone as string)) return false;
  for (const k of ['clearSite', 'sanctuary']) {
    if (o[k] !== undefined && typeof o[k] !== 'boolean') return false;
  }
  if (o.battle !== undefined && !validBattleSetup(o.battle, tileCount)) return false;
  return true;
}

function validBattleSetup(s: unknown, tileCount: number): boolean {
  if (!isRecord(s) || !isStr(s.name) || !isStr(s.subtitle)) return false;
  if (!Array.isArray(s.enemies) || s.enemies.length === 0) return false;
  if (!s.enemies.every((e) => isRecord(e) && isStr(e.id) && own(ENEMIES, e.id) && (e.elite === undefined || typeof e.elite === 'boolean'))) return false;
  if (!isRecord(s.context) || !isInt(s.context.tileId, 0, tileCount - 1) || !isStr(s.context.source)) return false;
  return true;
}

function validEvent(ev: unknown, tileCount: number): boolean {
  if (!isRecord(ev)) return false;
  if (!isStr(ev.id) || !isStr(ev.title) || !isStr(ev.kicker) || !isStr(ev.icon)) return false;
  if (!Array.isArray(ev.body) || !ev.body.every(isStr)) return false;
  if (!isInt(ev.tileId, 0, tileCount - 1) || !EVENT_SOURCES.has(ev.source as string)) return false;
  if (!Array.isArray(ev.choices) || !ev.choices.every((c) => {
    if (!isRecord(c) || !isStr(c.id) || !isStr(c.label)) return false;
    const validReq = (r: unknown) => !isRecord(r) || ((r.stat === undefined || (isStr(r.stat) && (STAT_KEYS as string[]).includes(r.stat))) && (r.min === undefined || isNum(r.min)) && (r.gold === undefined || isNum(r.gold)) && (r.rations === undefined || isNum(r.rations)) && (r.resource === undefined || isNum(r.resource)) && (r.item === undefined || isStr(r.item)));
    if (c.requirement !== undefined && !isRecord(c.requirement)) return false;
    if (c.requirement !== undefined && !validReq(c.requirement)) return false;
    if (c.cost !== undefined) {
      if (!isRecord(c.cost)) return false;
      if (!['gold', 'rations', 'resource'].every((k) => c.cost !== undefined && ((c.cost as Record<string, unknown>)[k] === undefined || isNum((c.cost as Record<string, unknown>)[k])))) return false;
    }
    if (c.check !== undefined) {
      if (!isRecord(c.check) || !isStr(c.check.stat) || !(STAT_KEYS as string[]).includes(c.check.stat) || !isNum(c.check.dc)) return false;
    }
    if (c.outcome !== undefined && !validOutcome(c.outcome, tileCount)) return false;
    if (c.success !== undefined && !validOutcome(c.success, tileCount)) return false;
    if (c.failure !== undefined && !validOutcome(c.failure, tileCount)) return false;
    return true;
  })) return false;
  if (ev.result !== undefined && (!isRecord(ev.result) || !isStr(ev.result.text) || !Array.isArray(ev.result.effects) || !ev.result.effects.every(isStr))) return false;
  if (ev.result !== undefined && isRecord(ev.result) && ev.result.check !== undefined) {
    const chk = ev.result.check;
    if (!isRecord(chk) || !isStr(chk.stat) || !(STAT_KEYS as string[]).includes(chk.stat) || !isNum(chk.roll) || !isNum(chk.mod) || !isNum(chk.dc) || typeof chk.success !== 'boolean') return false;
  }
  if (ev.pendingBattle !== undefined && !validBattleSetup(ev.pendingBattle, tileCount)) return false;
  return true;
}

function validBattle(b: unknown, tileCount: number): boolean {
  if (!isRecord(b)) return false;
  if (!isStr(b.id) || !isStr(b.name) || !isStr(b.subtitle) || !isInt(b.tileId, 0, tileCount - 1)) return false;
  if (!isRecord(b.field) || !isStr(b.field.name) || !isStr(b.field.text)) return false;
  if (!BATTLE_PHASES.has(b.phase as string) || !isInt(b.round, 1, 1_000_000)) return false;
  if (!Array.isArray(b.order) || !b.order.every(isStr) || !Array.isArray(b.combatants) || b.combatants.length === 0) return false;
  const ids = new Set<string>();
  let hasPlayer = false;
  for (const c of b.combatants) {
    if (!isRecord(c) || !isStr(c.id) || ids.has(c.id)) return false;
    ids.add(c.id);
    if (!isStr(c.name) || !isStr(c.icon) || (c.side !== 'party' && c.side !== 'enemy') || (c.kind !== 'player' && c.kind !== 'enemy')) return false;
    if (!isNum(c.hp) || !isNum(c.maxHp) || c.maxHp <= 0 || c.hp < 0 || !isNum(c.ac) || !isNum(c.level)) return false;
    if (!Array.isArray(c.statuses) || !c.statuses.every((s) => isRecord(s) && isStr(s.id) && own(STATUSES, s.id) && isNum(s.turns))) return false;
    if (typeof c.alive !== 'boolean') return false;
    if (c.kind === 'player') {
      hasPlayer = true;
      if (!isRecord(c.stats) || !STAT_KEYS.every((k) => isNum((c.stats as Record<string, unknown>)[k]))) return false;
      if (c.resource !== undefined && (!isRecord(c.resource) || !isStr(c.resource.label) || !isNum(c.resource.value) || !isNum(c.resource.max))) return false;
      if (c.usedOnce !== undefined && !Array.isArray(c.usedOnce)) return false;
      if (c.abilityIds !== undefined && !Array.isArray(c.abilityIds)) return false;
    }
  }
  if (!hasPlayer || !b.order.every((id) => isStr(id) && ids.has(id))) return false;
  if (!isInt(b.turnIndex, -1, b.order.length - 1)) return false;
  for (const k of ['actionsLeft', 'bonusLeft', 'logSeq', 'fxSeq', 'enemyCount']) if (!isNum(b[k])) return false;
  if (typeof b.autoSkip !== 'boolean') return false;
  if (!Array.isArray(b.log) || !b.log.every((l) => isRecord(l) && isNum(l.id) && isStr(l.text) && isStr(l.kind))) return false;
  if (!isRecord(b.context) || !isInt(b.context.tileId, 0, tileCount - 1) || !isStr(b.context.source)) return false;
  if (b.fx !== null && b.fx !== undefined) {
    if (!isRecord(b.fx) || !isNum(b.fx.seq) || !Array.isArray(b.fx.results)) return false;
    if (!b.fx.results.every((r) => isRecord(r) && isStr(r.targetId) && isStr(r.text) && isStr(r.kind) && FX_KINDS.has(r.kind))) return false;
  }
  if (b.rewards !== null && b.rewards !== undefined) {
    if (!isRecord(b.rewards) || !isNum(b.rewards.xp) || !isNum(b.rewards.gold) || !Array.isArray(b.rewards.items)) return false;
    if (!b.rewards.items.every((it) => isRecord(it) && isStr(it.id) && own(ITEMS, it.id) && isNum(it.qty))) return false;
    if (b.rewards.companionCut !== undefined && !isNum(b.rewards.companionCut)) return false;
    if (b.rewards.companionName !== undefined && !isStr(b.rewards.companionName)) return false;
  }
  if (b.crits !== undefined && !isNum(b.crits)) return false;
  if (b.critsApplied !== undefined && !isNum(b.critsApplied)) return false;
  if (b.companionId !== undefined && b.companionId !== null && (!isStr(b.companionId) || !COMPANIONS.some((c) => c.id === b.companionId))) return false;
  if (b.companionUsed !== undefined && typeof b.companionUsed !== 'boolean') return false;
  if (b.companionUpgraded !== undefined && typeof b.companionUpgraded !== 'boolean') return false;
  return true;
}

function validWorld(world: unknown): world is GameState['world'] {
  if (!isRecord(world)) return false;
  const { width, height, tiles, regions, roads, seed, startTile } = world;
  if (!isInt(width, 1, 1000) || !isInt(height, 1, 1000)) return false;
  if (!Array.isArray(tiles) || tiles.length !== width * height || !Array.isArray(regions) || regions.length === 0 || !Array.isArray(roads)) return false;
  if (!isNum(seed) || !isInt(startTile, 0, tiles.length - 1)) return false;
  const regionsOk = regions.every((r) => isRecord(r) && isNum(r.id) && isStr(r.name) && isStr(r.subtitle) && isStr(r.desc) && isNum(r.x0) && isNum(r.y0) && isNum(r.x1) && isNum(r.y1));
  if (!regionsOk) return false;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!isRecord(t) || t.id !== i || !isNum(t.x) || !isNum(t.y) || !isNum(t.danger) || !isInt(t.region, 0, regions.length - 1)) return false;
    if (!isStr(t.biome) || !own(BIOME_INFO, t.biome) || !isStr(t.name)) return false;
    if (t.site !== null) {
      if (!isRecord(t.site) || !isStr(t.site.type) || !SITE_TYPES.has(t.site.type) || !isStr(t.site.name) || !isNum(t.site.level) || !isStr(t.site.desc)) return false;
      if (t.site.type === 'town') {
        const town = t.site.town;
        if (!isRecord(town) || !isStr(town.subtitle) || !isStr(town.tavern) || !isStr(town.tavernDesc) || !isStr(town.steward) || ![1, 2, 3].includes(town.marketTier as number)) return false;
      }
    }
    if (t.marketStock !== undefined && (!Array.isArray(t.marketStock) || !t.marketStock.every((id) => isStr(id) && own(ITEMS, id)))) return false;
  }
  if (!roads.every((path) => Array.isArray(path) && path.every((id) => isInt(id, 0, tiles.length - 1)))) return false;
  if (tiles[startTile].biome === 'water') return false;
  return true;
}

function validPlayer(player: unknown): Player | null {
  if (!isRecord(player)) return null;
  if (!isStr(player.name) || !isStr(player.classId) || !isStr(player.ancestryId) || !isStr(player.originId)) return null;
  if (!own(CLASS_MAP, player.classId) || !own(ANCESTRY_MAP, player.ancestryId)) return null;
  if (!isInt(player.level, 1, LEVEL_CAP) || !isNum(player.xp) || player.xp < 0) return null;
  const stats = player.stats;
  if (!isRecord(stats) || !STAT_KEYS.every((k) => isNum(stats[k]))) return null;
  const hp = player.hp;
  for (const k of ['hp', 'resource', 'gold', 'rations', 'blessings'] as const) if (!isNum(player[k]) || (player[k] as number) < 0) return null;
  if (!isNum(hp) || hp < 1) return null;
  if (!isRecord(player.equipment)) return null;
  const eq = player.equipment;
  if (!isStr(eq.weapon) || !own(ITEMS, eq.weapon) || ITEMS[eq.weapon].kind !== 'weapon') return null;
  if (!isStr(eq.armor) || !own(ITEMS, eq.armor) || ITEMS[eq.armor].kind !== 'armor') return null;
  if (eq.trinket !== null && (!isStr(eq.trinket) || !own(ITEMS, eq.trinket) || ITEMS[eq.trinket].kind !== 'trinket')) return null;
  if (!Array.isArray(player.boons) || !player.boons.every(isStr)) return null;
  if (!Array.isArray(player.inventory)) return null;
  if (!player.inventory.every((row) => isRecord(row) && isStr(row.id) && own(ITEMS, row.id) && isInt(row.qty, 1, 1_000_000))) return null;
  const cid = player.companionId;
  if (cid !== null && cid !== undefined && (!isStr(cid) || !COMPANIONS.some((c) => c.id === cid))) return null;
  const rawHired = player.hiredCompanions;
  if (rawHired !== undefined && (!Array.isArray(rawHired) || !rawHired.every((id) => isStr(id) && COMPANIONS.some((c) => c.id === id)))) return null;
  const rawRoads = player.companionRoads;
  if (rawRoads !== undefined && (!isRecord(rawRoads) || !Object.entries(rawRoads).every(([id, n]) => COMPANIONS.some((c) => c.id === id) && isNum(n) && n >= 0))) return null;
  const rawUpgraded = player.upgradedCompanions;
  if (rawUpgraded !== undefined && (!Array.isArray(rawUpgraded) || !rawUpgraded.every((id) => isStr(id) && COMPANIONS.some((c) => c.id === id)))) return null;
  const normalized = player as unknown as Player;
  if (normalized.companionId === undefined) normalized.companionId = null;
  const hired = Array.isArray(rawHired) ? [...new Set(rawHired as string[])] : [];
  if (normalized.companionId && !hired.includes(normalized.companionId)) hired.push(normalized.companionId);
  normalized.hiredCompanions = hired;
  const roads: Record<string, number> = {};
  if (isRecord(rawRoads)) {
    for (const c of COMPANIONS) {
      const n = rawRoads[c.id];
      if (isNum(n) && n >= 0) roads[c.id] = Math.floor(n);
    }
  }
  normalized.companionRoads = roads;
  normalized.upgradedCompanions = Array.isArray(rawUpgraded) ? [...new Set(rawUpgraded as string[])] : [];
  return normalized;
}

function validSaveState(parsed: unknown): GameState | null {
  if (!isRecord(parsed) || parsed.version !== SAVE_VERSION) return null;
  if (parsed.difficulty !== undefined && (!isStr(parsed.difficulty) || !DIFFICULTY_IDS.has(parsed.difficulty))) return null;
  const world = parsed.world;
  const player = validPlayer(parsed.player);
  if (!validWorld(world) || !player) return null;
  const tileCount = world.tiles.length;
  if (!isInt(parsed.tileId, 0, tileCount - 1) || world.tiles[parsed.tileId].biome === 'water') return null;
  if (!isInt(parsed.sanctuaryTileId, 0, tileCount - 1)) return null;
  if (!isNum(parsed.day) || parsed.day < 1 || !isNum(parsed.hour) || parsed.hour < 0 || parsed.hour >= 24) return null;
  if (!isStr(parsed.weather) || !own(WEATHERS, parsed.weather)) return null;
  if (!Array.isArray(parsed.visited) || !parsed.visited.every((id) => isInt(id, 0, tileCount - 1))) return null;
  if (!Array.isArray(parsed.discovered) || !parsed.discovered.every((id) => isInt(id, 0, tileCount - 1))) return null;
  if (!isRecord(parsed.cleared) || !Object.values(parsed.cleared).every((v) => typeof v === 'boolean')) return null;
  if (!Array.isArray(parsed.acceptedOfferIds) || !parsed.acceptedOfferIds.every(isStr)) return null;
  if (!Array.isArray(parsed.journal) || !parsed.journal.every((j) => isRecord(j) && isNum(j.day) && isStr(j.text) && JOURNAL_KINDS.has(j.kind as string))) return null;
  if (!Array.isArray(parsed.quests) || !parsed.quests.every((q) => {
    if (!isRecord(q)) return false;
    if (!isStr(q.id) || !isStr(q.offerId) || !isStr(q.title) || !isStr(q.description) || !isStr(q.giver) || !isStr(q.targetName)) return false;
    if (!QUEST_KINDS.has(q.kind as string) || !isInt(q.targetTileId, 0, tileCount - 1)) return false;
    if (!isNum(q.targetCount) || !isNum(q.progress) || !isNum(q.rewardGold) || !isNum(q.rewardXp)) return false;
    if (typeof q.accepted !== 'boolean' || typeof q.objectiveMet !== 'boolean' || typeof q.claimed !== 'boolean') return false;
    if (q.rewardItem !== undefined && (!isStr(q.rewardItem) || !own(ITEMS, q.rewardItem))) return false;
    if (q.enemyId !== undefined && (!isStr(q.enemyId) || !own(ENEMIES, q.enemyId))) return false;
    if (q.relicItemId !== undefined && (!isStr(q.relicItemId) || !own(ITEMS, q.relicItemId))) return false;
    if (q.siteName !== undefined && !isStr(q.siteName)) return false;
    if (q.epilogue !== undefined && typeof q.epilogue !== 'boolean') return false;
    if (q.companionId !== undefined && (!isStr(q.companionId) || !COMPANIONS.some((c) => c.id === q.companionId))) return false;
    return true;
  })) return null;
  if (!isRecord(parsed.stats)) return null;
  for (const k of GAME_STAT_FIELDS) if (parsed.stats[k] !== undefined && !isNum(parsed.stats[k])) return null;
  if (parsed.pendingLevelUps !== undefined && !isInt(parsed.pendingLevelUps, 0, LEVEL_CAP)) return null;
  if (parsed.pendingBoonChoices !== undefined && parsed.pendingBoonChoices !== null && (!Array.isArray(parsed.pendingBoonChoices) || !parsed.pendingBoonChoices.every((b) => isRecord(b) && isStr(b.id) && BOONS.some((x) => x.id === b.id)))) return null;
  if (parsed.waystones !== undefined && (!Array.isArray(parsed.waystones) || !parsed.waystones.every(isNum))) return null;
  if (parsed.mainQuest !== undefined) {
    const mq = parsed.mainQuest;
    if (!isRecord(mq) || !isInt(mq.stage, 0, 3) || !isInt(mq.spireTileId, 0, tileCount - 1) || !isInt(mq.throneTileId, 0, tileCount - 1)) return null;
    if (typeof mq.endingSeen !== 'boolean' || mq.spireTileId === mq.throneTileId) return null;
    const spire = world.tiles[mq.spireTileId];
    const throne = world.tiles[mq.throneTileId];
    const blockedSite = (t: typeof spire) => t.biome === 'water' || t.site?.type === 'town' || t.site?.type === 'waystone';
    if (blockedSite(spire) || blockedSite(throne)) return null;
  }
  if (parsed.epilogue !== undefined) {
    const ep = parsed.epilogue;
    if (!isRecord(ep) || typeof ep.spireCleared !== 'boolean' || typeof ep.throneCleared !== 'boolean' || typeof ep.crownClaimed !== 'boolean') return null;
  }
  if (parsed.event !== undefined && parsed.event !== null && !validEvent(parsed.event, tileCount)) return null;
  if (parsed.battle !== undefined && parsed.battle !== null && !validBattle(parsed.battle, tileCount)) return null;
  return parsed as unknown as GameState;
}

export function parseSave(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    const state = validSaveState(parsed);
    if (!state) return null;
    // Older saves did not record bound waystones. Recover one from the sanctuary if it is a stone.
    const home = state.world.tiles[state.sanctuaryTileId];
    const known = Array.isArray(state.waystones) ? state.waystones : home?.site?.type === 'waystone' ? [state.sanctuaryTileId] : [];
    state.waystones = [...new Set(known)].filter((id) => typeof id === 'number' && state.world.tiles[id]?.site?.type === 'waystone');
    state.stats = Object.fromEntries(GAME_STAT_FIELDS.map((k) => [k, isNum(state.stats[k]) ? state.stats[k] : 0])) as unknown as GameStats;
    state.pendingLevelUps = isNum(state.pendingLevelUps) ? state.pendingLevelUps : 0;
    state.pendingBoonChoices = state.pendingBoonChoices && state.pendingLevelUps > 0
      ? state.pendingBoonChoices.map((b) => BOONS.find((x) => x.id === b.id)!).filter(Boolean)
      : null;
    state.autoTravel = false;
    state.difficulty = state.difficulty ?? DEFAULT_DIFFICULTY;
    state.notice = state.notice && isRecord(state.notice) && isStr(state.notice.text) ? state.notice : null;
    state.event = state.event ?? null;
    state.battle = state.battle ?? null;
    if (state.battle) {
      if (state.battle.companionId === undefined) state.battle.companionId = state.player.companionId;
      if (state.battle.companionUsed === undefined) state.battle.companionUsed = false;
      if (state.battle.companionUpgraded === undefined) state.battle.companionUpgraded = !!state.battle.companionId && state.player.upgradedCompanions.includes(state.battle.companionId);
    }
    ensureMainQuest(state);
    ensureEpilogue(state);
    return state;
  } catch {
    return null;
  }
}

export function loadGame(): GameState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return parseSave(raw);
  } catch {
    return null;
  }
}

export function deleteSave(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function hasSave(): boolean {
  try {
    return typeof localStorage !== 'undefined' && !!localStorage.getItem(SAVE_KEY);
  } catch {
    return false;
  }
}
