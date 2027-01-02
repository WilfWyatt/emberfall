import { ABILITIES, ANCESTRY_MAP, CLASS_ABILITIES, CLASS_MAP, FIELDS, STATUSES, fieldForBiome, statMod } from './data';
import { ENEMIES, enemyAbility } from './enemies';
import { ITEMS, rollLoot } from './items';
import { derivePlayer, rollDice, rollDie } from './rules';
import { companionById } from './companions';
import type {
  AbilityDef,
  BattleFx,
  BattleRewards,
  BattleSetup,
  BattleState,
  BiomeId,
  Combatant,
  DamageType,
  DiceSpec,
  EnemyDef,
  FieldRule,
  LogEntry,
  Player,
  StatKey,
  StatusId,
  StatusInstance,
} from './types';

export const BASIC_ATTACK_ID = 'basic';

const uid = () => Math.random().toString(36).slice(2, 10);

// ─── Queries ─────────────────────────────────────────────────────────────────
export function currentCombatant(b: BattleState): Combatant | undefined {
  return b.combatants.find((c) => c.id === b.order[b.turnIndex]);
}

export function playerCombatant(b: BattleState): Combatant | undefined {
  return b.combatants.find((c) => c.kind === 'player');
}

export function aliveEnemies(b: BattleState): Combatant[] {
  return b.combatants.filter((c) => c.side === 'enemy' && c.alive);
}

export function aliveParty(b: BattleState): Combatant[] {
  return b.combatants.filter((c) => c.side === 'party' && c.alive);
}

export function findCombatant(b: BattleState, id: string): Combatant | undefined {
  return b.combatants.find((c) => c.id === id);
}

export function hasStatus(c: Combatant, id: StatusId): StatusInstance | undefined {
  return c.statuses.find((s) => s.id === id && s.turns > 0);
}

export function basicAttack(c: Combatant): AbilityDef {
  return {
    id: BASIC_ATTACK_ID,
    name: c.weaponName ? `Attack — ${c.weaponName}` : 'Basic Attack',
    description: 'Strike with your equipped weapon. Restores 1 point of your class resource.',
    icon: 'sword',
    cost: 0,
    costType: 'action',
    target: 'singleFoe',
    roll: { type: 'attack' },
    weapon: true,
    damage: [{ dice: c.weaponDice ?? '1d4', type: c.weaponType ?? 'bludgeoning', addMod: 'attack' }],
    resourceGain: 1,
  };
}

// ─── Logging & effects ───────────────────────────────────────────────────────
function addLog(b: BattleState, kind: LogEntry['kind'], text: string) {
  b.logSeq += 1;
  b.log.push({ id: b.logSeq, kind, text });
  if (b.log.length > 160) b.log.splice(0, b.log.length - 160);
}

function pushFx(b: BattleState, targetId: string, text: string, kind: NonNullable<BattleFx['results']>[number]['kind']) {
  if (!b.fx) b.fx = { seq: b.fxSeq, results: [] };
  b.fx.results.push({ targetId, text, kind });
}

function beginFx(b: BattleState) {
  b.fxSeq += 1;
  b.fx = { seq: b.fxSeq, results: [] };
}

// ─── Combatant builders ──────────────────────────────────────────────────────
export function makePlayerCombatant(player: Player): Combatant {
  const d = derivePlayer(player);
  const cls = CLASS_MAP[player.classId];
  const weapon = ITEMS[player.equipment.weapon];
  const w = weapon && weapon.kind === 'weapon' ? weapon : null;
  const abilities = CLASS_ABILITIES[player.classId].filter((a) => (a.minLevel ?? 1) <= player.level).map((a) => a.id);
  return {
    id: 'player',
    side: 'party',
    kind: 'player',
    name: player.name,
    icon: cls.icon,
    level: player.level,
    hp: Math.max(1, Math.min(player.hp, d.maxHp)),
    maxHp: d.maxHp,
    ac: d.ac,
    statuses: player.blessings > 0 ? [{ id: 'blessed', turns: 3 }] : [],
    alive: true,
    stats: { ...d.stats },
    prof: d.prof,
    spellStat: d.spellStat,
    passives: { ...d.passives },
    weaponId: w?.id ?? 'w_longsword',
    weaponName: w?.name ?? 'Unarmed',
    weaponDice: w?.dice ?? '1d2',
    weaponType: w?.damageType ?? 'bludgeoning',
    weaponBonus: w?.bonus ?? 0,
    weaponCritRange: w?.critRange ?? 20,
    weaponRanged: w?.ranged ?? false,
    weaponBonusDamage: w?.bonusDamage ? w.bonusDamage.map((x) => ({ ...x })) : [],
    weaponOnHit: w?.onHit ? w.onHit.map((x) => ({ ...x })) : [],
    abilityIds: abilities,
    resource: { label: d.resourceLabel, value: Math.max(0, Math.min(player.resource, d.maxResource)), max: d.maxResource },
    ancestryId: player.ancestryId,
    enduranceUsed: false,
    resistances: [...d.resistances],
    usedOnce: [],
  };
}

export function makeEnemyCombatant(def: EnemyDef, index: number, spawn: { elite?: boolean }, rng: () => number, hpMult = 1): Combatant {
  const elite = !!spawn.elite && !def.boss;
  const mult = elite ? 1.5 : 1;
  const hp = Math.max(1, Math.round(def.hp * mult * hpMult));
  const goldRoll = Math.floor(rng() * (def.gold[1] - def.gold[0] + 1)) + def.gold[0];
  return {
    id: `e${index}_${def.id}`,
    side: 'enemy',
    kind: 'enemy',
    name: def.name,
    icon: def.icon,
    level: def.level + (elite ? 1 : 0),
    hp,
    maxHp: hp,
    ac: def.ac + (elite ? 1 : 0),
    statuses: [],
    alive: true,
    enemyId: def.id,
    attackMod: def.attackMod + (elite ? 1 : 0),
    dc: def.dc + (elite ? 1 : 0),
    saveMod: def.saveMod + (elite ? 1 : 0),
    initMod: def.initMod + (elite ? 1 : 0),
    xp: Math.round(def.xp * mult),
    gold: Math.round(goldRoll * mult),
    elite,
    boss: !!def.boss,
    abilities: [...def.abilities],
    statusImmune: def.statusImmune ? [...def.statusImmune] : [],
    regen: def.regen ?? 0,
    regenBlocked: false,
    intent: null,
    resistances: def.resistances ? [...def.resistances] : [],
    usedOnce: [],
  };
}

export function resolveField(fieldId: string | undefined, biome: BiomeId): FieldRule {
  if (fieldId && FIELDS[fieldId]) return FIELDS[fieldId];
  return fieldForBiome(biome);
}

// ─── Enemy AI planning ───────────────────────────────────────────────────────
export function planIntent(b: BattleState, c: Combatant, rng: () => number = Math.random) {
  if (c.side !== 'enemy') return;
  const abilities = (c.abilities ?? []).map((id) => enemyAbility(id)).filter(Boolean);
  const hpPct = c.hp / c.maxHp;
  const allies = aliveEnemies(b);
  const valid = abilities.filter((a) => {
    if (a.ownerHpMax !== undefined && hpPct > a.ownerHpMax) return false;
    if (a.ownerHpMin !== undefined && hpPct < a.ownerHpMin) return false;
    if (a.heal) {
      if (a.target === 'self') return hpPct < 0.96;
      return allies.some((x) => x.hp / x.maxHp < 0.95);
    }
    if (a.target === 'self' && a.statuses?.length) {
      const allActive = a.statuses.every((s) => hasStatus(c, s.id));
      if (allActive) return false;
    }
    return true;
  });
  const pool = valid.length ? valid : abilities;
  const weights = pool.map((a) => a.weight ?? 1);
  const total = weights.reduce((s, w) => s + w, 0);
  let roll = rng() * total;
  let chosen = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      chosen = pool[i];
      break;
    }
  }
  c.intent = { abilityId: chosen.id };
}

// ─── Battle creation ─────────────────────────────────────────────────────────
export function createBattle(setup: BattleSetup, player: Player, biome: BiomeId, rng: () => number = Math.random, enemyHpMult = 1): BattleState {
  const field = resolveField(setup.field, biome);
  const pc = makePlayerCombatant(player);
  const enemies: Combatant[] = [];
  let ei = 0;
  for (const spawn of setup.enemies) {
    const def = ENEMIES[spawn.id];
    if (!def) continue;
    enemies.push(makeEnemyCombatant(def, ei, spawn, rng, enemyHpMult));
    ei++;
  }
  // Disambiguate duplicate names
  const counts: Record<string, number> = {};
  for (const e of enemies) counts[e.name] = (counts[e.name] ?? 0) + 1;
  const seen: Record<string, number> = {};
  for (const e of enemies) {
    if (counts[e.name] > 1) {
      seen[e.name] = (seen[e.name] ?? 0) + 1;
      e.name = `${e.name} ${['I', 'II', 'III', 'IV'][seen[e.name] - 1] ?? seen[e.name]}`;
    }
  }
  const combatants: Combatant[] = [pc, ...enemies];
  const initiative: { id: string; roll: number }[] = combatants.map((c) => ({
    id: c.id,
    roll: rollDie(20, rng) + (c.kind === 'player' ? (c.initMod ?? 0) || initiativeModForPlayer(c) : c.initMod ?? 0),
  }));
  initiative.sort((a, b2) => b2.roll - a.roll);
  const b: BattleState = {
    id: uid(),
    name: setup.name,
    subtitle: setup.subtitle,
    tileId: setup.context.tileId,
    field,
    round: 1,
    turnIndex: -1,
    order: initiative.map((i) => i.id),
    combatants,
    phase: 'active',
    actionsLeft: 1,
    bonusLeft: 1,
    autoSkip: false,
    log: [],
    logSeq: 0,
    fx: null,
    fxSeq: 0,
    rewards: null,
    context: setup.context,
    enemyCount: enemies.length,
    crits: 0,
    critsApplied: 0,
    companionId: player.companionId ?? null,
    companionUsed: false,
    companionUpgraded: !!player.companionId && (player.upgradedCompanions ?? []).includes(player.companionId),
  };
  addLog(b, 'system', `${setup.name} — ${setup.subtitle}`);
  addLog(b, 'info', `Field: ${field.name}. ${field.text}`);
  if (pc.statuses.some((s) => s.id === 'blessed')) addLog(b, 'status', `${pc.name} begins the battle Blessed (+2 attacks and saves, 3 turns).`);
  for (const e of enemies) planIntent(b, e, rng);
  if (combatants.length === 0 || enemies.length === 0) {
    b.phase = 'won';
    b.rewards = computeVictoryRewards(b, rng);
    return b;
  }
  advanceTurn(b, false, rng);
  return b;
}

function initiativeModForPlayer(c: Combatant): number {
  return (c.passives?.initiativeBonus ?? 0) + statMod(c.stats?.agility ?? 10) + (c.ancestryId ? ANCESTRY_MAP[c.ancestryId]?.bonusInitiative ?? 0 : 0);
}

// ─── Turn order & start/end of turn ──────────────────────────────────────────
function finishStatuses(c: Combatant) {
  for (const s of c.statuses) {
    if (s.fresh) s.fresh = false;
    else s.turns -= 1;
  }
  c.statuses = c.statuses.filter((s) => s.turns > 0);
}

/** Apply start-of-turn healing and damage-over-time. Returns false if the creature dies. */
function startCombatantTurn(b: BattleState, c: Combatant): boolean {
  if (!c.alive) return false;
  if (c.side === 'enemy' && c.regen && c.regen > 0) {
    if (!c.regenBlocked && c.hp < c.maxHp) {
      const healed = Math.min(c.regen, c.maxHp - c.hp);
      c.hp += healed;
      addLog(b, 'heal', `${c.name} regenerates ${healed} HP.`);
      pushFx(b, c.id, `+${healed}`, 'heal');
    }
    c.regenBlocked = false;
  }
  for (const s of [...c.statuses]) {
    if (!c.alive) break;
    if (s.id === 'burning' || s.id === 'bleeding') {
      const dmg = Math.max(0, s.value ?? 0);
      if (dmg <= 0) continue;
      const label = s.id === 'burning' ? 'fire' : 'bleed';
      addLog(b, c.side === 'enemy' ? 'hit' : 'enemy', `${c.name} takes ${dmg} ${label} damage.`);
      pushFx(b, c.id, `-${dmg}`, 'damage');
      applyHpDamage(b, c, dmg, s.id === 'burning' ? 'fire' : 'slashing');
      if (s.id === 'burning') c.regenBlocked = true;
    } else if (s.id === 'regeneration') {
      const amt = Math.max(0, s.value ?? 0);
      if (amt > 0 && c.hp < c.maxHp) {
        const healed = Math.min(amt, c.maxHp - c.hp);
        c.hp += healed;
        addLog(b, 'heal', `${c.name} regenerates ${healed} HP.`);
        pushFx(b, c.id, `+${healed}`, 'heal');
      }
    }
  }
  return c.alive;
}

/**
 * Finish the current creature's turn and move to the next living combatant.
 * When starting a battle, pass finishCurrent=false.
 */
export function advanceTurn(b: BattleState, finishCurrent = true, rng: () => number = Math.random) {
  if (b.phase !== 'active') return;
  const prev = b.turnIndex >= 0 ? b.combatants.find((c) => c.id === b.order[b.turnIndex]) : undefined;
  if (finishCurrent && prev) finishStatuses(prev);
  let guard = 0;
  while (guard++ < 60) {
    if (b.phase !== 'active') return;
    const n = b.order.length;
    let nextIndex = -1;
    let wrapped = false;
    for (let step = 1; step <= n; step++) {
      const cand = (Math.max(b.turnIndex, -1) + step) % n;
      if (b.turnIndex >= 0 && cand <= b.turnIndex) wrapped = true;
      const c = b.combatants.find((x) => x.id === b.order[cand]);
      if (c && c.alive) {
        nextIndex = cand;
        break;
      }
    }
    if (nextIndex === -1) {
      checkOutcome(b, rng);
      return;
    }
    if (wrapped) b.round += 1;
    b.turnIndex = nextIndex;
    const c = b.combatants.find((x) => x.id === b.order[nextIndex])!;
    const survives = startCombatantTurn(b, c);
    if (!survives) {
      if (checkOutcome(b, rng)) return;
      continue;
    }
    if (c.side === 'party') {
      b.actionsLeft = 1;
      b.bonusLeft = 1;
      b.autoSkip = !!hasStatus(c, 'stunned');
      if (b.autoSkip) addLog(b, 'status', `${c.name} is Stunned and loses this turn.`);
    } else {
      b.autoSkip = false;
    }
    checkOutcome(b, rng);
    return;
  }
}

/** Returns true when the battle has ended. */
export function checkOutcome(b: BattleState, rng: () => number = Math.random): boolean {
  if (b.phase !== 'active') return true;
  if (aliveEnemies(b).length === 0) {
    b.phase = 'won';
    b.rewards = computeVictoryRewards(b, rng);
    addLog(b, 'system', 'The last foe falls. The field is yours.');
    return true;
  }
  if (aliveParty(b).length === 0) {
    b.phase = 'lost';
    b.rewards = { xp: 0, gold: 0, items: [] };
    addLog(b, 'system', 'The world narrows to a point of light, then goes dark.');
    return true;
  }
  return false;
}

/** Process the current automatic turn (an enemy, or a stunned player). Mutates the battle. */
export function battleAutoStep(b: BattleState, rng: () => number = Math.random) {
  if (b.phase !== 'active') return;
  const c = currentCombatant(b);
  if (!c) return;
  if (!c.alive) {
    advanceTurn(b, false, rng);
    return;
  }
  if (c.side === 'party') {
    // Only reached for a stunned/skipped player turn.
    advanceTurn(b, true, rng);
    return;
  }
  beginFx(b);
  if (hasStatus(c, 'stunned')) {
    addLog(b, 'status', `${c.name} is Stunned and loses its turn.`);
    advanceTurn(b, true, rng);
    return;
  }
  if (!c.intent || !(c.abilities ?? []).includes(c.intent.abilityId)) planIntent(b, c, rng);
  const ab = enemyAbility(c.intent!.abilityId);
  addLog(b, 'enemy', `${c.name} uses ${ab.name}.`);
  executeAbility(b, c, ab, undefined, rng);
  checkOutcome(b, rng);
  if (b.phase !== 'active') return;
  planIntent(b, c, rng);
  advanceTurn(b, true, rng);
}

// ─── Damage, attacks and saves ───────────────────────────────────────────────
const DEBUFF_IDS: StatusId[] = ['burning', 'bleeding', 'poisoned', 'stunned', 'weakened', 'off_balance', 'marked'];

function typeMultiplier(target: Combatant, type: DamageType): number {
  let mult = 1;
  if (target.resistances?.includes(type)) mult *= 0.5;
  if (type === 'fire' && target.side === 'enemy' && target.enemyId) {
    // Enemy vulnerabilities live on the definition; copied to statusImmune only, so read the definition.
    const def = ENEMIES[target.enemyId];
    if (def?.vulnerabilities?.includes(type)) mult *= 2;
    if (def?.resistances?.includes(type) && !target.resistances?.includes(type)) mult *= 0.5;
  } else if (target.side === 'enemy' && target.enemyId) {
    const def = ENEMIES[target.enemyId];
    if (def?.vulnerabilities?.includes(type)) mult *= 2;
    if (def?.resistances?.includes(type) && !target.resistances?.includes(type)) mult *= 0.5;
  }
  return mult;
}

function shieldOf(c: Combatant): number {
  return hasStatus(c, 'shielded')?.value ?? 0;
}

function weaponAttackStatOf(c: Combatant): StatKey {
  const w = ITEMS[c.weaponId ?? ''];
  return w && w.kind === 'weapon' ? w.attackStat : 'might';
}

/** The ability stat modifier used for attack rolls and addMod:'attack' damage. */
function attackStatModOf(c: Combatant, ability: AbilityDef): number {
  if (c.side !== 'party' || !c.stats) return 0;
  let key: StatKey;
  if (ability.id === BASIC_ATTACK_ID || ability.weapon || !ability.attackStat || ability.attackStat === 'weapon') {
    key = weaponAttackStatOf(c);
  } else if (ability.attackStat === 'spell') {
    key = c.spellStat ?? 'intellect';
  } else {
    key = ability.attackStat;
  }
  return statMod(c.stats[key] ?? 10);
}

function spellModOf(c: Combatant): number {
  if (c.side !== 'party' || !c.stats) return 0;
  return statMod(c.stats[c.spellStat ?? 'intellect'] ?? 10);
}

export function spellDcOf(c: Combatant, ability?: AbilityDef): number {
  if (c.side === 'enemy') return (c.dc ?? 10) + (ability?.roll?.dcBonus ?? 0);
  return 8 + (c.prof ?? 0) + spellModOf(c) + (c.passives?.spellBonus ?? 0) + (ability?.roll?.dcBonus ?? 0);
}

interface AttackInfo {
  d20: number;
  attackBonus: number;
  total: number;
  targetAc: number;
  hit: boolean;
  crit: boolean;
  advantage: boolean;
  disadvantage: boolean;
}

function makeAttackRoll(b: BattleState, actor: Combatant, target: Combatant, ability: AbilityDef, rng: () => number): AttackInfo {
  let advantage = !!hasStatus(actor, 'focused') || !!ability.roll?.advantage;
  let disadvantage = !!hasStatus(target, 'evasive');
  if (advantage && disadvantage) {
    advantage = false;
    disadvantage = false;
  }
  let attackBonus: number;
  if (actor.side === 'party') {
    attackBonus = (actor.prof ?? 0) + attackStatModOf(actor, ability) + (ability.weapon ? actor.weaponBonus ?? 0 : 0) + (actor.passives?.attackBonus ?? 0) + (ability.roll?.bonus ?? 0) + (b.field.partyAttack ?? 0);
  } else {
    attackBonus = (actor.attackMod ?? 0) + (ability.roll?.bonus ?? 0) + (b.field.enemyAttack ?? 0);
  }
  if (actor.side === 'party' && ability.attackStat === 'spell') attackBonus += actor.passives?.spellBonus ?? 0;
  if (hasStatus(actor, 'empowered')) attackBonus += 2;
  if (hasStatus(actor, 'blessed')) attackBonus += 2;
  if (hasStatus(actor, 'poisoned')) attackBonus -= 2;
  if (hasStatus(target, 'marked')) attackBonus += 2;
  const targetAc = target.ac + (target.side === 'party' ? b.field.partyAc ?? 0 : b.field.enemyAc ?? 0) - (hasStatus(target, 'off_balance') ? 3 : 0);

  let critThreshold = 20;
  if (actor.side === 'party') critThreshold = Math.min(critThreshold, actor.passives?.critRange ?? 20);
  if (ability.roll?.critRange) critThreshold = Math.min(critThreshold, ability.roll.critRange);
  if (ability.weapon || ability.id === BASIC_ATTACK_ID) critThreshold = Math.min(critThreshold, actor.weaponCritRange ?? 20);

  let d20 = rollDie(20, rng);
  if (advantage || disadvantage) {
    const second = rollDie(20, rng);
    d20 = advantage ? Math.max(d20, second) : Math.min(d20, second);
  }
  const total = d20 + attackBonus;
  const hit = d20 === 20 ? true : d20 === 1 ? false : total >= targetAc;
  const crit = hit && (d20 === 20 || d20 >= critThreshold);
  return { d20, attackBonus, total, targetAc, hit, crit, advantage, disadvantage };
}

function computeDamage(
  actor: Combatant | null,
  target: Combatant,
  specs: DiceSpec[],
  ability: AbilityDef,
  crit: boolean,
  opts: { weaponFlat?: number; half?: boolean } = {},
): { total: number; rawTotal: number; primary: DamageType } {
  let total = 0;
  let rawTotal = 0;
  for (const spec of specs) {
    let roll = rollDice(spec.dice);
    if (crit) roll += rollDice(spec.dice);
    roll += spec.flat ?? 0;
    if (actor && actor.side === 'party') {
      if (spec.addMod === 'spell') roll += spellModOf(actor);
      else if (spec.addMod === 'attack') roll += attackStatModOf(actor, ability);
    }
    roll = Math.max(0, roll);
    rawTotal += roll;
    total += roll * typeMultiplier(target, spec.type);
  }
  if (opts.weaponFlat) total += opts.weaponFlat;
  if (actor && hasStatus(actor, 'empowered')) total += 2;
  if (actor && hasStatus(actor, 'weakened')) total -= 3;
  if (opts.half) total = Math.floor(total / 2);
  total = Math.max(0, Math.round(total));
  const shield = shieldOf(target);
  if (shield > 0 && total > 0) total = Math.max(0, total - shield);
  return { total, rawTotal, primary: specs[0]?.type ?? 'arcane' };
}

function applyHpDamage(b: BattleState, target: Combatant, amount: number, damageType: DamageType): number {
  if (amount <= 0 || !target.alive) return 0;
  const anc = target.ancestryId ? ANCESTRY_MAP[target.ancestryId] : undefined;
  if (target.side === 'party' && anc?.endurance && !target.enduranceUsed && target.hp - amount <= 0) {
    target.hp = 1;
    target.enduranceUsed = true;
    addLog(b, 'system', `${target.name} refuses to fall — Undying leaves them standing with 1 HP.`);
    pushFx(b, target.id, 'Undying!', 'shield');
    return amount;
  }
  target.hp = Math.max(0, target.hp - amount);
  if (damageType === 'fire') target.regenBlocked = true;
  if (target.hp <= 0) {
    target.alive = false;
    addLog(b, 'death', `${target.name} falls.`);
  }
  return amount;
}

function applyStatus(b: BattleState, target: Combatant, id: StatusId, turns: number, value: number | undefined, fresh: boolean): boolean {
  const def = STATUSES[id];
  if (target.statusImmune?.includes(id)) {
    addLog(b, 'status', `${target.name} is immune to ${def.name}.`);
    return false;
  }
  const existing = target.statuses.find((s) => s.id === id && s.turns > 0);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    existing.value = Math.max(existing.value ?? 0, value ?? 0);
    existing.fresh = existing.fresh || fresh;
    addLog(b, 'status', `${target.name}'s ${def.name} is refreshed (${existing.turns} turn${existing.turns === 1 ? '' : 's'}).`);
    return true;
  }
  target.statuses.push({ id, turns, value, fresh });
  addLog(b, 'status', `${target.name} gains ${def.name}${value ? ` ${value}` : ''} for ${turns} turn${turns === 1 ? '' : 's'}.`);
  return true;
}

function removeDebuffs(b: BattleState, c: Combatant): number {
  const removed = c.statuses.filter((s) => DEBUFF_IDS.includes(s.id));
  if (!removed.length) return 0;
  c.statuses = c.statuses.filter((s) => !DEBUFF_IDS.includes(s.id));
  addLog(b, 'heal', `${c.name} is cleansed of ${removed.map((s) => STATUSES[s.id].name).join(', ')}.`);
  pushFx(b, c.id, 'Cleansed', 'heal');
  return removed.length;
}

function gainResource(b: BattleState, c: Combatant, amount: number) {
  if (c.side !== 'party' || !c.resource || amount <= 0) return;
  const gain = Math.min(amount, c.resource.max - c.resource.value);
  if (gain <= 0) return;
  c.resource.value += gain;
  addLog(b, 'info', `${c.name} recovers ${gain} ${c.resource.label}.`);
  pushFx(b, c.id, `+${gain} ${c.resource.label}`, 'shield');
}

function healAmount(actor: Combatant, ability: AbilityDef): number {
  if (!ability.heal) return 0;
  let amt = rollDice(ability.heal.dice) + (ability.heal.flat ?? 0);
  if (actor.side === 'party') {
    if (ability.heal.addMod === 'spell') amt += spellModOf(actor);
    else if (ability.heal.addMod === 'attack') amt += attackStatModOf(actor, ability) + (actor.prof ?? 0) + (ability.weapon || ability.id === BASIC_ATTACK_ID ? 0 : 0) + (actor.passives?.attackBonus ?? 0);
  }
  return Math.max(0, amt);
}

function healCombatant(b: BattleState, target: Combatant, rawAmount: number, sourceLabel: string) {
  const bonus = b.field.healBonus ?? 0;
  const amount = Math.max(0, rawAmount + bonus);
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  if (healed > 0) {
    addLog(b, 'heal', `${target.name} regains ${healed} HP${sourceLabel ? ` from ${sourceLabel}` : ''}.`);
    pushFx(b, target.id, `+${healed}`, 'heal');
  } else {
    addLog(b, 'info', `${target.name} is already at full health.`);
  }
}

function chooseTargets(b: BattleState, actor: Combatant, ability: AbilityDef, chosenTargetId: string | undefined, rng: () => number): Combatant[] {
  if (ability.target === 'self') return [actor];
  if (ability.target === 'allFoes') return actor.side === 'party' ? aliveEnemies(b) : aliveParty(b);
  if (ability.target === 'lowestAlly') {
    const allies = actor.side === 'party' ? aliveParty(b) : aliveEnemies(b);
    if (!allies.length) return [];
    return [[...allies].sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0]];
  }
  const foes = actor.side === 'party' ? aliveEnemies(b) : aliveParty(b);
  if (!foes.length) return [];
  if (chosenTargetId) {
    const found = foes.find((f) => f.id === chosenTargetId);
    if (found) return [found];
  }
  if (actor.side === 'party') return [foes[0]];
  return [foes[Math.floor(rng() * foes.length) % foes.length]];
}

// ─── Ability execution ───────────────────────────────────────────────────────
function resolveAttackOnTarget(b: BattleState, actor: Combatant, ability: AbilityDef, target: Combatant, rng: () => number) {
  const hits = Math.max(1, ability.hits ?? 1);
  const label = ability.id === BASIC_ATTACK_ID ? (actor.weaponName ?? 'weapon') : ability.name;
  const hitKind: LogEntry['kind'] = actor.side === 'party' ? 'hit' : 'enemy';
  let hitAny = false;

  for (let h = 0; h < hits; h++) {
    if (!target.alive) break;
    const res = makeAttackRoll(b, actor, target, ability, rng);
    if (!res.hit) {
      const advNote = res.advantage ? ' with advantage' : res.disadvantage ? ' with disadvantage' : '';
      addLog(b, actor.side === 'party' ? 'miss' : 'enemy', `${actor.name}'s ${label} misses ${target.name}${advNote} (${res.d20} + ${res.attackBonus} = ${res.total} vs AC ${res.targetAc}).`);
      pushFx(b, target.id, 'Miss', 'miss');
      continue;
    }
    let specs: DiceSpec[] = [...(ability.damage ?? [])];
    let weaponFlat = 0;
    if (ability.weapon && actor.side === 'party') {
      specs.push(...(actor.weaponBonusDamage ?? []).map((x) => ({ ...x })));
      weaponFlat = (actor.weaponBonus ?? 0) + (actor.passives?.weaponDamageBonus ?? 0);
    }
    if (!specs.length) specs = [{ dice: '1d4', type: 'bludgeoning', addMod: 'none' }];
    const dmg = computeDamage(actor, target, specs, ability, res.crit, { weaponFlat });
    const actual = applyHpDamage(b, target, dmg.total, dmg.primary);
    if (res.crit) {
      if (actor.side === 'party') b.crits = (b.crits ?? 0) + 1;
      addLog(b, 'crit', `Critical hit! ${actor.name}'s ${label} strikes ${target.name} for ${actual} damage.`);
      pushFx(b, target.id, `CRIT −${actual}`, 'crit');
    } else {
      addLog(b, hitKind, `${actor.name}'s ${label} hits ${target.name} for ${actual} damage.`);
      pushFx(b, target.id, actual === 0 ? 'Resisted' : `−${actual}`, actual === 0 ? 'resist' : 'damage');
    }
    hitAny = true;
    if (!target.alive) break;
    if (ability.weapon && actor.side === 'party' && actor.weaponOnHit?.length) {
      for (const wt of actor.weaponOnHit) applyStatus(b, target, wt.status, wt.turns, wt.value, false);
    }
  }
  if (hitAny && target.alive) {
    for (const st of ability.statuses ?? []) {
      if (st.on === 'target' && (st.chance === undefined || rng() < st.chance)) applyStatus(b, target, st.id, st.turns, st.value, false);
    }
  }
}

function resolveSaveOnTarget(b: BattleState, actor: Combatant, ability: AbilityDef, target: Combatant, rng: () => number) {
  const saveStat: StatKey = ability.roll?.saveStat ?? 'agility';
  const dc = spellDcOf(actor, ability);
  let bonus: number;
  if (target.side === 'party') bonus = statMod(target.stats?.[saveStat] ?? 10) + (target.passives?.saveBonus ?? 0);
  else bonus = target.saveMod ?? 0;
  if (hasStatus(target, 'blessed')) bonus += 2;
  if (hasStatus(target, 'poisoned')) bonus -= 2;
  const d20 = rollDie(20, rng);
  const total = d20 + bonus;
  const success = d20 === 20 ? true : d20 === 1 ? false : total >= dc;
  const statLabel = saveStat.charAt(0).toUpperCase() + saveStat.slice(1);
  addLog(b, success ? 'info' : 'status', `${target.name} ${success ? 'succeeds' : 'fails'} a ${statLabel} save against ${ability.name} (${d20} + ${bonus} = ${total} vs DC ${dc}).`);
  const specs = ability.damage ?? [];
  if (specs.length) {
    const half = success && ability.roll?.halfOnSave !== false;
    const dmg = computeDamage(actor, target, specs, ability, false, { half });
    const actual = applyHpDamage(b, target, dmg.total, dmg.primary);
    addLog(b, actor.side === 'party' ? 'hit' : 'enemy', `${target.name} takes ${actual} ${specs[0]?.type ?? ''} damage${half ? ' (halved on a successful save)' : ''}.`);
    pushFx(b, target.id, success ? `Saved −${actual}` : `−${actual}`, actual === 0 ? 'resist' : success ? 'shield' : 'damage');
    if (success || !target.alive) return;
  } else if (success) {
    pushFx(b, target.id, 'Saved', 'miss');
    return;
  }
  if (target.alive) {
    for (const st of ability.statuses ?? []) {
      if (st.on === 'target' && (st.chance === undefined || rng() < st.chance)) {
        if (applyStatus(b, target, st.id, st.turns, st.value, false) && !specs.length) pushFx(b, target.id, STATUSES[st.id].name, 'status');
      }
    }
  }
}

function resolveNoRollOnTarget(b: BattleState, actor: Combatant, ability: AbilityDef, target: Combatant, rng: () => number) {
  if (ability.heal) {
    healCombatant(b, target, healAmount(actor, ability), ability.name);
  }
  if (ability.damage?.length && target.alive) {
    const hits = Math.max(1, ability.hits ?? 1);
    let totalDealt = 0;
    for (let h = 0; h < hits; h++) {
      if (!target.alive) break;
      const dmg = computeDamage(actor, target, ability.damage, ability, false, {});
      totalDealt += applyHpDamage(b, target, dmg.total, dmg.primary);
    }
    addLog(b, actor.side === 'party' ? 'hit' : 'enemy', `${actor.name}'s ${ability.name} deals ${totalDealt} damage to ${target.name}.`);
    pushFx(b, target.id, totalDealt === 0 ? 'Resisted' : `−${totalDealt}`, totalDealt === 0 ? 'resist' : 'damage');
  }
  if (target.alive) {
    for (const st of ability.statuses ?? []) {
      if (st.on === 'target' && (st.chance === undefined || rng() < st.chance)) {
        if (applyStatus(b, target, st.id, st.turns, st.value, false) && !ability.damage?.length) pushFx(b, target.id, STATUSES[st.id].name, 'status');
      }
    }
  }
}

function executeAbility(b: BattleState, actor: Combatant, ability: AbilityDef, chosenTargetId: string | undefined, rng: () => number) {
  const targets = chooseTargets(b, actor, ability, chosenTargetId, rng);
  const rollType = ability.roll?.type ?? 'none';
  for (const target of targets) {
    if (!target.alive) continue;
    if (rollType === 'attack') resolveAttackOnTarget(b, actor, ability, target, rng);
    else if (rollType === 'save') resolveSaveOnTarget(b, actor, ability, target, rng);
    else resolveNoRollOnTarget(b, actor, ability, target, rng);
  }
  if (ability.cleanse) removeDebuffs(b, actor);
  for (const st of ability.statuses ?? []) {
    if (st.on !== 'self') continue;
    if (applyStatus(b, actor, st.id, st.turns, st.value, true)) {
      pushFx(b, actor.id, STATUSES[st.id].name, st.id === 'shielded' || st.id === 'evasive' ? 'shield' : 'status');
    }
  }
  if (ability.resourceGain && actor.side === 'party') gainResource(b, actor, ability.resourceGain);
}

// ─── Player actions ──────────────────────────────────────────────────────────
export type PlayerAction =
  | { kind: 'basic'; targetId?: string }
  | { kind: 'ability'; abilityId: string; targetId?: string }
  | { kind: 'item'; itemId: string }
  | { kind: 'guard' }
  | { kind: 'flee' }
  | { kind: 'companion' }
  | { kind: 'end' };

export interface PlayerActionResult {
  ok: boolean;
  error?: string;
  consumedItem?: string;
}

function playerTurnReady(b: BattleState): string | null {
  if (b.phase !== 'active') return 'The battle is over.';
  const c = currentCombatant(b);
  if (!c || c.kind !== 'player') return 'It is not your turn.';
  if (!c.alive) return 'You have fallen.';
  if (b.autoSkip) return 'You are stunned and cannot act this turn.';
  return null;
}

function resolveAfterPlayerAction(b: BattleState, rng: () => number) {
  if (checkOutcome(b, rng)) return;
  if (b.actionsLeft <= 0 && b.bonusLeft <= 0) advanceTurn(b, true, rng);
}

function spendAction(b: BattleState, ability: AbilityDef, actor: Combatant): string | null {
  if (actor.resource && ability.cost > actor.resource.value) return `Not enough ${actor.resource.label}.`;
  if (ability.costType === 'action') {
    if (b.actionsLeft <= 0) return 'You have already used your action this turn.';
    b.actionsLeft -= 1;
  } else {
    if (b.bonusLeft <= 0) return 'You have already used your bonus action this turn.';
    b.bonusLeft -= 1;
  }
  if (actor.resource && ability.cost > 0) actor.resource.value -= ability.cost;
  return null;
}

/** Apply a player action. Mutates the battle state. */
export function battlePlayerAction(
  b: BattleState,
  action: PlayerAction,
  inventory: { id: string; qty: number }[] = [],
  rng: () => number = Math.random,
): PlayerActionResult {
  const notReady = playerTurnReady(b);
  if (notReady) return { ok: false, error: notReady };
  const actor = playerCombatant(b)!;

  if (action.kind === 'end') {
    advanceTurn(b, true, rng);
    return { ok: true };
  }

  if (action.kind === 'basic') {
    if (b.actionsLeft <= 0) return { ok: false, error: 'You have already used your action this turn.' };
    const foes = aliveEnemies(b);
    if (!foes.length) return { ok: false, error: 'There is no one left to attack.' };
    const target = action.targetId ? foes.find((f) => f.id === action.targetId) : foes[0];
    if (!target) return { ok: false, error: 'That enemy is already down. Choose another target.' };
    b.actionsLeft -= 1;
    beginFx(b);
    executeAbility(b, actor, basicAttack(actor), target.id, rng);
    resolveAfterPlayerAction(b, rng);
    return { ok: true };
  }

  if (action.kind === 'ability') {
    const ability = ABILITIES[action.abilityId];
    if (!ability) return { ok: false, error: 'Unknown ability.' };
    if (!(actor.abilityIds ?? []).includes(ability.id)) return { ok: false, error: 'You have not learned that technique yet.' };
    if (ability.oncePerBattle && actor.usedOnce?.includes(ability.id)) return { ok: false, error: `${ability.name} can only be used once per battle.` };
    if (ability.costType === 'action' && b.actionsLeft <= 0) return { ok: false, error: 'You have already used your action this turn.' };
    if (ability.costType === 'bonus' && b.bonusLeft <= 0) return { ok: false, error: 'You have already used your bonus action this turn.' };
    if (actor.resource && ability.cost > actor.resource.value) return { ok: false, error: `Not enough ${actor.resource.label} for ${ability.name}.` };
    let targetId: string | undefined;
    if (ability.target === 'singleFoe') {
      const foes = aliveEnemies(b);
      const target = action.targetId ? foes.find((f) => f.id === action.targetId) : foes[0];
      if (!target) return { ok: false, error: 'That enemy is already down. Choose another target.' };
      targetId = target.id;
    }
    const err = spendAction(b, ability, actor);
    if (err) return { ok: false, error: err };
    if (ability.oncePerBattle) {
      actor.usedOnce = actor.usedOnce ?? [];
      actor.usedOnce.push(ability.id);
    }
    beginFx(b);
    addLog(b, 'player', `${actor.name} uses ${ability.name}.`);
    executeAbility(b, actor, ability, targetId, rng);
    resolveAfterPlayerAction(b, rng);
    return { ok: true };
  }

  if (action.kind === 'guard') {
    if (b.actionsLeft <= 0) return { ok: false, error: 'You have already used your action this turn.' };
    b.actionsLeft -= 1;
    beginFx(b);
    addLog(b, 'player', `${actor.name} takes a defensive stance.`);
    applyStatus(b, actor, 'evasive', 1, undefined, true);
    pushFx(b, actor.id, 'Guard', 'shield');
    resolveAfterPlayerAction(b, rng);
    return { ok: true };
  }

  if (action.kind === 'companion') {
    const id = b.companionId ?? null;
    const companion = companionById(id);
    if (!companion) return { ok: false, error: 'No companion travels with you.' };
    if (b.companionUsed) return { ok: false, error: `${companion.name} has already used their support action this fight.` };
    if (b.bonusLeft <= 0) return { ok: false, error: 'You have already used your bonus action this turn.' };
    b.bonusLeft -= 1;
    b.companionUsed = true;
    const upgraded = !!b.companionUpgraded;
    beginFx(b);
    addLog(b, 'player', `${companion.name} uses ${companion.support.name}${upgraded ? ' (upgraded)' : ''}.`);
    if (companion.id === 'tamsin') {
      const shield = upgraded ? 6 : 4;
      if (applyStatus(b, actor, 'shielded', 2, shield, true)) pushFx(b, actor.id, `Shielded ${shield}`, 'shield');
    } else if (companion.id === 'lira') {
      healCombatant(b, actor, upgraded ? rollDice('3d8') + 8 : rollDice('2d8') + 4, companion.name);
      removeDebuffs(b, actor);
    } else if (companion.id === 'kael') {
      const turns = upgraded ? 3 : 2;
      for (const foe of aliveEnemies(b)) {
        if (applyStatus(b, foe, 'off_balance', turns, 0, false)) pushFx(b, foe.id, 'Off Balance', 'status');
      }
    } else if (companion.id === 'oren') {
      const turns = upgraded ? 3 : 2;
      if (applyStatus(b, actor, 'empowered', turns, undefined, true)) pushFx(b, actor.id, 'Empowered', 'status');
    }
    resolveAfterPlayerAction(b, rng);
    return { ok: true };
  }

  if (action.kind === 'flee') {
    if (b.context.fleeable === false) return { ok: false, error: 'There is no way out of this fight. You must see it through.' };
    if (b.actionsLeft <= 0) return { ok: false, error: 'You have already used your action this turn.' };
    b.actionsLeft -= 1;
    beginFx(b);
    const agi = statMod(actor.stats?.agility ?? 10);
    const roll = rollDie(20, rng);
    const total = roll + agi;
    if (total >= 12) {
      b.phase = 'fled';
      b.rewards = { xp: 0, gold: 0, items: [] };
      addLog(b, 'system', `${actor.name} breaks away and escapes (${roll} + ${agi} = ${total} vs DC 12).`);
      pushFx(b, actor.id, 'Escaped', 'shield');
      return { ok: true };
    }
    addLog(b, 'miss', `${actor.name} fails to escape (${roll} + ${agi} = ${total} vs DC 12).`);
    resolveAfterPlayerAction(b, rng);
    return { ok: true };
  }

  if (action.kind === 'item') {
    const item = ITEMS[action.itemId];
    if (!item || item.kind !== 'consumable') return { ok: false, error: 'That is not a usable item.' };
    if (!item.usableInBattle) return { ok: false, error: `${item.name} cannot be used in battle.` };
    const owned = inventory.find((r) => r.id === item.id && r.qty > 0);
    if (!owned) return { ok: false, error: `You have no ${item.name}.` };
    if (b.actionsLeft <= 0) return { ok: false, error: 'You have already used your action this turn.' };
    const use = item.use;
    if (use.effect === 'resource' && actor.resource && actor.resource.value >= actor.resource.max) return { ok: false, error: `Your ${actor.resource.label} is already full.` };
    if (use.effect === 'cleanse' && !actor.statuses.some((s) => DEBUFF_IDS.includes(s.id))) return { ok: false, error: 'You have no debuffs to cleanse.' };
    b.actionsLeft -= 1;
    beginFx(b);
    addLog(b, 'player', `${actor.name} uses ${item.name}.`);
    if (use.effect === 'heal') {
      healCombatant(b, actor, rollDice(use.dice ?? '1d4') + (use.flat ?? 0), item.name);
    } else if (use.effect === 'resource') {
      gainResource(b, actor, use.amount ?? 0);
    } else if (use.effect === 'cleanse') {
      removeDebuffs(b, actor);
    } else if (use.effect === 'buff' && use.status) {
      if (applyStatus(b, actor, use.status, use.turns ?? 2, undefined, true)) pushFx(b, actor.id, STATUSES[use.status].name, 'shield');
    } else if (use.effect === 'bomb') {
              const dmgType = use.damageType ?? 'fire';
        const dc = use.saveDc ?? 13;
      for (const foe of aliveEnemies(b)) {
        let saveBonus = foe.saveMod ?? 0;
        if (hasStatus(foe, 'blessed')) saveBonus += 2;
        if (hasStatus(foe, 'poisoned')) saveBonus -= 2;
        const d20 = rollDie(20, rng);
        const saved = d20 + saveBonus >= dc;
        let raw = rollDice(use.dice ?? '2d6');
        if (saved) raw = Math.floor(raw / 2);
        let total = Math.round(raw * typeMultiplier(foe, dmgType));
        const shield = shieldOf(foe);
        if (shield > 0) total = Math.max(0, total - shield);
        const actual = applyHpDamage(b, foe, total, dmgType);
        addLog(b, saved ? 'info' : 'hit', `${foe.name} ${saved ? 'halves' : 'suffers'} ${item.name}: ${actual} ${dmgType} damage.`);
        pushFx(b, foe.id, saved ? `Saved −${actual}` : `−${actual}`, actual === 0 ? 'resist' : saved ? 'shield' : 'damage');
      }
    }
    resolveAfterPlayerAction(b, rng);
    return { ok: true, consumedItem: item.id };
  }

  return { ok: false, error: 'Unknown action.' };
}

// ─── Rewards ─────────────────────────────────────────────────────────────────
function computeVictoryRewards(b: BattleState, rng: () => number): BattleRewards {
  let xp = b.context.bonusXp ?? 0;
  let gold = b.context.bonusGold ?? 0;
  const items: Record<string, number> = {};
  const add = (id: string, qty = 1) => {
    items[id] = (items[id] ?? 0) + qty;
  };
  for (const c of b.combatants.filter((x) => x.side === 'enemy')) {
    xp += c.xp ?? 0;
    gold += c.gold ?? 0;
    const def = c.enemyId ? ENEMIES[c.enemyId] : null;
    if (def?.loot?.length) {
      if (rng() < (c.elite ? 0.85 : 0.55)) add(def.loot[Math.floor(rng() * def.loot.length)]);
      if (c.boss) add(def.loot[Math.floor(rng() * def.loot.length)]);
    }
  }
  for (const id of b.context.guaranteedLoot ?? []) add(id);
  if (b.context.mainQuest === 'spire') add('shard_ember');
  if (b.context.mainQuest === 'throne') add('shard_hollow');
  const tier = b.context.lootTier ?? 1;
  const alwaysLoot = b.context.source === 'site' || b.context.source === 'lair' || b.context.source === 'hunt' || b.context.source === 'camp' || !!b.context.boss;
  if (alwaysLoot || rng() < 0.5) {
    for (const l of rollLoot(tier, rng, b.context.boss ? 2 : 1)) add(l.id, l.qty);
  }
  return { xp, gold, items: Object.entries(items).map(([id, qty]) => ({ id, qty })) };
}
