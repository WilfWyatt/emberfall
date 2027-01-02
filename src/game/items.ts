import type {
  ArmorDef,
  ConsumableDef,
  ItemDef,
  MaterialDef,
  QuestItemDef,
  TrinketDef,
  WeaponDef,
} from './types';

const weapons: WeaponDef[] = [
  // ── Tier 1 ────────────────────────────────────────────────────────────────
  { id: 'w_dagger', name: "Cutpurse's Blade", kind: 'weapon', tier: 1, rarity: 'common', value: 18, icon: 'dagger', dice: '1d6', damageType: 'piercing', attackStat: 'agility', bonus: 0, critRange: 19, description: 'A narrow blade with a notched guard. Scores a critical hit on 19–20.' },
  { id: 'w_longsword', name: 'Iron Longsword', kind: 'weapon', tier: 1, rarity: 'common', value: 26, icon: 'sword', dice: '1d8', damageType: 'slashing', attackStat: 'might', bonus: 0, description: 'A dependable blade with a worn leather grip. 1d8 slashing using Might.' },
  { id: 'w_mace', name: 'Iron Mace', kind: 'weapon', tier: 1, rarity: 'common', value: 18, icon: 'mace', dice: '1d6', damageType: 'bludgeoning', attackStat: 'might', bonus: 0, description: 'Simple, heavy, and honest. 1d6 bludgeoning using Might.' },
  { id: 'w_staff', name: 'Knotwood Staff', kind: 'weapon', tier: 1, rarity: 'common', value: 18, icon: 'staff', dice: '1d6', damageType: 'bludgeoning', attackStat: 'intellect', bonus: 0, description: 'A spell-carved staff. Its strikes use Intellect instead of Might.' },
  { id: 'w_bow', name: 'Yew Shortbow', kind: 'weapon', tier: 1, rarity: 'common', value: 28, icon: 'bow', dice: '1d8', damageType: 'piercing', attackStat: 'agility', bonus: 0, ranged: true, description: 'A quiet bow that has fed its owner more than once. 1d8 piercing using Agility.' },
  { id: 'w_warhammer', name: 'Iron Warhammer', kind: 'weapon', tier: 1, rarity: 'common', value: 34, icon: 'mace', dice: '1d10', damageType: 'bludgeoning', attackStat: 'might', bonus: 0, requires: { might: 12 }, description: 'A skull-shaped weight on an iron haft. 1d10 bludgeoning. Requires Might 12.' },
  { id: 'w_greataxe', name: 'Bearded Greataxe', kind: 'weapon', tier: 1, rarity: 'common', value: 42, icon: 'axe', dice: '1d12', damageType: 'slashing', attackStat: 'might', bonus: 0, twoHanded: true, requires: { might: 13 }, description: 'A massive two-handed axe with a hooked beard. 1d12 slashing. Requires Might 13.' },
  { id: 'w_rapier', name: "Duelist's Rapier", kind: 'weapon', tier: 1, rarity: 'common', value: 36, icon: 'dagger', dice: '1d8', damageType: 'piercing', attackStat: 'agility', bonus: 0, critRange: 19, description: 'Long, thin and rude about it. 1d8 piercing using Agility. Scores a critical hit on 19–20.' },
  { id: 'w_crossbow', name: 'Heavy Crossbow', kind: 'weapon', tier: 1, rarity: 'common', value: 40, icon: 'bow', dice: '1d10', damageType: 'piercing', attackStat: 'agility', bonus: 0, ranged: true, requires: { agility: 12 }, description: 'A crank-loaded crossbow with a wicked kick. 1d10 piercing. Requires Agility 12.' },
  { id: 'w_heartwood', name: 'Heartwood Staff', kind: 'weapon', tier: 1, rarity: 'uncommon', value: 38, icon: 'staff', dice: '1d8', damageType: 'bludgeoning', attackStat: 'intellect', bonus: 0, description: 'Cut from a tree that remembered being a wand. 1d8 bludgeoning using Intellect.' },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  { id: 'w_emberbite', name: 'Emberbite', kind: 'weapon', tier: 2, rarity: 'uncommon', value: 125, icon: 'sword', dice: '1d8', damageType: 'slashing', attackStat: 'might', bonus: 1, bonusDamage: [{ dice: '1d4', type: 'fire' }], description: '+1 longsword. On a hit, deals an extra 1d4 fire damage.' },
  { id: 'w_frostfang', name: 'Frostfang', kind: 'weapon', tier: 2, rarity: 'uncommon', value: 130, icon: 'dagger', dice: '1d6', damageType: 'piercing', attackStat: 'agility', bonus: 1, critRange: 19, bonusDamage: [{ dice: '1d4', type: 'frost' }], onHit: [{ status: 'off_balance', turns: 1 }], description: '+1 dagger. Deals an extra 1d4 frost damage and leaves the target Off Balance for 1 turn. Crits on 19–20.' },
  { id: 'w_stormbow', name: 'Stormstring Bow', kind: 'weapon', tier: 2, rarity: 'uncommon', value: 140, icon: 'bow', dice: '1d8', damageType: 'piercing', attackStat: 'agility', bonus: 1, ranged: true, bonusDamage: [{ dice: '1d4', type: 'lightning' }], description: '+1 bow. Each arrow carries an extra 1d4 lightning damage and hums after it lands.' },
  { id: 'w_dawnmace', name: 'Dawnward Mace', kind: 'weapon', tier: 2, rarity: 'uncommon', value: 135, icon: 'mace', dice: '1d6', damageType: 'bludgeoning', attackStat: 'might', bonus: 1, bonusDamage: [{ dice: '1d6', type: 'radiant' }], description: '+1 mace. Deals an extra 1d6 radiant damage to the unworthy.' },
  { id: 'w_arcanestaff', name: 'Ember Star Staff', kind: 'weapon', tier: 2, rarity: 'uncommon', value: 130, icon: 'staff', dice: '1d6', damageType: 'bludgeoning', attackStat: 'intellect', bonus: 1, bonusDamage: [{ dice: '1d4', type: 'fire' }], description: '+1 staff. Strikes use Intellect and deal an extra 1d4 fire damage.' },
  { id: 'w_nightthorn', name: 'Nightthorn', kind: 'weapon', tier: 2, rarity: 'uncommon', value: 135, icon: 'dagger', dice: '1d6', damageType: 'piercing', attackStat: 'agility', bonus: 1, critRange: 19, bonusDamage: [{ dice: '1d4', type: 'poison' }], description: '+1 dagger. Deals an extra 1d4 poison damage. Crits on 19–20.' },

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  { id: 'w_kingsbane', name: 'Kingsbane', kind: 'weapon', tier: 3, rarity: 'rare', value: 370, icon: 'sword', dice: '1d8', damageType: 'slashing', attackStat: 'might', bonus: 2, bonusDamage: [{ dice: '1d6', type: 'radiant' }], description: '+2 longsword. Deals an extra 1d6 radiant damage. The last king who carried it did not carry it long.' },
  { id: 'w_voidthorn', name: 'Voidthorn', kind: 'weapon', tier: 3, rarity: 'rare', value: 360, icon: 'dagger', dice: '1d6', damageType: 'piercing', attackStat: 'agility', bonus: 2, critRange: 19, bonusDamage: [{ dice: '1d6', type: 'psychic' }], description: '+2 dagger. Deals an extra 1d6 psychic damage. Crits on 19–20. It whispers when it is bored.' },
  { id: 'w_skyfall', name: 'Skyfall Longbow', kind: 'weapon', tier: 3, rarity: 'rare', value: 390, icon: 'bow', dice: '1d8', damageType: 'piercing', attackStat: 'agility', bonus: 2, ranged: true, bonusDamage: [{ dice: '1d6', type: 'lightning' }], description: '+2 bow. Each arrow deals an extra 1d6 lightning damage and leaves a smell of rain.' },
  { id: 'w_sunspire', name: 'Sunspire Staff', kind: 'weapon', tier: 3, rarity: 'rare', value: 370, icon: 'staff', dice: '1d6', damageType: 'bludgeoning', attackStat: 'intellect', bonus: 2, bonusDamage: [{ dice: '1d6', type: 'radiant' }], description: '+2 staff. Strikes use Intellect and deal an extra 1d6 radiant damage.' },
  { id: 'w_titan', name: "Titan's Wake", kind: 'weapon', tier: 3, rarity: 'epic', value: 420, icon: 'axe', dice: '1d12', damageType: 'slashing', attackStat: 'might', bonus: 2, twoHanded: true, requires: { might: 15 }, bonusDamage: [{ dice: '1d6', type: 'fire' }], description: '+2 greataxe. Deals an extra 1d6 fire damage. Requires Might 15.' },
  { id: 'w_requiem', name: 'Requiem', kind: 'weapon', tier: 3, rarity: 'rare', value: 380, icon: 'mace', dice: '1d6', damageType: 'bludgeoning', attackStat: 'might', bonus: 2, bonusDamage: [{ dice: '1d8', type: 'necrotic' }], description: '+2 mace. Deals an extra 1d8 necrotic damage. The bell it resembles has never been found.' },
];

const armors: ArmorDef[] = [
  { id: 'a_garb', name: "Wayfarer's Garb", kind: 'armor', tier: 1, rarity: 'common', value: 14, icon: 'armor', baseAc: 12, description: 'Sturdy travel clothes, stitched with quiet wards. AC 12 + Agility.' },
  { id: 'a_padded', name: 'Padded Jerkin', kind: 'armor', tier: 1, rarity: 'common', value: 20, icon: 'armor', baseAc: 12, description: 'Quilted linen and stubbornness. AC 12 + Agility.' },
  { id: 'a_leather', name: 'Boiled Leather', kind: 'armor', tier: 1, rarity: 'common', value: 34, icon: 'armor', baseAc: 13, description: 'Hardened leather that moves when you do. AC 13 + Agility.' },
  { id: 'a_scale', name: 'Ironbark Scale', kind: 'armor', tier: 1, rarity: 'common', value: 48, icon: 'armor', baseAc: 14, maxDex: 2, description: 'Overlapping bark-hard scales. AC 14 + Agility (maximum +2).' },
  { id: 'a_mail', name: 'Ironbound Mail', kind: 'armor', tier: 1, rarity: 'common', value: 55, icon: 'armor', baseAc: 15, maxDex: 0, description: 'A soldier\'s hauberk, mended a dozen times. AC 15, no Agility bonus.' },
  { id: 'a_shadowweave', name: 'Shadowweave Coat', kind: 'armor', tier: 2, rarity: 'uncommon', value: 165, icon: 'armor', baseAc: 13, bonus: 1, description: '+1 AC. A coat of night-spun silk that adds your full Agility (AC 14 + Agility).' },
  { id: 'a_dragonhide', name: 'Emberhide Scale', kind: 'armor', tier: 2, rarity: 'rare', value: 195, icon: 'armor', baseAc: 15, maxDex: 2, bonus: 1, resistances: ['fire'], description: '+1 AC. Scale cut from an ember drake. AC 16 + Agility (maximum +2). Resistance to fire damage.' },
  { id: 'a_warded_chain', name: 'Warded Chain', kind: 'armor', tier: 2, rarity: 'uncommon', value: 175, icon: 'armor', baseAc: 16, maxDex: 0, description: 'Chain inlaid with silver prayers. AC 16, no Agility bonus.' },
  { id: 'a_wardplate', name: 'Wardplate of the Dawn', kind: 'armor', tier: 3, rarity: 'rare', value: 365, icon: 'armor', baseAc: 18, maxDex: 0, bonus: 1, requires: { might: 13 }, resistances: ['necrotic'], description: '+1 AC. Heavy plate lit by inlaid gold. AC 19, no Agility bonus. Requires Might 13. Resistance to necrotic damage.' },
  { id: 'a_stormcloak', name: 'Stormweave Mantle', kind: 'armor', tier: 3, rarity: 'rare', value: 345, icon: 'armor', baseAc: 13, bonus: 2, resistances: ['lightning'], description: '+2 AC. A mantle woven from thunderheads. AC 15 + Agility. Resistance to lightning damage.' },
];

const trinkets: TrinketDef[] = [
  { id: 't_wolf_fang', name: 'Wolf-Fang Charm', kind: 'trinket', tier: 1, rarity: 'uncommon', value: 60, icon: 'gem', passives: { attackBonus: 1 }, description: '+1 to all attack rolls. The fang still twitches toward weakness.' },
  { id: 't_ward_charm', name: 'Rowan Ward', kind: 'trinket', tier: 1, rarity: 'uncommon', value: 55, icon: 'gem', passives: { acBonus: 1 }, description: '+1 AC. A bundle of rowan twigs tied with red thread.' },
  { id: 't_hearthstone', name: 'Hearthstone', kind: 'trinket', tier: 1, rarity: 'uncommon', value: 65, icon: 'gem', passives: { hpBonus: 8 }, description: '+8 maximum HP. Warm even in the deepest cold.' },
  { id: 't_wellspring', name: 'Wellspring Locket', kind: 'trinket', tier: 1, rarity: 'uncommon', value: 60, icon: 'gem', passives: { resourceBonus: 2 }, description: '+2 maximum class resource. It hums when your reserve runs low.' },
  { id: 't_stag_pendant', name: "Stag's Leap Pendant", kind: 'trinket', tier: 1, rarity: 'uncommon', value: 45, icon: 'gem', passives: { initiativeBonus: 3 }, description: '+3 initiative. A carved stag, always mid-leap.' },
  { id: 't_iron_icon', name: 'Iron Icon', kind: 'trinket', tier: 1, rarity: 'uncommon', value: 50, icon: 'gem', passives: { saveBonus: 1 }, description: '+1 to all saving throws. A small, unlovely god for hard moments.' },
  { id: 't_ember_ring', name: 'Emberglass Ring', kind: 'trinket', tier: 2, rarity: 'uncommon', value: 130, icon: 'gem', passives: { spellBonus: 1 }, description: '+1 to spell attack rolls and spell save DC. The stone holds a coal of old fire.' },
  { id: 't_archivist_prism', name: "Archivist's Prism", kind: 'trinket', tier: 2, rarity: 'rare', value: 225, icon: 'gem', passives: { spellBonus: 2 }, description: '+2 to spell attack rolls and spell save DC. It splits one thought into seven.' },
  { id: 't_dragon_eye', name: "Dragon's Eye", kind: 'trinket', tier: 2, rarity: 'rare', value: 190, icon: 'gem', passives: { attackBonus: 1, initiativeBonus: 1 }, description: '+1 to all attack rolls and +1 initiative. It blinks first.' },
  { id: 't_titan_heart', name: "Titan's Heart", kind: 'trinket', tier: 2, rarity: 'rare', value: 190, icon: 'heart', passives: { hpBonus: 14 }, description: '+14 maximum HP. It beats once every hundred years.' },
  { id: 't_phoenix_feather', name: 'Phoenix Feather', kind: 'trinket', tier: 2, rarity: 'rare', value: 175, icon: 'flame', passives: { acBonus: 1 }, resistances: ['fire'], description: '+1 AC and resistance to fire damage. It is always slightly too warm.' },
  { id: 't_star_lens', name: 'Star-Eater Lens', kind: 'trinket', tier: 3, rarity: 'rare', value: 330, icon: 'gem', passives: { attackBonus: 1, spellBonus: 1 }, description: '+1 to all attack rolls and +1 to spell attack rolls and spell save DC. A lens of black glass that makes distant things nearer.' },
  { id: 't_world_heart', name: 'Heart of the World', kind: 'trinket', tier: 3, rarity: 'epic', value: 370, icon: 'heart', passives: { hpBonus: 20, saveBonus: 1 }, description: '+20 maximum HP and +1 to all saving throws. It is warm. It is patient.' },
  { id: 't_leviathan', name: 'Leviathan Scale', kind: 'trinket', tier: 3, rarity: 'rare', value: 350, icon: 'shield', passives: { acBonus: 2 }, resistances: ['frost'], description: '+2 AC and resistance to frost damage. No sea should hold anything that shed this.' },
  { id: 't_crown_echo', name: "Crown's Echo", kind: 'trinket', tier: 3, rarity: 'epic', value: 390, icon: 'crown', passives: { attackBonus: 1, spellBonus: 1, resourceBonus: 2 }, description: '+1 to all attack rolls, +1 to spell attacks and save DC, and +2 maximum class resource. A sliver of the Sundered Crown, still certain it is owed obedience.' },
  { id: 't_crown_whole', name: 'Crown Reforged', kind: 'trinket', tier: 3, rarity: 'epic', value: 900, icon: 'crown', passives: { attackBonus: 2, spellBonus: 2, acBonus: 1, saveBonus: 1 }, description: '+1 AC, +2 to all attack rolls, +2 to spell attacks and spell save DC, and +1 to all saving throws. The whole crown, carried not to rule with but to remember what you held together.' },
  { id: 't_warden_signet', name: "Warden's Signet", kind: 'trinket', tier: 2, rarity: 'rare', value: 180, icon: 'shield', passives: { acBonus: 1 }, description: '+1 AC. A worn iron signet on a leather cord. Tamsin\'s oath is pressed into the face.' },
  { id: 't_herb_satchel', name: "Herbalist's Satchel", kind: 'trinket', tier: 2, rarity: 'rare', value: 180, icon: 'pouch', passives: { hpBonus: 12 }, description: '+12 maximum HP. It smells of bitterroot and warm earth. Lira packed it for you.' },
  { id: 't_scout_compass', name: "Scout's Compass", kind: 'trinket', tier: 2, rarity: 'rare', value: 180, icon: 'compass', passives: { attackBonus: 1, initiativeBonus: 2 }, description: '+1 to all attack rolls and +2 initiative. Its needle points at the nearest way out, or the nearest way in.' },
  { id: 't_scholar_codex', name: 'Annotated Codex', kind: 'trinket', tier: 2, rarity: 'rare', value: 180, icon: 'book', passives: { spellBonus: 1, saveBonus: 1 }, description: '+1 to spell attack rolls and spell save DC, and +1 to all saving throws. Oren\'s notes crowd every margin.' },
];

const consumables: ConsumableDef[] = [
  { id: 'potion_minor', name: 'Cordial of Minor Healing', kind: 'consumable', tier: 1, rarity: 'common', value: 18, icon: 'potion', usableInBattle: true, usableOutsideBattle: true, use: { effect: 'heal', dice: '2d4', flat: 2 }, description: 'Restores 2d4 + 2 HP. Use it as an action in battle.' },
  { id: 'potion_greater', name: 'Cordial of Greater Healing', kind: 'consumable', tier: 2, rarity: 'uncommon', value: 46, icon: 'potion', usableInBattle: true, usableOutsideBattle: true, use: { effect: 'heal', dice: '4d4', flat: 6 }, description: 'Restores 4d4 + 6 HP. Use it as an action in battle.' },
  { id: 'potion_supreme', name: 'Sovereign Elixir', kind: 'consumable', tier: 3, rarity: 'rare', value: 110, icon: 'potion', usableInBattle: true, usableOutsideBattle: true, use: { effect: 'heal', dice: '8d4', flat: 10 }, description: 'Restores 8d4 + 10 HP. Use it as an action in battle.' },
  { id: 'tonic', name: 'Verve Tonic', kind: 'consumable', tier: 1, rarity: 'common', value: 24, icon: 'tonic', usableInBattle: true, usableOutsideBattle: true, use: { effect: 'resource', amount: 4 }, description: 'Restores 4 points of your class resource. Use it as an action in battle.' },
  { id: 'antidote', name: 'Clarifying Draught', kind: 'consumable', tier: 1, rarity: 'common', value: 20, icon: 'potion', usableInBattle: true, usableOutsideBattle: false, use: { effect: 'cleanse' }, description: 'Removes all debuffs from you in battle. Use it as an action.' },
  { id: 'fireflask', name: 'Fire Flask', kind: 'consumable', tier: 1, rarity: 'uncommon', value: 36, icon: 'flame', usableInBattle: true, usableOutsideBattle: false, use: { effect: 'bomb', dice: '3d6', damageType: 'fire', saveDc: 13 }, description: 'Hurl at every enemy. Each makes an Agility save vs DC 13, taking 3d6 fire damage on a failure, half on a success. Use it as an action.' },
  { id: 'frostflask', name: 'Rime Flask', kind: 'consumable', tier: 2, rarity: 'uncommon', value: 40, icon: 'snowflake', usableInBattle: true, usableOutsideBattle: false, use: { effect: 'bomb', dice: '3d6', damageType: 'frost', saveDc: 13 }, description: 'Shatters into killing cold. Every enemy makes a Vitality save vs DC 13, taking 3d6 frost damage on a failure, half on a success. Use it as an action.' },
  { id: 'valor', name: 'Draught of Valor', kind: 'consumable', tier: 2, rarity: 'uncommon', value: 42, icon: 'tonic', usableInBattle: true, usableOutsideBattle: false, use: { effect: 'buff', status: 'blessed', turns: 3 }, description: 'Gain Blessed (+2 to attack rolls and saving throws) for 3 turns. Use it as an action.' },
];

const materials: MaterialDef[] = [
  { id: 'mat_fang', name: 'Monster Fang', kind: 'material', rarity: 'common', value: 6, icon: 'pouch', description: 'A curio for alchemists and a warning for everyone else. Sell it in town.' },
  { id: 'mat_moss', name: 'Glowing Moss', kind: 'material', rarity: 'common', value: 8, icon: 'pouch', description: 'It lights the inside of your pack with a faint green glow. Sell it in town.' },
  { id: 'mat_coin', name: 'Ancient Coin', kind: 'material', rarity: 'uncommon', value: 12, icon: 'pouch', description: 'The face has been worn smooth. The crown stamped on the back has not. Sell it in town.' },
  { id: 'mat_core', name: 'Ember Core', kind: 'material', rarity: 'uncommon', value: 26, icon: 'pouch', description: 'Warm for hours after the creature that made it has gone cold. Sell it in town.' },
  { id: 'mat_stariron', name: 'Star Iron', kind: 'material', rarity: 'rare', value: 45, icon: 'pouch', description: 'Metal that fell from the sky and never quite agreed to be ordinary. Sell it in town.' },
  { id: 'mat_scale', name: 'Wyrm Scale', kind: 'material', rarity: 'rare', value: 70, icon: 'pouch', description: 'Harder than a shield and twice as proud. Sell it in town.' },
];

const questItems: QuestItemDef[] = [
  { id: 'relic_lyre', name: 'Ivory Lyre', kind: 'quest', rarity: 'quest', value: 0, icon: 'gem', description: 'A small lyre of yellowed ivory. One string still sounds a note no one living taught it.' },
  { id: 'relic_signet', name: 'Drowned Signet', kind: 'quest', rarity: 'quest', value: 0, icon: 'gem', description: 'A signet ring furred with green salt. The crest is a crowned fish.' },
  { id: 'relic_censer', name: 'Ash Censer', kind: 'quest', rarity: 'quest', value: 0, icon: 'gem', description: 'A silver censer that gives off warm ash and the smell of a burnt library.' },
  { id: 'relic_key', name: 'Crow-Crowned Key', kind: 'quest', rarity: 'quest', value: 0, icon: 'gem', description: 'A black iron key whose bow is shaped like a crow wearing a crown.' },
  { id: 'relic_blade', name: 'Broken Oathblade', kind: 'quest', rarity: 'quest', value: 0, icon: 'gem', description: 'The hilt and first hand-span of a blade. The break is old and very clean.' },
  { id: 'relic_idol', name: 'Weeping Idol', kind: 'quest', rarity: 'quest', value: 0, icon: 'gem', description: 'A squat stone figure with a slick of moisture on its cheeks. It is not raining.' },
];

const storyItems: QuestItemDef[] = [
  { id: 'shard_ember', name: 'Ember Shard', kind: 'quest', rarity: 'quest', value: 0, icon: 'flame', description: 'A jagged piece of the Sundered Crown. It is warm as a coal and hums when the wind turns.' },
  { id: 'shard_hollow', name: 'Hollow Shard', kind: 'quest', rarity: 'quest', value: 0, icon: 'crown', description: 'The second piece of the Sundered Crown. It is cold, weightless, and waits for its other half.' },
];

export const ALL_ITEMS: ItemDef[] = [...weapons, ...armors, ...trinkets, ...consumables, ...materials, ...questItems, ...storyItems];
export const ITEMS: Record<string, ItemDef> = Object.fromEntries(ALL_ITEMS.map((i) => [i.id, i]));

export const QUEST_ITEMS = questItems;

export function getItem(id: string): ItemDef {
  const item = ITEMS[id];
  if (!item) throw new Error(`Unknown item: ${id}`);
  return item;
}

export function itemName(id: string): string {
  return ITEMS[id]?.name ?? id;
}

export const START_MARKET_STOCK = [
  'w_warhammer', 'w_rapier', 'w_greataxe', 'w_crossbow', 'w_heartwood',
  'a_leather', 'a_scale',
  't_wolf_fang', 't_ward_charm', 't_hearthstone', 't_wellspring', 't_stag_pendant', 't_iron_icon',
];

export const MARKET_STOCK_BY_TIER: Record<number, { weapons: string[]; armors: string[]; trinkets: string[] }> = {
  1: {
    weapons: ['w_longsword', 'w_dagger', 'w_mace', 'w_staff', 'w_bow'],
    armors: ['a_padded', 'a_leather', 'a_scale'],
    trinkets: ['t_wolf_fang', 't_ward_charm', 't_hearthstone', 't_wellspring', 't_stag_pendant', 't_iron_icon'],
  },
  2: {
    weapons: ['w_emberbite', 'w_frostfang', 'w_stormbow', 'w_dawnmace', 'w_arcanestaff', 'w_nightthorn'],
    armors: ['a_shadowweave', 'a_dragonhide', 'a_warded_chain'],
    trinkets: ['t_ember_ring', 't_archivist_prism', 't_dragon_eye', 't_titan_heart', 't_phoenix_feather'],
  },
  3: {
    weapons: ['w_kingsbane', 'w_voidthorn', 'w_skyfall', 'w_sunspire', 'w_titan', 'w_requiem'],
    armors: ['a_wardplate', 'a_stormcloak'],
    trinkets: ['t_star_lens', 't_world_heart', 't_leviathan', 't_crown_echo'],
  },
};

export const CONSUMABLE_STOCK: { id: string; tier: number }[] = [
  { id: 'potion_minor', tier: 1 },
  { id: 'tonic', tier: 1 },
  { id: 'antidote', tier: 1 },
  { id: 'fireflask', tier: 1 },
  { id: 'potion_greater', tier: 2 },
  { id: 'frostflask', tier: 2 },
  { id: 'valor', tier: 2 },
  { id: 'potion_supreme', tier: 3 },
];

export const RATION_PRICE = 5;

/** Sell price for an item. */
export function sellPrice(id: string): number {
  return Math.max(1, Math.floor((ITEMS[id]?.value ?? 0) * 0.5));
}

/** Random loot for a given danger tier (1-5 → roughly tier 1-3). */
export function rollLoot(tier: number, rng: () => number, count = 1): { id: string; qty: number }[] {
  const out: { id: string; qty: number }[] = [];
  const gearTier = tier >= 5 ? 3 : tier >= 3 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const roll = rng();
    if (roll < 0.32) {
      // equipment
      const pool = MARKET_STOCK_BY_TIER[gearTier];
      const kindRoll = rng();
      let id: string;
      if (kindRoll < 0.45) id = pool.weapons[Math.floor(rng() * pool.weapons.length)];
      else if (kindRoll < 0.7) id = pool.armors[Math.floor(rng() * pool.armors.length)];
      else id = pool.trinkets[Math.floor(rng() * pool.trinkets.length)];
      out.push({ id, qty: 1 });
    } else if (roll < 0.58) {
      const potions = ['potion_minor', 'potion_greater', 'potion_supreme'];
      out.push({ id: potions[Math.min(2, Math.max(0, gearTier - 1))], qty: 1 });
      if (tier >= 3 && rng() < 0.4) out.push({ id: 'tonic', qty: 1 });
    } else {
      const mats = tier >= 5 ? ['mat_scale', 'mat_stariron', 'mat_core'] : tier >= 3 ? ['mat_stariron', 'mat_core', 'mat_coin'] : ['mat_fang', 'mat_moss', 'mat_coin'];
      out.push({ id: mats[Math.floor(rng() * mats.length)], qty: tier >= 4 ? 2 : 1 });
    }
  }
  return out;
}
