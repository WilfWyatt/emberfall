import type {
  BattleSetup,
  BiomeId,
  EventChoice,
  GameEvent,
  GameState,
  Site,
  Tile,
  World,
} from './types';
import { companionById } from './companions';
import { buildEncounter } from './enemies';
import { ITEMS, rollLoot } from './items';
import { buildProceduralEvent } from './procedural';

export type EventSource = 'road' | 'site' | 'search' | 'camp';

export interface EventCtx {
  state: GameState;
  tile: Tile;
  world: World;
  rng: () => number;
  source: EventSource;
}

const evId = () => `ev_${Math.random().toString(36).slice(2, 10)}`;
const d = (ctx: EventCtx) => ctx.tile.danger;
const siteDc = (level: number, offset = 0) => 11 + Math.floor(level / 2) + offset;

function lootId(ctx: EventCtx): string {
  return rollLoot(d(ctx), ctx.rng, 1)[0]?.id ?? 'potion_minor';
}

function makeBattle(
  ctx: EventCtx,
  title: string,
  subtitle: string,
  enemies: { id: string; elite?: boolean }[],
  opts: { bonusXp?: number; bonusGold?: number; source?: BattleSetup['context']['source']; siteKey?: number; guaranteedLoot?: string[]; boss?: boolean; fleeable?: boolean; lootTier?: number } = {},
): BattleSetup {
  return {
    name: title,
    subtitle,
    enemies,
    context: {
      tileId: ctx.tile.id,
      source: opts.source ?? 'event',
      siteKey: opts.siteKey !== undefined ? String(opts.siteKey) : undefined,
      bonusXp: opts.bonusXp ?? 8 + d(ctx) * 2,
      bonusGold: opts.bonusGold ?? 0,
      guaranteedLoot: opts.guaranteedLoot,
      boss: opts.boss,
      fleeable: opts.fleeable,
      lootTier: opts.lootTier ?? d(ctx),
    },
  };
}

function encounterBattle(ctx: EventCtx, title: string, subtitle: string, opts: { bonusXp?: number; bonusGold?: number; mode?: 'standard' | 'lair' | 'boss'; source?: BattleSetup['context']['source']; siteKey?: number; guaranteedLoot?: string[]; boss?: boolean } = {}): BattleSetup {
  const spawns = buildEncounter(d(ctx), ctx.tile.biome, ctx.rng, opts.mode ?? 'standard');
  return makeBattle(ctx, title, subtitle, spawns, opts);
}

const leave = (text: string): EventChoice => ({ id: 'leave', label: 'Walk on', tone: 'safe', outcome: { text, tone: 'neutral' } });

// ─── Handcrafted road & search events ────────────────────────────────────────
interface EventTemplate {
  id: string;
  weight: number;
  contexts: EventSource[];
  biomes?: BiomeId[];
  build: (ctx: EventCtx) => GameEvent;
}

const brokenCart: EventTemplate = {
  id: 'broken_cart',
  weight: 10,
  contexts: ['road', 'search'],
  build: (ctx) => {
    const dg = d(ctx);
    const dcW = 11 + Math.floor(dg * 0.7);
    return {
      id: evId(), title: 'The Broken Cart', kicker: 'Roadside encounter', icon: 'coin', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A cart lies on its side beside the road, one wheel still turning. Its driver — a peddler with a bloodied sleeve — sits against the axle, breathing hard.',
        '"Bandits," he wheezes. "Took the strongbox. Left me the cart. Left me the wheel."',
      ],
      choices: [
        {
          id: 'bind', label: `Bind his wound (Wisdom DC ${dcW})`, hint: 'He is losing more blood than he thinks.', check: { stat: 'wisdom', dc: dcW },
          success: { text: `You clean and bind the cut. Color returns to his face. He presses ${12 + dg * 4} gold and a cordial into your hands. "I travel light now," he says, almost laughing.`, tone: 'good', gold: 12 + dg * 4, item: 'potion_minor', xp: 14 + dg * 4 },
          failure: { text: 'You pull the bandage too tight. He yelps, then laughs, and presses 5 gold into your palm. "For the effort," he says.', tone: 'neutral', gold: 5, xp: 8 },
        },
        {
          id: 'search', label: 'Search the wreck (Intellect DC 12)', hint: 'Bandits miss things. So do peddlers.', check: { stat: 'intellect', dc: 12 },
          success: { text: `You knock on the cart's false floor and hear the difference. Under a loose board: ${18 + dg * 6} gold and an old coin the bandits somehow missed. The peddler never knew it was there.`, tone: 'good', gold: 18 + dg * 6, item: 'mat_coin', xp: 14 + dg * 4 },
          failure: { text: 'You find turnips. A great many turnips. Then shapes step out from the treeline, and they have not come to buy vegetables.', tone: 'bad', battle: encounterBattle(ctx, 'Turnips and Thieves', 'They watched you search.', { bonusGold: 8 + dg * 3 }) },
        },
        leave('You help the peddler right his cart, then take your leave. He is still thanking you as the road bends.'),
      ],
    };
  },
};

const bridgeKeeper: EventTemplate = {
  id: 'bridge_keeper',
  weight: 8,
  contexts: ['road'],
  build: (ctx) => {
    const rng = ctx.rng;
    const dg = d(ctx);
    const price = 8 + dg * 2;
    const dc = 12 + Math.floor(dg * 0.6);
    const loss = Math.min(price, ctx.state.player.gold);
    const guards: { id: string; elite?: boolean }[] = dg <= 2 ? [{ id: 'bandit_scout' }, { id: 'goblin_cutthroat' }] : buildEncounter(dg - 1, 'plains', rng, 'standard');
    return {
      id: evId(), title: 'The Bridge Keeper', kicker: 'Roadside encounter', icon: 'shield', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A narrow stone bridge crosses a fast brown river. A man with a woodcutter\'s shoulders and a soldier\'s sword stands in the middle of it, palm out.',
        `"Bridge is mine," he says. "Repairs aren't cheap. ${price} gold, or you can swim." Behind him, a second shape shifts behind the parapet.`,
      ],
      choices: [
        { id: 'pay', label: `Pay ${price} gold`, hint: 'It is only money.', tone: 'safe', requirement: { gold: price }, cost: { gold: price }, outcome: { text: `You drop ${price} gold into his palm. He bites one coin, nods, and steps aside. "Pleasure doing business," he says, and means it.`, tone: 'neutral', xp: 5 + dg * 2 } },
        {
          id: 'haggle', label: `Argue him down (Presence DC ${dc})`, hint: 'He has done this before. So have you.', check: { stat: 'presence', dc },
          success: { text: 'You point at the bridge, the river, and his boots in turn. He follows your finger, loses the thread of his own argument, and waves you across for nothing. "Tell no one," he mutters.', tone: 'good', xp: 12 + dg * 4 },
          failure: loss > 0 ? { text: `He listens with growing boredom, then plucks ${loss} gold from your purse. "Price of the lecture," he says, and lets you pass.`, tone: 'bad', gold: -loss, xp: 4 } : { text: 'He listens with growing boredom. "You are broke," he says, "and you are boring." He waves you across anyway.', tone: 'neutral', xp: 4 },
        },
        { id: 'fight', label: 'Fight your way across', hint: 'The bridge is narrow. So is his lead.', tone: 'danger', outcome: { text: 'You draw steel. He grins, calls his friend from behind the parapet, and the bridge becomes a much smaller place.', tone: 'danger', battle: makeBattle(ctx, 'The Bridge Keeper', 'Two against one on a narrow bridge.', guards, { bonusGold: price + 10 + dg * 3, bonusXp: 10 + dg * 3 }) } },
        leave('You turn back and take the long way round. The river chuckles at you.'),
      ],
    };
  },
};

const waysideShrine: EventTemplate = {
  id: 'wayside_shrine',
  weight: 7,
  contexts: ['road', 'search'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 12 + Math.floor(dg * 0.6);
    return {
      id: evId(), title: 'The Quiet Altar', kicker: 'Roadside encounter', icon: 'sun', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A small altar of grey stone stands where two paths meet. Someone has swept the leaves away and left a twist of dried flowers.',
        'It is very quiet here. Not empty-quiet. Listening-quiet.',
      ],
      choices: [
        { id: 'offer', label: 'Leave an offering (5 gold)', hint: 'A small kindness, freely given.', tone: 'safe', requirement: { gold: 5 }, cost: { gold: 5 }, outcome: { text: 'You lay five coins on the stone. Warmth spreads up your arms like sunlight through a window, and stays with you.', tone: 'mystic', xp: 10 + dg * 3, blessings: 1 } },
        {
          id: 'pray', label: `Kneel and pray (Wisdom DC ${dc})`, hint: 'Ask for nothing. See what answers.', check: { stat: 'wisdom', dc },
          success: { text: 'You kneel, empty your mind, and breathe. When you open your eyes the ache is gone from your shoulders, and a quiet certainty has settled behind your ribs.', tone: 'mystic', xp: 12 + dg * 4, blessings: 1, hpPercent: 0.2 },
          failure: { text: 'You kneel until your knees complain. Whatever listens here either cannot hear you or has stepped away.', tone: 'neutral' },
        },
        { id: 'take', label: 'Take the coins', hint: 'They are only metal. The altar is only stone.', tone: 'greed', outcome: { text: `You sweep the old offerings into your purse — ${6 + dg * 3} gold in tarnished coins. The wind picks up as you leave. It sounds a little like a sigh.`, tone: 'neutral', gold: 6 + dg * 3, xp: 4 } },
        leave('You leave the flowers where they are, and the altar to its listening.'),
      ],
    };
  },
};

const alchemistsMule: EventTemplate = {
  id: 'alchemists_mule',
  weight: 8,
  contexts: ['road', 'search'],
  build: (ctx) => {
    const dg = d(ctx);
    const dcA = 12 + Math.floor(dg * 0.6);
    const dcP = 11 + Math.floor(dg * 0.5);
    return {
      id: evId(), title: "The Alchemist's Mule", kicker: 'Roadside encounter', icon: 'tonic', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A woman in a scorched apron chases a mule down the road, waving a copper ladle. The mule has a saddlebag full of clinking glass and a look of pure mischief.',
        '"It is the fumes!" she shouts at you. "He got into the fumes! Please, grab him!"',
      ],
      choices: [
        {
          id: 'catch', label: `Catch the mule (Agility DC ${dcA})`, hint: 'It is faster than it looks. So are you.', check: { stat: 'agility', dc: dcA },
          success: { text: 'You cut across the bend and catch the halter. The mule sighs as if you have ruined a perfectly good afternoon. Its owner presses a Verve Tonic and 6 gold into your hands.', tone: 'good', item: 'tonic', gold: 6, xp: 12 + dg * 4 },
          failure: { text: 'The mule sidesteps, kicks, and vanishes into the gorse. The alchemist finds you sometime later, sitting in a ditch. She gives you a plaster and a pitying look.', tone: 'bad', hp: -(3 + Math.floor(dg * 1.5)), xp: 4 },
        },
        { id: 'buy', label: 'Buy a tonic (12 gold)', hint: 'She has plenty. The mule has not drunk all of it.', tone: 'safe', requirement: { gold: 12 }, cost: { gold: 12 }, outcome: { text: 'She sells you a stoppered Verve Tonic for a fair price, then goes back to shouting at her mule. You wish them both luck.', tone: 'neutral', item: 'tonic', xp: 5 } },
        {
          id: 'chat', label: `Ask about the road ahead (Presence DC ${dcP})`, hint: 'She has been further than you have.', check: { stat: 'presence', dc: dcP },
          success: { text: `She sketches a safe water stop and a few names worth knowing in the next town. "And never trust a shrine with fresh candles and no priest," she adds, which turns out to be advice worth ${5 + dg * 2} gold in a wager later.`, tone: 'good', gold: 5 + dg * 2, xp: 12 + dg * 4 },
          failure: { text: 'She is too busy watching the mule to hear you. You repeat yourself twice, then give up.', tone: 'neutral' },
        },
        leave('You step aside and let the chase go by. The mule gives you a grateful nod.'),
      ],
    };
  },
};

const wolfPack: EventTemplate = {
  id: 'wolf_pack',
  weight: 8,
  contexts: ['road'],
  biomes: ['plains', 'meadow', 'forest', 'pine', 'hills', 'tundra', 'mountain'],
  build: (ctx) => {
    const rng = ctx.rng;
    const dg = d(ctx);
    const dc = 13 + Math.floor(dg * 0.5);
    const pack = dg <= 2 ? [{ id: 'grey_wolf' }, { id: 'grey_wolf' }] : buildEncounter(dg, ctx.tile.biome, rng, 'standard').map((s) => ({ ...s, elite: false }));
    return {
      id: evId(), title: 'Eyes in the Gorse', kicker: 'Roadside encounter', icon: 'paw', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A low growl rolls out from the gorse. Yellow eyes open one after another, arranging themselves around you with the patience of things that have done this before.',
        'The lead wolf is thin. Not starving. Just hungry enough.',
      ],
      choices: [
        { id: 'fight', label: 'Stand your ground and fight', hint: 'They are not expecting a meal with opinions.', tone: 'danger', outcome: { text: 'You set your feet and your weapon. The lead wolf reads the decision and commits.', tone: 'danger', battle: makeBattle(ctx, 'The Hungry Pack', 'They are not expecting a meal with opinions.', pack, { bonusGold: 6 + dg * 3, bonusXp: 10 + dg * 3 }) } },
        { id: 'feed', label: 'Toss them a ration (1 ration)', hint: 'A full mouth is a distracted mouth.', tone: 'safe', requirement: { rations: 1 }, cost: { rations: 1 }, outcome: { text: 'You throw a ration onto the path. The pack falls on it, snapping and shouldering. You walk on while they are busy.', tone: 'neutral', xp: 6 + dg * 2 } },
        {
          id: 'stare', label: `Stare down the leader (Presence DC ${dc})`, hint: 'Do not blink first.', check: { stat: 'presence', dc },
          success: { text: 'You meet the lead wolf\'s eyes and hold them. It growls, tests your nerve once more, then turns and melts into the gorse. The others follow.', tone: 'good', xp: 14 + dg * 4 },
          failure: { text: 'You hold its eyes. It holds yours. Then it decides you are challenging it, and the gorse empties onto the road.', tone: 'bad', battle: makeBattle(ctx, 'The Hungry Pack', 'You should have blinked.', pack, { bonusGold: 6 + dg * 3, bonusXp: 10 + dg * 3 }) },
        },
        leave('You back away slowly and take a wider path. The eyes blink out one by one.'),
      ],
    };
  },
};

const deserterFire: EventTemplate = {
  id: 'deserter_fire',
  weight: 7,
  contexts: ['road'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 12 + Math.floor(dg * 0.6);
    return {
      id: evId(), title: "The Deserter's Fire", kicker: 'Roadside encounter', icon: 'flame', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A cook fire burns in a ditch, carefully hidden from the road. Beside it sits a soldier with a torn tabard and eyes that keep checking the horizon.',
        '"I am not looking for trouble," he says. "But if you have bread, I will trade you the only thing I have left: a true story."',
      ],
      choices: [
        { id: 'share', label: 'Share your supper and listen (1 ration)', hint: 'He looks hungrier than he looks dangerous.', tone: 'safe', requirement: { rations: 1 }, cost: { rations: 1 }, outcome: { text: `He eats as if he has forgotten how to taste. Then he tells you where his old company buried their pay chest before the retreat. You dig at the mark and find ${10 + dg * 3} gold in old coin.`, tone: 'good', gold: 10 + dg * 3, xp: 14 + dg * 4 } },
        { id: 'turn', label: 'Turn him in to the nearest warden', hint: 'A deserter is worth good silver.', tone: 'greed', outcome: { text: `You take his sword and walk him to the warden's post. The warden pays the bounty without a word: ${12 + dg * 3} gold. The soldier does not look back at you.`, tone: 'neutral', gold: 12 + dg * 3, xp: 8 + dg * 2 } },
        {
          id: 'why', label: `Ask why he ran (Wisdom DC ${dc})`, hint: 'Some stories want telling.', check: { stat: 'wisdom', dc },
          success: { text: 'He tells you about an order that should never have been given, and the sound the gate made when it failed. You understand something about the war that no dispatch ever said. It changes how you hold your weapon.', tone: 'mystic', xp: 15 + dg * 4, blessings: 1 },
          failure: { text: 'He starts the story three times and stops each time. At last he shakes his head. "Another night," he says. You leave him to his fire.', tone: 'neutral' },
        },
        leave('You leave him to his fire and his horizon.'),
      ],
    };
  },
};

const hollowTree: EventTemplate = {
  id: 'hollow_tree',
  weight: 8,
  contexts: ['search'],
  biomes: ['forest', 'pine', 'marsh', 'meadow'],
  build: (ctx) => {
    const dg = d(ctx);
    const itemId = lootId(ctx);
    const item = ITEMS[itemId].name;
    return {
      id: evId(), title: 'The Hollow Tree', kicker: 'Wilderness find', icon: 'tree', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'An old tree stands apart from the others, its trunk split by a dark hollow at chest height. The bark around the opening is worn smooth, as if many things have gone in and out.',
        'From inside comes a faint, sweet humming, like a hive heard through a wall.',
      ],
      choices: [
        {
          id: 'reach', label: 'Reach inside', hint: 'Whatever is humming has not noticed you yet.', check: { stat: 'agility', dc: 13 },
          success: { text: `Your hand closes on something that is not a bee. You pull out ${item} and ${8 + dg * 4} gold wrapped in a scrap of oilcloth. The humming stops as you step back.`, tone: 'good', gold: 8 + dg * 4, item: itemId, xp: 10 + dg * 3 },
          failure: { text: 'Something with too many legs bites your hand. You yank it free, stumble back, and decide the tree can keep its secrets.', tone: 'bad', hp: -(4 + dg) },
        },
        {
          id: 'cut', label: 'Cut the hollow wider', hint: 'A blade solves many problems. Creates others.', check: { stat: 'might', dc: 12 },
          success: { text: `You widen the hollow with two clean cuts. Inside, packed in dry moss, is a cache of glowing moss and a few coins. You take both.`, tone: 'good', gold: 5 + dg * 3, item: 'mat_moss', itemQty: 2, xp: 10 + dg * 3 },
          failure: { text: 'The trunk splits with a shriek. Wasps pour out in a furious grey ribbon, and you run farther than you would like to admit.', tone: 'bad', hp: -(3 + dg * 2), xp: 2 },
        },
        {
          id: 'listen', label: 'Listen at the bark (Wisdom DC 11)', hint: 'The humming might be a song. Songs can be learned.', check: { stat: 'wisdom', dc: 11 },
          success: { text: 'You press your ear to the bark and listen. The humming resolves into a tune with words in no language you know. You hum it back, and the tree shivers with what feels like approval. Your next steps feel lighter.', tone: 'mystic', xp: 12 + dg * 4, blessings: 1 },
          failure: { text: 'The humming stops the moment you press your ear to the bark. You stand there feeling foolish for a while. It does not start again.', tone: 'neutral' },
        },
        leave('You leave the tree to its humming.'),
      ],
    };
  },
};

const gamblersFire: EventTemplate = {
  id: 'gamblers_fire',
  weight: 7,
  contexts: ['road', 'search'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 13 + Math.floor(dg * 0.5);
    const dcI = 12 + Math.floor(dg * 0.5);
    return {
      id: evId(), title: "The Gambler's Fire", kicker: 'Roadside encounter', icon: 'coin', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'Three travelers sit around a small fire, passing a leather cup. One of them — a woman with rings on every finger — rattles it and grins up at you.',
        '"Five gold buys a throw," she says. "Four dice. Three of a kind pays double. The road is long, and my cup is honest."',
      ],
      choices: [
        {
          id: 'play', label: `Wager 5 gold (Presence DC ${dc})`, hint: 'It is not the dice you need to read. It is her.', tone: 'safe', requirement: { gold: 5 }, cost: { gold: 5 }, check: { stat: 'presence', dc },
          success: { text: `You watch her wrist, not the cup. The dice come up in your favour, and she pays out ${14 + dg * 3} gold with a look of real respect. "Beginner's luck," she says, "and a liar's eyes."`, tone: 'good', gold: 14 + dg * 3, xp: 12 + dg * 4 },
          failure: { text: 'The dice betray you. The woman sweeps your five gold into her sleeve and calls for the next fool.', tone: 'neutral', xp: 3 },
        },
        {
          id: 'watch', label: `Watch and learn (Intellect DC ${dcI})`, hint: 'Keep your coin. Use your eyes.', check: { stat: 'intellect', dc: dcI },
          success: { text: 'You do not play. You watch. By the third throw you can see how she loads the cup, and she knows you can see it. She tosses you 5 gold, smiling tightly.', tone: 'good', gold: 5 + dg * 2, xp: 10 + dg * 3 },
          failure: { text: 'You watch three throws and understand nothing. Still, you have kept your coin and learned that you are a poor judge of cups.', tone: 'neutral' },
        },
        leave('You leave them to their fire and their dice.'),
      ],
    };
  },
};

const campFireWatcher: EventTemplate = {
  id: 'fire_watcher',
  weight: 10,
  contexts: ['camp'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 12 + Math.floor(dg * 0.6);
    return {
      id: evId(), title: 'The Fire-Watcher', kicker: 'Camp encounter', icon: 'moon', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'You wake in the dark with the smell of woodsmoke in your nose — and someone else sitting at your fire.',
        'A grey-cloaked stranger warms their hands over the coals. They do not look up. "You snore," they say. "I am not complaining. It is good to know a sleeper is alive."',
      ],
      choices: [
        { id: 'share', label: 'Share your supper (1 ration)', hint: 'A guest at your fire is a guest, even uninvited.', tone: 'safe', requirement: { rations: 1 }, cost: { rations: 1 }, outcome: { text: `You divide your supper. The stranger eats without haste, then leaves a small clay bottle by your pack. "For the road," they say, and walk into the dark without footprints. The bottle holds a healing cordial.`, tone: 'good', item: 'potion_minor', xp: 10 + dg * 3, blessings: 1 } },
        {
          id: 'ask', label: `Ask what they want (Presence DC ${dc})`, hint: 'They came for a reason.', check: { stat: 'presence', dc },
          success: { text: 'They study you for a long moment. "An old offering was left under the third stone from the crossroads," they say at last, "and nobody has thought to look." In the morning you find the stone, and beneath it, coin.', tone: 'good', gold: 6 + dg * 3, xp: 10 + dg * 3 },
          failure: { text: 'They smile without warmth. "Nothing you would miss," they say, and answer no more questions. In the morning they are gone.', tone: 'neutral' },
        },
        { id: 'watch', label: 'Keep your back to a tree and watch until dawn', hint: 'Trust is earned. Sleep is not.', tone: 'safe', outcome: { text: 'You sit with your back to a tree and your hand near your weapon. The stranger watches the fire; you watch the stranger. Near dawn they stand, bow slightly, and leave. Nothing happens. You are strangely disappointed.', tone: 'neutral', xp: 6 } },
      ],
    };
  },
};

const fallenOak: EventTemplate = {
  id: 'fallen_oak',
  weight: 7,
  contexts: ['road'],
  biomes: ['plains', 'meadow', 'forest', 'pine', 'hills'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 12 + Math.floor(dg * 0.6);
    return {
      id: evId(), title: 'The Fallen Oak', kicker: 'Roadside encounter', icon: 'tree', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A storm-broken oak lies across the road, its crown in the ditch and its trunk at the height of your chest. Beneath the far end, a woodcutter\'s cart is caught like a moth under a boot.',
        '"I have been pushing since dawn," the woodcutter says. "If you can lift it, I can pull her clear."',
      ],
      choices: [
        {
          id: 'lift', label: 'Lift the trunk clear', hint: 'It is oak. You have done harder things.', tone: 'safe',
          requirement: { stat: 'might', min: 13 },
          outcome: { text: `You find the balance point, set your shoulder under the trunk, and stand it up. The woodcutter hauls his cart free and presses ${10 + dg * 3} gold and a spare ration into your hands. "I will tell the whole road about you," he says.`, tone: 'good', gold: 10 + dg * 3, rations: 1, xp: 14 + dg * 4 },
        },
        {
          id: 'chop', label: `Hack through the smaller limbs (Might DC ${dc})`, hint: 'If the trunk will not move, make it smaller.', check: { stat: 'might', dc },
          success: { text: `You cut the crown away branch by branch. The oak settles with a groan, the woodcutter pulls his cart through the gap, and he tosses you ${6 + dg * 2} gold for the trouble.`, tone: 'good', gold: 6 + dg * 2, xp: 10 + dg * 3 },
          failure: { text: 'The axe bites, the limb springs, and the whole crown rolls across your shin. By the time you drag yourself free, the woodcutter has already started walking for help.', tone: 'bad', hp: -(2 + dg), xp: 4 },
        },
        leave('You climb over the trunk and leave the woodcutter to his long argument with the oak.'),
      ],
    };
  },
};

const oldWell: EventTemplate = {
  id: 'old_well',
  weight: 6,
  contexts: ['road', 'search'],
  build: (ctx) => {
    const dg = d(ctx);
    return {
      id: evId(), title: 'The Old Well', kicker: 'Roadside encounter', icon: 'tonic', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'A round stone well sits in a ring of flat stones beside the road, its wooden cover pushed half aside. The rope is gone, but the bucket is still hooked to the crank.',
        'Words have been chiselled into the rim, worn soft by rain. Crows line the far wall and watch you without a sound.',
      ],
      choices: [
        {
          id: 'read', label: "Read the mason's warning", hint: 'Someone dug this well. Someone also wanted it left covered.', tone: 'safe',
          requirement: { stat: 'wisdom', min: 13 },
          outcome: { text: 'You trace the old letters: a seep upstream, and one clean spring behind the roots. You clear the roots, fill every skin, and drink deeply from the clean side. It tastes of rain.', tone: 'good', rations: 2, hpPercent: 0.2, xp: 14 + dg * 4 },
        },
        { id: 'draw', label: 'Draw a bucket and drink', hint: 'The crows are upset. It is probably nothing.', tone: 'safe', outcome: { text: 'You crank up a bucket and drink. The water is cold and tastes of iron and old leaves. You refill one skin and move on before your stomach decides how it feels.', tone: 'neutral', rations: 1, hp: -(2 + Math.floor(dg * 0.5)), xp: 5 } },
        leave('You leave the well to the crows and drink from your own skins.'),
      ],
    };
  },
};

const tollhouseBox: EventTemplate = {
  id: 'tollhouse_box',
  weight: 6,
  contexts: ['search'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 12 + Math.floor(dg * 0.6);
    const item = lootId(ctx);
    const itemName = ITEMS[item].name;
    return {
      id: evId(), title: 'The Tollhouse Strongbox', kicker: 'Wilderness find', icon: 'coin', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'Under a collapsed floor of the old tollhouse, half buried in silt, sits an iron strongbox. Its lock is set into the lid, and the keyhole is green with rust.',
        'The hinges are still sound. Whoever locked it expected to come back.',
      ],
      choices: [
        {
          id: 'pick', label: 'Work the lock open', hint: 'Old iron has old habits.', tone: 'safe',
          requirement: { stat: 'agility', min: 13 },
          outcome: { text: `You tease the old tumbler with a bent nail and listen. It gives in with a soft click. Inside: ${12 + dg * 4} gold in toll coins, and a ${itemName} wrapped in oilcloth.`, tone: 'good', gold: 12 + dg * 4, item, xp: 14 + dg * 4 },
        },
        {
          id: 'smash', label: `Break the lock with a stone (Might DC ${dc})`, hint: 'Iron rusts. A good stone does the rest.', check: { stat: 'might', dc },
          success: { text: `You bring a paving stone down on the lock twice. It snaps, the lid springs, and ${6 + dg * 3} gold spills out along with a scattering of toll tokens.`, tone: 'good', gold: 6 + dg * 3, xp: 10 + dg * 3 },
          failure: { text: 'The stone glances off and the whole strongbox tips into the silt. You fish it back out with a bruised hand, and the lock is still shut.', tone: 'bad', hp: -(2 + dg), xp: 2 },
        },
        leave('You leave the strongbox to the silt. It has kept its secret this long.'),
      ],
    };
  },
};

const hermitRiddle: EventTemplate = {
  id: 'hermit_riddle',
  weight: 6,
  contexts: ['road'],
  build: (ctx) => {
    const dg = d(ctx);
    const dc = 13 + Math.floor(dg * 0.4);
    return {
      id: evId(), title: "The Hermit's Riddle", kicker: 'Roadside encounter', icon: 'sun', source: ctx.source, tileId: ctx.tile.id,
      body: [
        'An old man sits on a footbridge across a dry ditch, a walking stick across his knees. He does not move aside.',
        '"One question before the bridge," he says. "I have no voice, but I tell the truth. I have no body, but the wind moves me. What am I?"',
      ],
      choices: [
        {
          id: 'solve', label: 'Answer the riddle', hint: 'He is not asking for a guess. He is asking if you listened.', tone: 'safe',
          requirement: { stat: 'intellect', min: 13 },
          outcome: { text: 'You answer without hurry: an echo. The hermit smiles, steps off the bridge, and presses a wrapped honey cake and a blessing on you. "Most people shout numbers," he says.', tone: 'mystic', rations: 1, blessings: 1, xp: 16 + dg * 4 },
        },
        {
          id: 'talk', label: `Talk your way across (Presence DC ${dc})`, hint: 'A riddle is a door. Doors have hinges.', check: { stat: 'presence', dc },
          success: { text: 'You do not answer the riddle. You tell him about the road behind you until he laughs and waves you across. "Wrong," he says, "but well said." He tosses you a coin.', tone: 'good', gold: 4 + dg * 2, xp: 12 + dg * 3 },
          failure: { text: 'The hermit listens, sighs, and taps his stick on the planks. "An echo," he says. "You would have had it in time." He steps aside anyway, disappointed.', tone: 'neutral', xp: 4 },
        },
        leave('You step around the bridge and wade the dry ditch. The hermit watches you go without a word.'),
      ],
    };
  },
};

const TEMPLATES: EventTemplate[] = [brokenCart, bridgeKeeper, waysideShrine, alchemistsMule, wolfPack, deserterFire, hollowTree, gamblersFire, campFireWatcher, fallenOak, oldWell, tollhouseBox, hermitRiddle];

function pickTemplate(ctx: EventCtx): EventTemplate | null {
  const eligible = TEMPLATES.filter((t) => t.contexts.includes(ctx.source) && (!t.biomes || t.biomes.includes(ctx.tile.biome)));
  if (!eligible.length) return null;
  const total = eligible.reduce((s, t) => s + t.weight, 0);
  let roll = ctx.rng() * total;
  for (const t of eligible) {
    roll -= t.weight;
    if (roll <= 0) return t;
  }
  return eligible[eligible.length - 1];
}

/** Add a short reaction from the traveling companion, if there is one. */
function withCompanionReaction(ctx: EventCtx, event: GameEvent, kind: 'camp' | 'road'): GameEvent {
  const def = companionById(ctx.state.player.companionId);
  if (!def) return event;
  return { ...event, companionLine: { name: def.name.split(' ')[0], text: def.reactions[kind], icon: def.icon } };
}

export function buildRoadEvent(ctx: EventCtx): GameEvent {
  if (ctx.rng() < 0.62) {
    const t = pickTemplate({ ...ctx, source: 'road' });
    if (t) return withCompanionReaction(ctx, t.build({ ...ctx, source: 'road' }), 'road');
  }
  return withCompanionReaction(ctx, buildProceduralEvent({ ...ctx, source: 'road' }), 'road');
}

export function buildSearchEvent(ctx: EventCtx): GameEvent {
  if (ctx.rng() < 0.6) {
    const t = pickTemplate({ ...ctx, source: 'search' });
    if (t) return t.build({ ...ctx, source: 'search' });
  }
  return buildProceduralEvent({ ...ctx, source: 'search' });
}

export function buildCampEvent(ctx: EventCtx): GameEvent {
  const t = pickTemplate({ ...ctx, source: 'camp' });
  const event = t ? t.build({ ...ctx, source: 'camp' }) : buildProceduralEvent({ ...ctx, source: 'camp' });
  return withCompanionReaction(ctx, event, 'camp');
}

// ─── Site events ─────────────────────────────────────────────────────────────
function siteBattle(ctx: EventCtx, title: string, subtitle: string, opts: { mode?: 'standard' | 'lair' | 'boss'; bonusXp?: number; bonusGold?: number; guaranteedLoot?: string[]; boss?: boolean; fleeable?: boolean } = {}): BattleSetup {
  const dg = d(ctx);
  const spawns = buildEncounter(dg, ctx.tile.biome, ctx.rng, opts.mode ?? 'standard');
  return makeBattle(ctx, title, subtitle, spawns, {
    source: 'site',
    siteKey: ctx.tile.id,
    bonusXp: opts.bonusXp ?? 18 + dg * 8,
    bonusGold: opts.bonusGold ?? 10 + dg * 5,
    guaranteedLoot: opts.guaranteedLoot,
    boss: opts.boss,
    fleeable: opts.fleeable,
    lootTier: dg,
  });
}

function ruinEvent(ctx: EventCtx, site: Site): GameEvent {
  const dg = d(ctx);
  const lvl = site.level;
  const dcBase = siteDc(lvl);
  const goldBig = 16 + dg * 12 + lvl * 2;
  const xpBase = 22 + dg * 12 + lvl * 3;
  const item = lootId(ctx);
  const itemName = ITEMS[item].name;
  return {
    id: evId(), title: site.name, kicker: `Ruin · suggested level ${lvl}`, icon: 'ruin', source: ctx.source, tileId: ctx.tile.id,
    body: [site.desc, 'The air inside is cold and mineral, like the inside of a bell. Whatever was kept here has not been left unguarded.'],
    choices: [
      {
        id: 'force', label: `Force the inner door (Might DC ${dcBase + 1})`, hint: 'Old hinges. Older hinges than you.', check: { stat: 'might', dc: dcBase + 1 },
        success: { text: `You shoulder the warped door off its hinges. Beyond it, a stone coffer holds ${goldBig} gold and ${itemName}. You take both and leave before the ceiling changes its mind.`, tone: 'good', gold: goldBig, item, xp: xpBase, clearSite: true },
        failure: { text: 'The door holds — then the lintel gives way instead. Dust and rubble crash down, and the noise wakes something that has been sleeping in the walls.', tone: 'bad', hp: -(3 + dg * 2), battle: siteBattle(ctx, 'Keepers of the Ruin', 'They have been waiting a long time.', { bonusXp: xpBase, bonusGold: 8 + dg * 4, guaranteedLoot: [item] }) },
      },
      {
        id: 'ward', label: `Unravel the ward (Intellect DC ${dcBase + 1})`, hint: 'Every seal is only a sentence with the punctuation rubbed off.', check: { stat: 'intellect', dc: dcBase + 1 },
        success: { text: `You pick apart the old seal, sigil by sigil. The door opens with the sound of a held breath released. Inside: a small reliquary holding ${itemName}, and ${Math.floor(goldBig * 0.6)} gold in old coin.`, tone: 'mystic', gold: Math.floor(goldBig * 0.6), item, xp: xpBase + 10, clearSite: true },
        failure: { text: 'The ward answers your touch with a pulse of force that throws you back against the wall. The door remains shut. So do several things that should not be awake.', tone: 'bad', hp: -(2 + dg * 2), battle: siteBattle(ctx, 'The Waking Ward', 'It was built to keep out people like you.', { bonusXp: xpBase, bonusGold: 8 + dg * 4 }) },
      },
      { id: 'leave', label: 'Leave it sealed', tone: 'safe', outcome: { text: 'You leave the ruin to its silence. Some doors are better respected.', tone: 'neutral' } },
    ],
  };
}

function shrineEvent(ctx: EventCtx, site: Site): GameEvent {
  const dg = d(ctx);
  const lvl = site.level;
  const dcBase = siteDc(lvl);
  const xpBase = 20 + dg * 11 + lvl * 2;
  const takeGold = 10 + dg * 6;
  const item = lootId(ctx);
  return {
    id: evId(), title: site.name, kicker: `Shrine · suggested level ${lvl}`, icon: 'shrine', source: ctx.source, tileId: ctx.tile.id,
    body: [site.desc, 'The stone eyes are patient. They have watched better people than you make worse decisions.'],
    choices: [
      { id: 'offer', label: 'Leave an offering (10 gold)', hint: 'The old rules are simple: give a little, receive a little.', tone: 'safe', requirement: { gold: 10 }, cost: { gold: 10 }, outcome: { text: 'You lay ten coins at the statue\'s feet. Warm light runs up your arms like sunlight through a window, easing old aches and settling something restless behind your ribs.', tone: 'mystic', xp: xpBase, blessings: 1, hpPercent: 0.3, resource: 99, clearSite: true } },
      {
        id: 'pray', label: `Kneel and pray (Wisdom DC ${dcBase})`, hint: 'Ask for nothing. See what answers.', check: { stat: 'wisdom', dc: dcBase },
        success: { text: 'You kneel in the dust and empty your mind. Something vast turns its attention toward you, gently, like a hand cupped around a candle. When you rise, your wounds are closed and your spirit is full.', tone: 'mystic', xp: xpBase + 8, blessings: 1, hpPercent: 0.35, resource: 99, clearSite: true },
        failure: { text: 'You kneel until your knees complain. Whatever listens here either cannot hear you or has stepped away.', tone: 'neutral' },
      },
      { id: 'take', label: `Take the offering bowl`, hint: 'How much could a few coins mean to a stone?', tone: 'greed', outcome: { text: `You lift the bowl and shake ${takeGold} gold into your palm. Behind you, stone grinds on stone as the idol turns its head.`, tone: 'danger', gold: takeGold, battle: siteBattle(ctx, 'The Idol Wakes', 'It was never a god of mercy.', { bonusXp: xpBase, bonusGold: 4 + dg * 3, guaranteedLoot: [item] }) } },
      { id: 'leave', label: 'Back away quietly', tone: 'safe', outcome: { text: 'You back away without turning around. The stone eyes follow you as far as the path.', tone: 'neutral' } },
    ],
  };
}

function groveEvent(ctx: EventCtx, site: Site): GameEvent {
  const dg = d(ctx);
  const lvl = site.level;
  const dcBase = siteDc(lvl);
  const xpBase = 20 + dg * 11 + lvl * 2;
  const goldBig = 14 + dg * 10 + lvl * 2;
  const item = lootId(ctx);
  return {
    id: evId(), title: site.name, kicker: `Grove · suggested level ${lvl}`, icon: 'tree', source: ctx.source, tileId: ctx.tile.id,
    body: [site.desc, 'Nothing here is quite still. Leaves turn to face you. Light falls in shapes that have not decided what they are.'],
    choices: [
      {
        id: 'gather', label: `Gather only what has fallen (Wisdom DC ${dcBase})`, hint: 'The grove rewards a light touch.', check: { stat: 'wisdom', dc: dcBase },
        success: { text: 'You move slowly and take only windfalls. Among the roots you find two sealed healing cordials — left, perhaps, by earlier pilgrims — and a sense that the grove approves of your manners.', tone: 'good', item: 'potion_minor', itemQty: 2, xp: xpBase, clearSite: true },
        failure: { text: 'You reach for a hanging fruit that was not there a moment ago. The grove\'s calm closes like a fist around your thoughts, and the roots begin to move.', tone: 'bad', battle: siteBattle(ctx, 'The Grove Objects', 'You took more than was offered.', { bonusXp: xpBase, bonusGold: 8 + dg * 4 }) },
      },
      {
        id: 'spirit', label: `Ask the green spirit for a boon (Presence DC ${dcBase + 1})`, hint: 'It has been alone a long time. It may be lonely.', check: { stat: 'presence', dc: dcBase + 1 },
        success: { text: 'A face of leaves and rain assembles itself in the shade of the oldest tree. It listens to you, then touches your brow with one cool finger and fills your pack with sweet roots. You feel blessed.', tone: 'mystic', xp: xpBase + 10, blessings: 1, rations: 2, clearSite: true },
        failure: { text: 'The leaves go still. The light goes flat. You have the distinct impression that you have been weighed and found politely wanting.', tone: 'neutral' },
      },
      { id: 'take', label: 'Cut out the heartwood', hint: 'It would fetch a fortune in any market.', tone: 'greed', outcome: { text: 'You raise your blade to the oldest trunk. Every leaf in the grove turns toward you at once. The oldest tree takes its first step in a hundred years.', tone: 'danger', battle: siteBattle(ctx, 'The Grove Defends Itself', 'The trees remember how to move.', { bonusXp: xpBase + 10, bonusGold: goldBig, guaranteedLoot: [item] }) } },
      { id: 'leave', label: 'Leave the grove in peace', tone: 'safe', outcome: { text: 'You walk out the way you came. Behind you, the leaves turn back to the sun.', tone: 'neutral' } },
    ],
  };
}

function towerEvent(ctx: EventCtx, site: Site): GameEvent {
  const dg = d(ctx);
  const lvl = site.level;
  const dcBase = siteDc(lvl);
  const xpBase = 22 + dg * 12 + lvl * 3;
  const goldBig = 20 + dg * 12 + lvl * 2;
  const item = lootId(ctx);
  const itemName = ITEMS[item].name;
  return {
    id: evId(), title: site.name, kicker: `Tower · suggested level ${lvl}`, icon: 'tower', source: ctx.source, tileId: ctx.tile.id,
    body: [site.desc, 'The door is open. That is either an invitation or a mistake. In your experience, towers rarely make mistakes.'],
    choices: [
      {
        id: 'study', label: `Climb to the study (Intellect DC ${dcBase})`, hint: 'Wizards leave notes. Notes are loot with worse handwriting.', check: { stat: 'intellect', dc: dcBase },
        success: { text: `You climb a spiral stair that seems longer going down than up. The study is a wreck of spilled ink and burnt diagrams, but the strongbox under the desk is intact: ${itemName} and ${Math.floor(goldBig * 0.8)} gold.`, tone: 'good', gold: Math.floor(goldBig * 0.8), item, xp: xpBase + 8, clearSite: true },
        failure: { text: 'At the top of the stair, a half-finished summoning circle drinks your attention like water. Something shaped like a hand of smoke reaches out of it, followed by the rest of something.', tone: 'bad', battle: siteBattle(ctx, "The Tower's Tenant", 'It has been alone too long.', { bonusXp: xpBase, bonusGold: 10 + dg * 5 }) },
      },
      {
        id: 'seal', label: `Close the wards (Wisdom DC ${dcBase})`, hint: 'A tower leaks magic like a cracked cup. Seal it.', check: { stat: 'wisdom', dc: dcBase },
        success: { text: 'You find the broken ward-stone behind the tower and mend its crack with a word and a pinch of ash. The hum in the air settles into silence. A little of the tower\'s old protection stays with you.', tone: 'mystic', xp: xpBase + 10, blessings: 1, clearSite: true },
        failure: { text: 'The tower\'s wards push back into your skull like a door slammed from the other side. You sit down hard in the grass and decide to breathe for a while.', tone: 'bad', hp: -(3 + dg * 2) },
      },
      {
        id: 'break', label: `Break the seal by force (Might DC ${dcBase + 2})`, hint: 'Wards are only stone and stubbornness.', check: { stat: 'might', dc: dcBase + 2 },
        success: { text: `You put your back into the door and heave. Something old snaps, the tower gives up its treasury, and ${goldBig + 10} gold finds its way into your pack along with ${itemName}.`, tone: 'good', gold: goldBig + 10, item, xp: xpBase, clearSite: true },
        failure: { text: 'The door bursts inward harder than you pushed. Something inside stands up very fast, and it is not pleased to see you.', tone: 'bad', battle: siteBattle(ctx, "The Tower's Tenant", 'It has been alone too long.', { bonusXp: xpBase, bonusGold: 10 + dg * 5 }) },
      },
      { id: 'leave', label: 'Leave the tower be', tone: 'safe', outcome: { text: 'You leave the tower to its creaks and its glowing window.', tone: 'neutral' } },
    ],
  };
}

function mineEvent(ctx: EventCtx, site: Site): GameEvent {
  const dg = d(ctx);
  const lvl = site.level;
  const dcBase = siteDc(lvl);
  const xpBase = 18 + dg * 10 + lvl * 2;
  const goldBig = 16 + dg * 10 + lvl * 2;
  const item = lootId(ctx);
  const ore = dg >= 4 ? 'mat_stariron' : 'mat_coin';
  return {
    id: evId(), title: site.name, kicker: `Mine · suggested level ${lvl}`, icon: 'mine', source: ctx.source, tileId: ctx.tile.id,
    body: [site.desc, 'The timbers are old. The dark is older. Somewhere below, water drips with a rhythm too regular to be only water.'],
    choices: [
      {
        id: 'dig', label: `Work the richest seam (Vitality DC ${dcBase + 1})`, hint: 'Swing until the rock gives. Mind the ceiling.', check: { stat: 'vitality', dc: dcBase + 1 },
        success: { text: `You work the seam until your arms shake. When it finally splits, ${goldBig} gold in raw nuggets and a sack of ore come away in your hands. You climb out before the dust settles.`, tone: 'good', gold: goldBig, item: ore, xp: xpBase, clearSite: true },
        failure: { text: 'The seam holds. The ceiling does not. You crawl out from a pile of rubble with your ears ringing and a fresh cut on your scalp.', tone: 'bad', hp: -(3 + dg * 2) },
      },
      {
        id: 'prop', label: `Shore up the tunnel and dig carefully (Agility DC ${dcBase})`, hint: 'Slow work is safe work.', check: { stat: 'agility', dc: dcBase },
        success: { text: `You wedge the old props with flat stones and work the loose ore by hand. It takes time, but you leave with ${Math.floor(goldBig * 0.8)} gold, a fine sack of ore, and all your fingers.`, tone: 'good', gold: Math.floor(goldBig * 0.8), item: ore, xp: xpBase + 6, clearSite: true },
        failure: { text: 'A support beam cracks like a gunshot. Ore is not the only thing the noise brings to the tunnel mouth.', tone: 'bad', battle: siteBattle(ctx, 'Something in the Shaft', 'The noise carried.', { bonusXp: xpBase, bonusGold: 8 + dg * 4, guaranteedLoot: [item] }) },
      },
      { id: 'leave', label: 'Leave the dark alone', tone: 'safe', outcome: { text: 'You decide the mine can keep its secrets and its water-drip.', tone: 'neutral' } },
    ],
  };
}

function waystoneEvent(ctx: EventCtx, site: Site): GameEvent {
  const dg = d(ctx);
  const lvl = site.level;
  const dcBase = siteDc(lvl);
  const xpBase = 14 + dg * 8 + lvl;
  // A stone that was studied without attuning stays on the site screen so it can still be bound.
  const studied = !!ctx.state.cleared[String(ctx.tile.id)];
  const choices: EventChoice[] = [
    { id: 'attune', label: 'Attune yourself to the waystone', hint: 'Bind this stone. It becomes a sanctuary and a stop on the waystone road.', tone: 'magic', outcome: { text: 'You press your palm to the stone. Warmth pours up your arm, and the rune for "home" settles behind your eyes. You feel rested, whole, and quietly certain that this place remembers you. The stone is bound to you now; you can step from here to any other bound waystone.', tone: 'mystic', hpPercent: 0.6, resource: 99, sanctuary: true, clearSite: true, xp: xpBase } },
    { id: 'leave', label: 'Walk on', tone: 'safe', outcome: { text: 'You leave the waystone humming quietly to itself.', tone: 'neutral' } },
  ];
  if (!studied) {
    choices.splice(1, 0, {
      id: 'study', label: `Study the runes (Intellect DC ${dcBase})`, hint: 'There is more here than a door.', check: { stat: 'intellect', dc: dcBase },
      success: { text: 'You copy the runes into the margin of your notes. The last line reads like a key turning in a lock, and something in your mind turns with it. You also find a tonic tucked into a hollow in the base.', tone: 'mystic', xp: xpBase + 15, item: 'tonic', clearSite: true },
      failure: { text: 'The runes swim whenever you look directly at them. You come away with a headache and a page of scribbles.', tone: 'bad', hp: -(1 + Math.floor(dg / 2)) },
    });
  }
  return {
    id: evId(), title: site.name, kicker: `Waystone · suggested level ${lvl}`, icon: 'waystone', source: ctx.source, tileId: ctx.tile.id,
    body: [site.desc, 'The runes are old enough that the language they were cut in has forgotten its own name. One symbol still glows: a small, patient mark like a doorway.'],
    choices,
  };
}

export function buildSiteEvent(ctx: EventCtx): GameEvent {
  const site = ctx.tile.site;
  if (!site) return buildSearchEvent(ctx);
  switch (site.type) {
    case 'ruin': return ruinEvent(ctx, site);
    case 'shrine': return shrineEvent(ctx, site);
    case 'grove': return groveEvent(ctx, site);
    case 'tower': return towerEvent(ctx, site);
    case 'mine': return mineEvent(ctx, site);
    case 'waystone': return waystoneEvent(ctx, site);
    default: return buildSearchEvent(ctx);
  }
}

/** Lair sites start a battle directly (no event screen). */
export function buildLairBattle(ctx: EventCtx): BattleSetup {
  const dg = d(ctx);
  const spawns = buildEncounter(dg, ctx.tile.biome, ctx.rng, 'lair');
  const site = ctx.tile.site;
  return makeBattle(ctx, site?.name ?? 'The Lair', 'Something here has learned not to fear the road.', spawns, {
    source: 'lair',
    siteKey: ctx.tile.id,
    bonusXp: 22 + dg * 8,
    bonusGold: 12 + dg * 6,
    lootTier: dg,
  });
}
