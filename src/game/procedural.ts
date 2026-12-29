import { ITEMS, rollLoot } from './items';
import { buildEncounter } from './enemies';
import type { BattleSetup, BiomeId, EventChoice, GameEvent } from './types';
import type { EventCtx } from './events';

const pick = <T,>(rng: () => number, arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const evId = () => `ev_${Math.random().toString(36).slice(2, 10)}`;

const ADJ = ['Whispering', 'Hollow', 'Gilded', 'Drowned', 'Restless', 'Crooked', 'Sleeping', 'Burning', 'Unquiet', 'Moonlit', 'Thorned', 'Forgotten', 'Hungry', 'Pale', 'Wandering', 'Sundered'];

interface Creature {
  text: string;
  /** True when the creature is more than one person, like a pair of ghosts. */
  plural?: boolean;
}

const CREATURES: Creature[] = [
  { text: 'a one-eyed crow' }, { text: 'a fox with silver-tipped ears' }, { text: 'a pilgrim who casts no shadow' }, { text: 'a brass automaton missing one arm' },
  { text: 'a child carrying a lantern that burns green' }, { text: 'a knight whose armor is full of seawater' }, { text: 'a talking stag' },
  { text: 'a peddler with seven rings on six fingers' }, { text: 'a blind cartographer' }, { text: 'a hedge-witch with a kettle that sings' },
  { text: 'a fleeing scribe' }, { text: 'a pair of quarrelling ghosts', plural: true }, { text: 'a man with a map tattooed on his head' }, { text: "a goat wearing a bishop's stole" },
];

/** Words and verb forms that agree with a singular or a plural creature. */
function terms(c: Creature) {
  const plural = !!c.plural;
  return {
    plural,
    it: plural ? 'they' : 'it',
    its: plural ? 'their' : 'its',
    is: plural ? 'are' : 'is',
    I: plural ? 'We' : 'I',
    Iam: plural ? 'We are' : 'I am',
    mine: plural ? 'ours' : 'mine',
    palm: plural ? 'palms' : 'palm',
    v: (singular: string, pluralForm = `${singular}s`) => (plural ? pluralForm : singular),
  };
}

const OBJECTS = [
  { noun: 'an iron chest with no keyhole', short: 'chest', icon: 'gem', where: 'half-buried at the foot of a leaning waymarker' },
  { noun: 'a bundle wrapped in oilcloth', short: 'bundle', icon: 'gem', where: 'propped against a boundary stone' },
  { noun: 'a stone bowl full of clean water', short: 'bowl', icon: 'gem', where: 'set on a flat rock in the middle of the path' },
  { noun: 'a small brass lantern, still burning', short: 'lantern', icon: 'flame', where: 'hanging from a fence post with no fence' },
  { noun: 'a saddlebag stuffed with oddments', short: 'saddlebag', icon: 'gem', where: 'dropped beside a fresh set of hoofprints' },
];

const DOORS = [
  { noun: 'a low stone door set into a hillside', detail: 'Runes crawl across its lintel like slow ants.' },
  { noun: 'a free-standing arch of black stone', detail: 'The country beyond it looks like the country before it, only quieter.' },
  { noun: 'a cellar hatch in the middle of an empty field', detail: 'Something is breathing underneath it, slow and patient.' },
  { noun: 'a door of green glass grown out of an old stump', detail: 'Your reflection in it blinks a moment after you do.' },
];

const BEASTS: Record<BiomeId, string[]> = {
  plains: ['a lame grey wolf', 'a young stag with a torn ear', 'a mud-caked bog pony'],
  meadow: ['a lame grey wolf', 'a young stag with a torn ear', 'a badger the size of a barrel'],
  forest: ['a lame grey wolf', 'a yearling bear', 'a black stag with silver eyes'],
  pine: ['a frost-white wolf', 'a young elk', 'a lame grey wolf'],
  hills: ['a mountain ram with a broken horn', 'a lean grey wolf'],
  mountain: ['a snow leopard with a torn paw', 'a mountain ram with a broken horn'],
  marsh: ['a heron with a broken wing', 'a giant otter', 'a lame grey wolf'],
  desert: ['a sand-coloured jackal', 'a horned viper'],
  tundra: ['a frost-white wolf', 'a young musk ox'],
  water: ['a grey wolf'],
};

interface Scale {
  gold: number;
  xp: number;
  dc: number;
  itemId: string;
}

function scaleFor(ctx: EventCtx, rng: () => number): Scale {
  const d = ctx.tile.danger;
  const loot = rollLoot(d, rng, 1)[0];
  return {
    gold: 9 + d * 7 + Math.floor(rng() * 9),
    xp: 12 + d * 8 + Math.floor(rng() * 8),
    dc: 11 + Math.floor(d * 0.8),
    itemId: loot?.id ?? 'potion_minor',
  };
}

function eventBattle(ctx: EventCtx, rng: () => number, name: string, subtitle: string, bonusGold = 0, bonusXp = 10): BattleSetup {
  const spawns = buildEncounter(ctx.tile.danger, ctx.tile.biome, rng, 'standard');
  return {
    name,
    subtitle,
    enemies: spawns,
    context: {
      tileId: ctx.tile.id,
      source: 'event',
      bonusXp,
      bonusGold,
      lootTier: ctx.tile.danger,
    },
  };
}

const leaveChoice = (text = 'You leave it where it lies and walk on.'): EventChoice => ({
  id: 'leave',
  label: 'Walk away',
  tone: 'safe',
  outcome: { text, tone: 'neutral' },
});

// ─── A: The Watched Prize ────────────────────────────────────────────────────
function watchedPrize(ctx: EventCtx, rng: () => number): GameEvent {
  const s = scaleFor(ctx, rng);
  const adj = pick(rng, ADJ);
  const obj = pick(rng, OBJECTS);
  const watcher = pick(rng, CREATURES);
  const w = terms(watcher);
  const item = ITEMS[s.itemId].name;
  const d = ctx.tile.danger;
  const dcI = s.dc + Math.floor(rng() * 2);
  const dcP = s.dc + 1 + Math.floor(rng() * 2);
  const dcA = s.dc + Math.floor(rng() * 2);
  const gold = s.gold;
  return {
    id: evId(),
    title: `The ${adj} ${obj.short}`,
    kicker: 'A random encounter',
    icon: obj.icon,
    body: [
      `Near ${ctx.tile.name}, you find ${obj.noun}, ${obj.where}.`,
      `${cap(watcher.text)} ${w.v('keeps', 'keep')} ${w.its} distance and ${w.v('watches', 'watch')}. ${cap(w.it)} ${w.v('does', 'do')} not seem to want the ${obj.short} — ${w.it} ${w.v('wants', 'want')} to see what you will do with it.`,
    ],
    choices: [
      {
        id: 'read',
        label: `Study the signs around it (Intellect DC ${dcI})`,
        hint: 'A careful mind may see what the watcher is really guarding.',
        check: { stat: 'intellect', dc: dcI },
        success: { text: `You trace the old marks and answer the ward's riddle. Inside you find ${gold} gold and ${item}. When you look up, ${watcher.text} ${w.is} gone.`, tone: 'good', gold, item: s.itemId, xp: s.xp },
        failure: { text: `The ward snaps at your mind like a wasp. By the time your eyes clear, the ${obj.short} is gone.`, tone: 'bad', hp: -(3 + d * 2) },
      },
      {
        id: 'parley',
        label: `Speak with the watcher (Presence DC ${dcP})`,
        hint: `${cap(w.it)} may be guarding the prize, or waiting for someone worthy.`,
        check: { stat: 'presence', dc: dcP },
        success: { text: `You keep your hands open and your voice low. ${cap(watcher.text)} ${w.v('listens', 'listen')}, then ${w.v('nudges', 'nudge')} the ${obj.short} toward you and ${w.v('steps', 'step')} out of sight. Inside: ${item} and ${Math.floor(gold / 2)} gold.`, tone: 'good', item: s.itemId, gold: Math.floor(gold / 2), xp: s.xp, blessings: 1 },
        failure: { text: `Your words come out wrong. ${cap(watcher.text)} ${w.v('answers', 'answer')} with a sound like breaking wood — and others answer from the treeline.`, tone: 'bad', battle: eventBattle(ctx, rng, 'The Watcher\'s Kin', `${cap(w.it)} called, and the country answered.`, s.gold) },
      },
      {
        id: 'snatch',
        label: `Snatch it and run (Agility DC ${dcA})`,
        hint: 'Simple. Fast. Possibly stupid.',
        check: { stat: 'agility', dc: dcA },
        success: { text: `You are three paces away before ${w.it} ${w.v('understands', 'understand')}. Behind you, something shrieks. You do not look back. Later, you count ${gold} gold and ${item}.`, tone: 'good', item: s.itemId, gold, xp: Math.floor(s.xp * 0.7) },
        failure: { text: `Your fingers close on the ${obj.short} a heartbeat too late. ${cap(watcher.text)} ${w.v('calls', 'call')}, and ${w.its} kin answer.`, tone: 'bad', battle: eventBattle(ctx, rng, 'The Watcher\'s Kin', 'You should have asked first.', s.gold) },
      },
      leaveChoice(`You leave the ${obj.short} where it lies. ${cap(watcher.text)} ${w.v('keeps', 'keep')} watching until you are out of sight.`),
    ],
    source: ctx.source,
    tileId: ctx.tile.id,
  };
}

// ─── B: The Lost Thing ───────────────────────────────────────────────────────
const BAUBLES = ['a copper locket', 'a jar of fireflies', 'a wooden bird that sings one note', 'a bundle of letters tied with blue thread', 'a glass eye', 'a tarnished thimble', "a child's carved horse", 'a silver spoon'];

function lostThing(ctx: EventCtx, rng: () => number): GameEvent {
  const s = scaleFor(ctx, rng);
  const adj = pick(rng, ADJ);
  const npc = pick(rng, CREATURES);
  const n = terms(npc);
  const bauble = pick(rng, BAUBLES);
  const item = ITEMS[s.itemId].name;
  const d = ctx.tile.danger;
  const dcW = s.dc;
  const dcI = s.dc + Math.floor(rng() * 2);
  const dcP = s.dc + Math.floor(rng() * 2);
  return {
    id: evId(),
    title: `The ${adj} Errand`,
    kicker: 'A random encounter',
    icon: 'scroll',
    body: [
      `${cap(npc.text)} ${n.v('flags', 'flag')} you down near ${ctx.tile.name}, wringing ${n.its} hands.`,
      `"${n.I} have lost ${bauble}," ${n.it} ${n.v('says', 'say')}. "Somewhere out there. ${n.I} cannot look alone. Please."`,
    ],
    choices: [
      {
        id: 'track',
        label: `Read the trail (Wisdom DC ${dcW})`,
        hint: 'Patience and soft feet.',
        check: { stat: 'wisdom', dc: dcW },
        success: { text: `You follow bent grass and a thread of blue wool to a hollow stump. Inside: ${bauble}. ${cap(npc.text)} ${n.v('weeps', 'weep')} with relief and ${n.v('presses', 'press')} ${s.gold} gold and ${item} into your hands.`, tone: 'good', gold: s.gold, item: s.itemId, xp: s.xp },
        failure: { text: `The trail frays at a stream. You search until your feet ache and find only an old boot. When you return, your acquaintance is gone.`, tone: 'neutral' },
      },
      {
        id: 'deduce',
        label: `Reason out where it went (Intellect DC ${dcI})`,
        hint: 'Think like a thief, or like the wind.',
        check: { stat: 'intellect', dc: dcI },
        success: { text: `You think like a thief, not a searcher, and find ${bauble} beneath a magpie's nest along with ${s.gold} gold. ${cap(npc.text)} ${n.is} so pleased ${n.it} ${n.v('adds', 'add')} ${item} to your reward.`, tone: 'good', gold: s.gold, item: s.itemId, xp: s.xp },
        failure: { text: `You turn over every likely stone. A bank gives way under your hand and you bark your knuckles on rock. No bauble.`, tone: 'bad', hp: -(2 + d) },
      },
      {
        id: 'ask',
        label: `Ask along the road (Presence DC ${dcP})`,
        hint: 'Someone saw something.',
        check: { stat: 'presence', dc: dcP },
        success: { text: `A woodcutter remembers a magpie flying toward the old milestone. You find ${bauble} beneath it, along with ${s.gold} gold and a dropped ${item}.`, tone: 'good', gold: s.gold, item: s.itemId, xp: Math.floor(s.xp * 0.8) },
        failure: { text: `Nobody has seen anything. ${cap(npc.text)} ${n.v('sighs', 'sigh')}, ${n.v('turns', 'turn')}, and ${n.v('walks', 'walk')} on alone.`, tone: 'neutral', xp: 4 },
      },
      leaveChoice('You wish your acquaintance luck and keep to your own road.'),
    ],
    source: ctx.source,
    tileId: ctx.tile.id,
  };
}

// ─── C: The Strange Door ─────────────────────────────────────────────────────
function strangeDoor(ctx: EventCtx, rng: () => number): GameEvent {
  const s = scaleFor(ctx, rng);
  const adj = pick(rng, ADJ);
  const door = pick(rng, DOORS);
  const item = ITEMS[s.itemId].name;
  const d = ctx.tile.danger;
  const dcM = s.dc + 1;
  const dcI = s.dc + Math.floor(rng() * 2);
  const dcP = s.dc + Math.floor(rng() * 2);
  return {
    id: evId(),
    title: `The ${adj} Door`,
    kicker: 'A random encounter',
    icon: 'ruin',
    body: [
      `In a hollow near ${ctx.tile.name} stands ${door.noun}.`,
      `${door.detail} The air around it is warm, or cold, or simply wrong.`,
    ],
    choices: [
      {
        id: 'force',
        label: `Force it open (Might DC ${dcM})`,
        hint: 'Doors are just wood, stone or stubbornness.',
        check: { stat: 'might', dc: dcM },
        success: { text: `You put your shoulder into it. The door gives with a groan, and a breath of old air rolls out. Beyond: ${s.gold} gold and ${item}.`, tone: 'good', gold: s.gold, item: s.itemId, xp: s.xp },
        failure: { text: `Something on the other side shoves back. The door bursts inward and a shape unfolds from the dark, very unhappy to be disturbed.`, tone: 'bad', hp: -(2 + d), battle: eventBattle(ctx, rng, 'Behind the Door', 'It was keeping something in, not out.', s.gold) },
      },
      {
        id: 'read',
        label: `Read the carvings (Intellect DC ${dcI})`,
        hint: 'Words have power. Old words have opinions.',
        check: { stat: 'intellect', dc: dcI },
        success: { text: `The symbols are a warning and an invitation. You speak them aloud, your lungs fill with light, and the door fades. A gift lies in the dust: ${item}.`, tone: 'mystic', item: s.itemId, xp: s.xp + 8, blessings: 1 },
        failure: { text: `The carvings rearrange themselves whenever you look away. You are left with a splinter of headache and no answers.`, tone: 'bad', hp: -(2 + Math.floor(d / 2)) },
      },
      {
        id: 'knock',
        label: `Knock, and wait (Presence DC ${dcP})`,
        hint: 'Even strange doors have manners.',
        check: { stat: 'presence', dc: dcP },
        success: { text: `Three slow knocks. Something knocks back, and a panel slides open with ${s.gold} gold and ${item} inside.`, tone: 'good', gold: s.gold, item: s.itemId, xp: s.xp },
        failure: { text: `Nothing answers but your own echo, arriving a moment too late. You feel foolish. The door is still there when you look back.`, tone: 'neutral' },
      },
      leaveChoice('You leave the door to its hollow and its secrets.'),
    ],
    source: ctx.source,
    tileId: ctx.tile.id,
  };
}

// ─── D: The Toll ──────────────────────────────────────────────────────────────
function tollKeeper(ctx: EventCtx, rng: () => number): GameEvent {
  const s = scaleFor(ctx, rng);
  const adj = pick(rng, ADJ);
  const keeper = pick(rng, CREATURES);
  const k = terms(keeper);
  const d = ctx.tile.danger;
  const price = 5 + d * 4 + Math.floor(rng() * 8);
  const dcP = s.dc + 1;
  const failLoss = Math.min(price, ctx.state.player.gold);
  return {
    id: evId(),
    title: `The ${adj} Toll`,
    kicker: 'A random encounter',
    icon: 'coin',
    body: [
      `${cap(keeper.text)} ${k.v('blocks', 'block')} the road near ${ctx.tile.name} and ${k.v('names', 'name')} a price of ${price} gold to pass.`,
      `"The road is ${k.mine} today," ${k.it} ${k.v('says', 'say')}. "You may pay, argue, or bleed. ${k.Iam} easy either way."`,
    ],
    choices: [
      {
        id: 'pay',
        label: `Pay ${price} gold`,
        hint: 'Cheap, if you have it.',
        tone: 'safe',
        requirement: { gold: price },
        cost: { gold: price },
        outcome: { text: `You count ${price} gold into ${k.its} ${k.palm}. ${cap(k.it)} ${k.v('steps', 'step')} aside with a bow that is almost polite.`, tone: 'neutral', xp: 6 + d * 2 },
      },
      {
        id: 'haggle',
        label: `Argue the price down (Presence DC ${dcP})`,
        hint: `${cap(k.it)} ${k.v('enjoys', 'enjoy')} a good argument. Losing one, less so.`,
        check: { stat: 'presence', dc: dcP },
        success: { text: `You point out three flaws in ${k.its} claim and two in ${k.its} parentage. ${cap(k.it)} ${k.v('laughs', 'laugh')}, delighted, and ${k.v('waves', 'wave')} you through. ${cap(k.it)} even ${k.v('tosses', 'toss')} you ${Math.floor(price / 2)} gold "for the entertainment".`, tone: 'good', gold: Math.floor(price / 2), xp: s.xp },
        failure: failLoss > 0 ? { text: `${cap(k.it)} ${k.v('listens', 'listen')} politely, then ${k.v('takes', 'take')} ${failLoss} gold from your purse faster than you can close it. "A consultation fee," ${k.it} ${k.v('says', 'say')}.`, tone: 'bad', gold: -failLoss, xp: 4 } : { text: `${cap(k.it)} ${k.v('listens', 'listen')} politely, ${k.v('finds', 'find')} your purse empty, and ${k.v('lets', 'let')} you pass out of pity. Somehow that is worse.`, tone: 'neutral', xp: 4 },
      },
      {
        id: 'fight',
        label: 'Refuse and draw steel',
        hint: 'The road is not really anyone\'s.',
        tone: 'danger',
        outcome: { text: `"Then we do this the old way," ${k.it} ${k.v('sighs', 'sigh')}. The road empties of birds.`, tone: 'danger', battle: eventBattle(ctx, rng, k.plural ? 'The Toll Keepers' : 'The Toll Keeper', `${cap(k.it)} meant what ${k.it} said.`, price + 8 + d * 4, 10 + d * 3) },
      },
      leaveChoice(`You leave the road and rejoin it beyond the keeper. ${cap(k.it)} ${k.v('watches', 'watch')} you go with mild disappointment.`),
    ],
    source: ctx.source,
    tileId: ctx.tile.id,
  };
}

// ─── E: The Wager ─────────────────────────────────────────────────────────────
function wager(ctx: EventCtx, rng: () => number): GameEvent {
  const s = scaleFor(ctx, rng);
  const adj = pick(rng, ADJ);
  const gambler = pick(rng, CREATURES);
  const g = terms(gambler);
  const d = ctx.tile.danger;
  const cost = 6 + d * 3;
  const dcP = s.dc + 1;
  const dcI = s.dc;
  const dcA = s.dc + 1;
  return {
    id: evId(),
    title: `The ${adj} Wager`,
    kicker: 'A random encounter',
    icon: 'coin',
    body: [
      `${cap(gambler.text)} ${g.v('sits', 'sit')} beside a flat stone near ${ctx.tile.name}, passing three bone cups from hand to hand.`,
      `"One round," ${g.it} ${g.v('says', 'say')}. "Put up ${cost} gold. Find the bean, win double. Simple."`,
    ],
    choices: [
      {
        id: 'play',
        label: `Take the wager (${cost} gold) (Presence DC ${dcP})`,
        hint: 'Watch the cups, not the hands.',
        requirement: { gold: cost },
        cost: { gold: cost },
        check: { stat: 'presence', dc: dcP },
        success: { text: `You watch the cups, not the hands. When the bean stops beneath the middle cup, you tap it and collect ${cost * 2 + 4} gold.`, tone: 'good', gold: cost * 2 + 4, xp: s.xp },
        failure: { text: `The cup lifts. Empty. Your ${cost} gold disappears into a sleeve that was not there a moment ago.`, tone: 'bad', xp: 4 },
      },
      {
        id: 'watch',
        label: `Watch the cups and keep your coin (Intellect DC ${dcI})`,
        hint: 'There is always a trick.',
        check: { stat: 'intellect', dc: dcI },
        success: { text: `You spot it — the bean is stuck under the rim of the left cup the whole time. ${cap(gambler.text)} ${g.v('laughs', 'laugh')} and ${g.v('pays', 'pay')} you ${Math.floor(s.gold / 2)} gold to keep quiet.`, tone: 'good', gold: Math.floor(s.gold / 2), xp: s.xp },
        failure: { text: `The cups blur. You cannot say whether a trick happened at all, and you leave with your purse intact and your pride bruised.`, tone: 'neutral' },
      },
      {
        id: 'cheat',
        label: `Palm a coin from the pile (Agility DC ${dcA})`,
        hint: 'Bold. Very bold.',
        check: { stat: 'agility', dc: dcA },
        success: { text: `You lift ${s.gold} gold while the cups are moving, and no one is the wiser. The game ends soon after, for some reason.`, tone: 'good', gold: s.gold, xp: Math.floor(s.xp * 0.6) },
        failure: { text: `A hand closes on your wrist. "Cheat," ${g.it} ${g.v('says', 'say')}, almost gently. Then the game turns serious.`, tone: 'bad', battle: eventBattle(ctx, rng, 'The Cheat\'s Due', 'The house always collects.', s.gold) },
      },
      leaveChoice('You leave the cups to their endless, tiny dance.'),
    ],
    source: ctx.source,
    tileId: ctx.tile.id,
  };
}

// ─── F: The Wounded Beast ────────────────────────────────────────────────────
function woundedBeast(ctx: EventCtx, rng: () => number): GameEvent {
  const s = scaleFor(ctx, rng);
  const adj = pick(rng, ADJ);
  const beast = pick(rng, BEASTS[ctx.tile.biome]);
  const item = ITEMS[s.itemId].name;
  const d = ctx.tile.danger;
  const dcW = s.dc;
  return {
    id: evId(),
    title: `The ${adj} Beast`,
    kicker: 'A random encounter',
    icon: 'paw',
    body: [
      `You come upon ${beast} near ${ctx.tile.name}, one leg caught in a rusted iron trap.`,
      `It watches you without fear, only exhaustion. The trap chain is old, but the jaws are not loose.`,
    ],
    choices: [
      {
        id: 'free',
        label: `Free it from the trap (Wisdom DC ${dcW})`,
        hint: 'Slow hands, low voice.',
        check: { stat: 'wisdom', dc: dcW },
        success: { text: `You speak low, work the rusted jaws apart and step back. The beast does not attack. It leaves ${item} at your feet before it limps away.`, tone: 'good', item: s.itemId, xp: s.xp, blessings: 1 },
        failure: { text: `The trap springs shut on your fingers as you reach in. The beast bolts, and you are left with a bleeding hand.`, tone: 'bad', hp: -(3 + d * 2) },
      },
      {
        id: 'finish',
        label: 'Decide it is too dangerous to leave alive',
        hint: 'A wounded animal is still an animal.',
        tone: 'danger',
        outcome: { text: `You draw your weapon. The beast pulls free of the trap with a scream of tearing metal and turns to face you.`, tone: 'danger', battle: eventBattle(ctx, rng, 'The Wounded Beast', 'It was never as helpless as it looked.', s.gold) },
      },
      leaveChoice('You back away slowly. The trap clicks shut on nothing as you go.'),
    ],
    source: ctx.source,
    tileId: ctx.tile.id,
  };
}

const GENERATORS = [watchedPrize, lostThing, strangeDoor, tollKeeper, wager, woundedBeast];

export function buildProceduralEvent(ctx: EventCtx): GameEvent {
  const rng = ctx.rng;
  return pick(rng, GENERATORS)(ctx, rng);
}
