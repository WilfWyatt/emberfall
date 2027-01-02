import {
  ANCESTRY_MAP,
  BOONS,
  CLASS_MAP,
  DEFAULT_STATS,
  LEVEL_CAP,
  ORIGIN_MAP,
  modStr,
  statMod,
  xpForNext,
} from './data';
import { ITEMS } from './items';
import { companionById } from './companions';
import { STAT_KEYS, STAT_NAMES } from './types';
import type { AncestryId, ArmorDef, BoonDef, ClassId, DerivedStats, ItemDef, PassiveBonuses, Player, StatKey, Stats, TrinketDef, WeaponDef } from './types';

export const EMPTY_PASSIVES: PassiveBonuses = {
  attackBonus: 0,
  acBonus: 0,
  hpBonus: 0,
  resourceBonus: 0,
  saveBonus: 0,
  spellBonus: 0,
  initiativeBonus: 0,
  critRange: 20,
  weaponDamageBonus: 0,
};

export function rollDie(sides: number, rng: () => number = Math.random): number {
  return Math.floor(rng() * sides) + 1;
}

/** Roll a dice expression such as "2d6+3". A bare number is returned as-is. */
export function rollDice(expr: string, rng: () => number = Math.random): number {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(expr.replace(/\s/g, ''));
  if (!m) {
    const flat = Number(expr);
    return Number.isFinite(flat) ? flat : 0;
  }
  const count = Number(m[1]);
  const sides = Number(m[2]);
  const bonus = m[3] ? Number(m[3]) : 0;
  let total = bonus;
  for (let i = 0; i < count; i++) total += rollDie(sides, rng);
  return total;
}

export function weaponOf(player: Player): WeaponDef {
  const w = ITEMS[player.equipment.weapon];
  if (w && w.kind === 'weapon') return w;
  return ITEMS.w_longsword as WeaponDef;
}

export function armorOf(player: Player): ArmorDef {
  const a = ITEMS[player.equipment.armor];
  if (a && a.kind === 'armor') return a;
  return ITEMS.a_garb as ArmorDef;
}

export function trinketOf(player: Player): TrinketDef | null {
  if (!player.equipment.trinket) return null;
  const t = ITEMS[player.equipment.trinket];
  return t && t.kind === 'trinket' ? t : null;
}

export function derivePlayer(player: Player): DerivedStats {
  const cls = CLASS_MAP[player.classId];
  const anc = ANCESTRY_MAP[player.ancestryId];
  const armor = armorOf(player);
  const weapon = weaponOf(player);
  const trinket = trinketOf(player);
  const companion = companionById(player.companionId);
  const effectiveStats: Stats = { ...player.stats };
  if (companion) {
    for (const [k, v] of Object.entries(companion.statBonuses)) {
      const key = k as StatKey;
      effectiveStats[key] += v as number;
    }
  }
  const mods = Object.fromEntries(STAT_KEYS.map((k) => [k, statMod(effectiveStats[k])])) as Record<StatKey, number>;
  const prof = 2 + Math.floor((player.level - 1) / 4);
  const passives: PassiveBonuses = { ...EMPTY_PASSIVES };
  for (const id of player.boons) {
    const boon = BOONS.find((b) => b.id === id);
    if (!boon?.passives) continue;
    for (const [k, v] of Object.entries(boon.passives)) {
      const key = k as keyof PassiveBonuses;
      if (key === 'critRange') passives.critRange = Math.min(passives.critRange, v as number);
      else passives[key] = (passives[key] as number) + (v as number);
    }
  }
  if (trinket) {
    for (const [k, v] of Object.entries(trinket.passives)) {
      const key = k as keyof PassiveBonuses;
      if (key === 'critRange') passives.critRange = Math.min(passives.critRange, v as number);
      else passives[key] = (passives[key] as number) + (v as number);
    }
  }
  const vitMod = mods.vitality;
  const maxHp = Math.max(5, cls.hpBase + vitMod * 2 + (player.level - 1) * Math.max(2, cls.hpGain + vitMod) + (anc.bonusHp ?? 0) + passives.hpBonus);
  const maxResource = Math.max(1, cls.resource.base + cls.resource.perLevel * (player.level - 1) + mods[cls.primary[0]] + (anc.bonusResource ?? 0) + passives.resourceBonus);
  const ac = armor.baseAc + Math.min(mods.agility, armor.maxDex ?? 99) + (armor.bonus ?? 0) + passives.acBonus + (anc.bonusAc ?? 0);
  const resistances = Array.from(new Set([...(anc.resistances ?? []), ...(armor.resistances ?? []), ...(trinket?.resistances ?? [])]));
  const spellMod = mods[cls.spellStat];
  const weaponAttackMod = prof + mods[weapon.attackStat] + (weapon.bonus ?? 0) + passives.attackBonus;
  const weaponDamageMod = mods[weapon.attackStat] + (weapon.bonus ?? 0) + passives.weaponDamageBonus;
  return {
    stats: { ...effectiveStats },
    mods,
    prof,
    maxHp,
    ac,
    maxResource,
    resourceLabel: cls.resource.label,
    spellStat: cls.spellStat,
    spellMod,
    weaponAttackMod,
    weaponDamageMod,
    initiative: mods.agility + passives.initiativeBonus + (anc.bonusInitiative ?? 0),
    passives,
    resistances,
  };
}

/**
 * Lines that show what a companion changes on the character sheet.
 * Compares your current numbers with your numbers while that companion travels with you.
 * Returns an empty list when no number changes.
 */
export function companionChanges(player: Player, companionId: string): string[] {
  const before = derivePlayer({ ...player, companionId: null });
  const after = derivePlayer({ ...player, companionId });
  const lines: string[] = [];
  const diff = (label: string, a: number, b: number, signed = false) => {
    if (a === b) return;
    lines.push(`${label} ${signed ? modStr(a) : a} → ${signed ? modStr(b) : b}`);
  };
  diff('Max HP', before.maxHp, after.maxHp);
  diff('AC', before.ac, after.ac);
  diff(CLASS_MAP[player.classId].resource.label, before.maxResource, after.maxResource);
  diff('Weapon attack', before.weaponAttackMod, after.weaponAttackMod, true);
  diff('Weapon damage', before.weaponDamageMod, after.weaponDamageMod, true);
  if (CASTER_CLASSES.includes(player.classId)) diff('Spell attack', before.spellMod, after.spellMod, true);
  diff('Initiative', before.initiative, after.initiative, true);
  for (const k of STAT_KEYS) {
    if (before.mods[k] === after.mods[k]) continue;
    lines.push(`${STAT_NAMES[k]} checks ${modStr(before.mods[k])} → ${modStr(after.mods[k])}`);
    if (k === 'agility') lines.push(`Flee ${modStr(before.mods.agility)} → ${modStr(after.mods.agility)}`);
  }
  return lines;
}

export interface GearChangeLine {
  text: string;
  delta: number;
}

function diceAverage(expr: string): number {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(expr.replace(/\s/g, ''));
  if (!m) return Number(expr) || 0;
  return (Number(m[1]) * (Number(m[2]) + 1)) / 2 + (m[3] ? Number(m[3]) : 0);
}

function damageAverage(weapon: WeaponDef, mod: number): number {
  let total = diceAverage(weapon.dice) + mod;
  for (const d of weapon.bonusDamage ?? []) total += diceAverage(d.dice) + (d.flat ?? 0);
  return total;
}

function damageRollText(weapon: WeaponDef, mod: number): string {
  const base = `${weapon.dice}${mod !== 0 ? modStr(mod) : ''}`;
  const extras = (weapon.bonusDamage ?? []).map((d) => `+${d.dice} ${d.type}`);
  return extras.length ? `${base} ${extras.join(' ')}` : base;
}

/**
 * Lines that show what equipping an item changes: AC, attack and damage.
 * Compares your current numbers with your numbers while the item is in its slot.
 * Also compares spell attack for caster classes.
 */
export function gearChanges(player: Player, itemId: string): { against: string | null; lines: GearChangeLine[] } {
  const item = ITEMS[itemId];
  if (!item || (item.kind !== 'weapon' && item.kind !== 'armor' && item.kind !== 'trinket')) return { against: null, lines: [] };
  const slot = item.kind;
  const prevId = player.equipment[slot];
  const against = prevId ? ITEMS[prevId]?.name ?? null : null;
  if (prevId === itemId) return { against, lines: [] };
  const afterPlayer: Player = { ...player, equipment: { ...player.equipment, [slot]: itemId } };
  const before = derivePlayer(player);
  const after = derivePlayer(afterPlayer);
  const beforeWeapon = weaponOf(player);
  const afterWeapon = weaponOf(afterPlayer);
  const lines: GearChangeLine[] = [];
  const add = (text: string, delta: number) => {
    if (text) lines.push({ text, delta });
  };
  if (before.ac !== after.ac) add(`AC ${before.ac} → ${after.ac}`, after.ac - before.ac);
  if (before.weaponAttackMod !== after.weaponAttackMod) add(`Attack ${modStr(before.weaponAttackMod)} → ${modStr(after.weaponAttackMod)}`, after.weaponAttackMod - before.weaponAttackMod);
  const beforeDamage = damageRollText(beforeWeapon, before.weaponDamageMod);
  const afterDamage = damageRollText(afterWeapon, after.weaponDamageMod);
  if (beforeDamage !== afterDamage) add(`Damage ${beforeDamage} → ${afterDamage}`, damageAverage(afterWeapon, after.weaponDamageMod) - damageAverage(beforeWeapon, before.weaponDamageMod));
  if (CASTER_CLASSES.includes(player.classId)) {
    const spellBefore = before.prof + before.spellMod + before.passives.spellBonus;
    const spellAfter = after.prof + after.spellMod + after.passives.spellBonus;
    if (spellBefore !== spellAfter) add(`Spell attack ${modStr(spellBefore)} → ${modStr(spellAfter)}`, spellAfter - spellBefore);
  }
  return { against, lines };
}

export function unmetRequirements(stats: Stats, item: ItemDef): string[] {
  if (item.kind !== 'weapon' && item.kind !== 'armor') return [];
  const req = item.requires;
  if (!req) return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(req)) {
    const key = k as StatKey;
    if (stats[key] < (v as number)) out.push(`${key[0].toUpperCase() + key.slice(1)} ${v}`);
  }
  return out;
}

export function newPlayer(opts: {
  name: string;
  ancestryId: AncestryId;
  classId: ClassId;
  originId: string;
  allocated: Stats;
}): Player {
  const cls = CLASS_MAP[opts.classId];
  const anc = ANCESTRY_MAP[opts.ancestryId];
  const origin = ORIGIN_MAP[opts.originId] ?? { id: 'wanderer', name: 'Wanderer', description: '', stat: 'vitality' as StatKey, goldBonus: 0 };
  const stats: Stats = { ...DEFAULT_STATS };
  for (const k of STAT_KEYS) stats[k] = 10 + (opts.allocated[k] ?? 0) + (anc.bonuses[k] ?? 0);
  stats[origin.stat] += 1;
  const inv: { id: string; qty: number }[] = [];
  const addInv = (id: string, qty: number) => {
    const row = inv.find((r) => r.id === id);
    if (row) row.qty += qty;
    else inv.push({ id, qty });
  };
  for (const it of cls.startingItems) addInv(it.id, it.qty);
  for (const it of origin.items ?? []) addInv(it.id, it.qty);
  const player: Player = {
    name: opts.name.trim() || 'Wayfarer',
    ancestryId: opts.ancestryId,
    classId: opts.classId,
    originId: origin.id,
    level: 1,
    xp: 0,
    stats,
    hp: 1,
    resource: 1,
    gold: cls.startingGold + origin.goldBonus,
    rations: 4 + (origin.rations ?? 0),
    blessings: 0,
    equipment: { weapon: cls.startingWeapon, armor: cls.startingArmor, trinket: cls.startingTrinket ?? null },
    inventory: inv,
    boons: [],
    companionId: null,
    hiredCompanions: [],
    companionRoads: {},
    upgradedCompanions: [],
  };
  const d = derivePlayer(player);
  player.hp = d.maxHp;
  player.resource = d.maxResource;
  return player;
}

export function randomName(ancestryId: AncestryId, rng: () => number = Math.random): string {
  const pools: Record<AncestryId, { first: string[]; last: string[] }> = {
    human: { first: ['Alden', 'Bryn', 'Celia', 'Dain', 'Elowen', 'Gareth', 'Isolde', 'Jorah', 'Kael', 'Liora', 'Mercer', 'Nadia', 'Oren', 'Perrin', 'Rhea', 'Talia'], last: ['Ashdown', 'Briarwood', 'Crane', 'Dunmore', 'Fallow', 'Greaves', 'Harrow', 'Larkspur', 'Marlowe', 'Thorne', 'Vale', 'Whitlock'] },
    elf: { first: ['Aelith', 'Caelen', 'Elarian', 'Faelar', 'Ithil', 'Lirael', 'Maelis', 'Naivara', 'Sylwen', 'Thalion', 'Vala', 'Yllaria'], last: ['of the Green', 'Duskwalker', 'Moonwhisper', 'Silverbrook', 'Starleaf', 'Therandel', 'Windmere'] },
    dwarf: { first: ['Brakk', 'Dagna', 'Grim', 'Helga', 'Korgan', 'Morga', 'Rurik', 'Sigrun', 'Thrain', 'Torvald', 'Ulfgar', 'Vondal'], last: ['Anvilborn', 'Coalheart', 'Deepdelve', 'Emberforge', 'Ironbraid', 'Stonehand', 'Underhall'] },
    orc: { first: ['Argha', 'Bruk', 'Dorn', 'Ghaz', 'Hesk', 'Ika', 'Karn', 'Morg', 'Oshka', 'Ruk', 'Thokk', 'Usha'], last: ['Ashborn', 'Bonecleaver', 'Emberhide', 'Foehammer', 'Grimtusk', 'Redmark', 'Stormjaw'] },
    halfling: { first: ['Bilby', 'Cora', 'Dodd', 'Fenna', 'Gilly', 'Hob', 'Lila', 'Merry', 'Nib', 'Pip', 'Posy', 'Tobbin'], last: ['Barleycorn', 'Cloverbank', 'Goodbarrel', 'Hearthstone', 'Kettleworth', 'Underbough', 'Warmkettle'] },
  };
  const p = pools[ancestryId];
  return `${p.first[Math.floor(rng() * p.first.length)]} ${p.last[Math.floor(rng() * p.last.length)]}`;
}

const CASTER_CLASSES: ClassId[] = ['mage', 'cleric'];

export function rollBoonChoices(player: Player, newLevel: number, rng: () => number = Math.random): BoonDef[] {
  const pool = BOONS.filter((b) => (b.minLevel ?? 1) <= newLevel && (!b.magicOnly || CASTER_CLASSES.includes(player.classId)));
  const statBoons = pool.filter((b) => b.stats);
  const otherBoons = pool.filter((b) => !b.stats);
  const chosen: BoonDef[] = [];
  const take = (arr: BoonDef[]) => {
    if (!arr.length) return;
    const idx = Math.floor(rng() * arr.length);
    const [b] = arr.splice(idx, 1);
    chosen.push(b);
  };
  const others = [...otherBoons];
  const stats = [...statBoons];
  // One stat option, two others (or best available)
  take(stats);
  take(others);
  take(others);
  while (chosen.length < 3) {
    if (stats.length) take(stats);
    else if (others.length) take(others);
    else break;
  }
  // Shuffle so the stat option is not always first
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  return chosen;
}

/** Total XP needed to reach a level from level 1. */
export function xpToReach(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpForNext(l);
  return total;
}

export function xpProgress(player: Player): { current: number; needed: number; pct: number } {
  if (player.level >= LEVEL_CAP) return { current: 1, needed: 1, pct: 100 };
  const base = xpToReach(player.level);
  const needed = xpForNext(player.level);
  const current = Math.max(0, player.xp - base);
  return { current, needed, pct: Math.min(100, Math.round((current / needed) * 100)) };
}

export function itemStatLine(item: ItemDef): string {
  if (item.kind === 'weapon') {
    const parts = [`${item.dice} ${item.damageType}`, item.attackStat[0].toUpperCase() + item.attackStat.slice(1)];
    if (item.bonus) parts.push(`+${item.bonus}`);
    if (item.critRange) parts.push(`crit ${item.critRange}–20`);
    if (item.ranged) parts.push('ranged');
    return parts.join(' · ');
  }
  if (item.kind === 'armor') {
    const dex = item.maxDex === 0 ? 'no Agility' : item.maxDex === undefined ? '+ Agility' : `+ Agility (max +${item.maxDex})`;
    const bonus = item.bonus ? `+${item.bonus} ` : '';
    return `${bonus}AC ${item.baseAc} ${dex}`;
  }
  if (item.kind === 'trinket') return 'Trinket';
  return '';
}
