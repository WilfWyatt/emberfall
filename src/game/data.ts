import type {
  AbilityDef,
  AncestryDef,
  BoonDef,
  ClassDef,
  FieldRule,
  OriginDef,
  StatKey,
  StatusDef,
  StatusId,
  WeatherDef,
  WeatherId,
} from './types';

export const LEVEL_CAP = 12;

export function xpForNext(level: number): number {
  return 100 + (level - 1) * 100 + Math.floor((level - 1) * (level - 1) * 12.5);
}

export const STATUSES: Record<StatusId, StatusDef> = {
  burning: { id: 'burning', name: 'Burning', icon: 'flame', kind: 'debuff', description: 'Takes its value in fire damage at the start of each turn.' },
  bleeding: { id: 'bleeding', name: 'Bleeding', icon: 'droplets', kind: 'debuff', description: 'Takes its value in damage at the start of each turn.' },
  poisoned: { id: 'poisoned', name: 'Poisoned', icon: 'bug', kind: 'debuff', description: '−2 to attack rolls and saving throws.' },
  stunned: { id: 'stunned', name: 'Stunned', icon: 'sparkles', kind: 'debuff', description: 'Skips its next turn.' },
  weakened: { id: 'weakened', name: 'Weakened', icon: 'wind', kind: 'debuff', description: 'Deals 3 less damage with each attack.' },
  off_balance: { id: 'off_balance', name: 'Off Balance', icon: 'footprints', kind: 'debuff', description: '−3 AC.' },
  marked: { id: 'marked', name: 'Marked', icon: 'target', kind: 'debuff', description: 'Attacks against this creature gain +2 to hit.' },
  shielded: { id: 'shielded', name: 'Shielded', icon: 'shield', kind: 'buff', description: 'Reduces each incoming hit by its value.' },
  regeneration: { id: 'regeneration', name: 'Regenerating', icon: 'heart', kind: 'buff', description: 'Heals its value at the start of each turn.' },
  blessed: { id: 'blessed', name: 'Blessed', icon: 'sun', kind: 'buff', description: '+2 to attack rolls and saving throws.' },
  empowered: { id: 'empowered', name: 'Empowered', icon: 'zap', kind: 'buff', description: '+2 to attack rolls and +2 damage with each hit.' },
  evasive: { id: 'evasive', name: 'Evasive', icon: 'eye', kind: 'buff', description: 'Attacks against this creature have disadvantage.' },
  focused: { id: 'focused', name: 'Focused', icon: 'crosshair', kind: 'buff', description: 'This creature has advantage on attack rolls.' },
};

export const ANCESTRIES: AncestryDef[] = [
  {
    id: 'human',
    name: 'Human',
    epithet: 'The Unbroken',
    icon: 'sun',
    description: 'Short-lived and stubborn, humans build, wander and adapt faster than older peoples expect.',
    bonuses: { might: 1, vitality: 1, presence: 1 },
    checkBonuses: { might: 1, agility: 1, vitality: 1, intellect: 1, wisdom: 1, presence: 1 },
    traits: [
      { name: 'Resourceful', desc: '+1 to all attribute checks outside battle.' },
      { name: 'Even-handed', desc: '+1 Might, Vitality and Presence.' },
    ],
  },
  {
    id: 'elf',
    name: 'Elf',
    epithet: 'The Long Remembering',
    icon: 'leaf',
    description: 'The eldest folk keep ledgers older than kingdoms. They move softly and forget nothing.',
    bonuses: { agility: 2, intellect: 1 },
    checkBonuses: { wisdom: 2 },
    bonusInitiative: 2,
    traits: [
      { name: 'Quick Instinct', desc: '+2 initiative and +2 to Wisdom checks.' },
      { name: 'Grace of Years', desc: '+2 Agility and +1 Intellect.' },
    ],
  },
  {
    id: 'dwarf',
    name: 'Dwarf',
    epithet: 'The Deep-Rooted',
    icon: 'mountain',
    description: 'Stoneborn clans carve their histories into mountains. They are slow to trust and slower to break.',
    bonuses: { vitality: 2, might: 1 },
    checkBonuses: { might: 1, vitality: 1 },
    bonusHp: 3,
    resistances: ['poison'],
    traits: [
      { name: 'Stoneblood', desc: '+3 max HP and resistance to poison damage.' },
      { name: 'Deepdelver', desc: '+1 to Might and Vitality checks, and +2 Vitality.' },
    ],
  },
  {
    id: 'orc',
    name: 'Orc',
    epithet: 'The Ashborn',
    icon: 'axe',
    description: 'Ashborn clans measure worth in scars and kept promises. When they fall, they get back up.',
    bonuses: { might: 2, vitality: 1 },
    checkBonuses: { presence: 2 },
    endurance: true,
    traits: [
      { name: 'Undying', desc: 'Once per battle, an attack that would drop you to 0 HP leaves you at 1 HP instead.' },
      { name: 'Dread Presence', desc: '+2 Might, +1 Vitality and +2 to Presence checks.' },
    ],
  },
  {
    id: 'halfling',
    name: 'Halfling',
    epithet: 'The Hearth-Brave',
    icon: 'heart',
    description: 'Small, lucky and impossible to intimidate. Halflings value a good meal and a fair fight, in that order.',
    bonuses: { agility: 2, presence: 1 },
    checkBonuses: { agility: 2 },
    bonusAc: 1,
    traits: [
      { name: 'Small Target', desc: '+1 AC and +2 to Agility checks.' },
      { name: 'Hearth-Brave', desc: '+2 Agility and +1 Presence.' },
    ],
  },
];

export const CLASSES: ClassDef[] = [
  {
    id: 'warrior',
    name: 'Warrior',
    title: 'Vanguard',
    icon: 'sword',
    color: '#d9863d',
    description: 'A shield-wall of one. You stand in the gap and make it hold.',
    hpBase: 26,
    hpGain: 8,
    resource: { label: 'Grit', short: 'GRT', base: 5, perLevel: 1, desc: 'Raw stamina. Basic attacks restore 1 Grit.' },
    primary: ['might', 'vitality'],
    spellStat: 'vitality',
    startingWeapon: 'w_longsword',
    startingArmor: 'a_mail',
    startingItems: [{ id: 'potion_minor', qty: 2 }, { id: 'tonic', qty: 1 }],
    startingGold: 28,
    armorNote: 'Heavy armor ignores Agility beyond its cap.',
  },
  {
    id: 'rogue',
    name: 'Rogue',
    title: 'Shadowblade',
    icon: 'dagger',
    color: '#9b6bd6',
    description: 'You win before the fight starts, or you make certain it ends quickly.',
    hpBase: 20,
    hpGain: 6,
    resource: { label: 'Cunning', short: 'CUN', base: 5, perLevel: 1, desc: 'Trickery and nerve. Basic attacks restore 1 Cunning.' },
    primary: ['agility'],
    spellStat: 'intellect',
    startingWeapon: 'w_dagger',
    startingArmor: 'a_padded',
    startingItems: [{ id: 'potion_minor', qty: 2 }, { id: 'tonic', qty: 1 }],
    startingGold: 32,
    armorNote: 'Light armor adds your full Agility.',
  },
  {
    id: 'mage',
    name: 'Mage',
    title: 'Arcanist',
    icon: 'staff',
    color: '#5da7e0',
    description: 'You read the hidden grammar of the world and answer it in fire.',
    hpBase: 16,
    hpGain: 4,
    resource: { label: 'Aether', short: 'AET', base: 6, perLevel: 2, desc: 'The stuff of spells. Staff strikes and basic attacks restore 1 Aether.' },
    primary: ['intellect'],
    spellStat: 'intellect',
    startingWeapon: 'w_staff',
    startingArmor: 'a_garb',
    startingItems: [{ id: 'potion_minor', qty: 2 }, { id: 'tonic', qty: 1 }],
    startingGold: 30,
    armorNote: 'Robes add your full Agility, but offer little protection.',
  },
  {
    id: 'ranger',
    name: 'Ranger',
    title: 'Pathfinder',
    icon: 'bow',
    color: '#78a85c',
    description: 'The wild is a book, and you have read every track in it.',
    hpBase: 22,
    hpGain: 6,
    resource: { label: 'Focus', short: 'FOC', base: 5, perLevel: 1, desc: 'Calm and steady aim. Basic attacks restore 1 Focus.' },
    primary: ['agility', 'wisdom'],
    spellStat: 'wisdom',
    startingWeapon: 'w_bow',
    startingArmor: 'a_padded',
    startingItems: [{ id: 'potion_minor', qty: 2 }, { id: 'tonic', qty: 1 }],
    startingGold: 28,
    armorNote: 'Light armor adds your full Agility.',
  },
  {
    id: 'cleric',
    name: 'Cleric',
    title: 'Lightbearer',
    icon: 'sun',
    color: '#e6c368',
    description: 'Your god is distant, but the light in your hands is very close.',
    hpBase: 22,
    hpGain: 6,
    resource: { label: 'Grace', short: 'GRC', base: 6, perLevel: 1, desc: 'Answered prayers. Basic attacks restore 1 Grace.' },
    primary: ['wisdom'],
    spellStat: 'wisdom',
    startingWeapon: 'w_mace',
    startingArmor: 'a_scale',
    startingItems: [{ id: 'potion_minor', qty: 2 }, { id: 'tonic', qty: 1 }],
    startingGold: 26,
    armorNote: 'Scale armor adds Agility up to +2.',
  },
];

export const ORIGINS: OriginDef[] = [
  { id: 'soldier', name: 'Oathsworn Soldier', stat: 'might', goldBonus: 10, items: [{ id: 'potion_minor', qty: 1 }], description: 'You kept your oath when your company did not. +1 Might. Start with an extra healing cordial.' },
  { id: 'urchin', name: 'Street Urchin', stat: 'agility', goldBonus: 16, items: [{ id: 'antidote', qty: 1 }], description: 'The alleys taught you what no tutor could. +1 Agility. Start with extra coin and a clarifying draught.' },
  { id: 'scholar', name: 'Wandering Scholar', stat: 'intellect', goldBonus: 12, items: [{ id: 'tonic', qty: 1 }], description: 'You left the archive with one bag and too many questions. +1 Intellect. Start with a Verve Tonic.' },
  { id: 'pilgrim', name: 'Road Pilgrim', stat: 'wisdom', goldBonus: 6, rations: 2, items: [{ id: 'potion_minor', qty: 1 }], description: 'You have walked farther than most maps show. +1 Wisdom. Start with 2 extra rations and a healing cordial.' },
  { id: 'noble', name: 'Runaway Noble', stat: 'presence', goldBonus: 32, items: [], description: 'Your name opens doors. You would rather it did not. +1 Presence. Start with extra gold.' },
];

export const BOONS: BoonDef[] = [
  { id: 'ironhide', name: 'Ironhide', description: '+8 maximum HP. Gain the same amount immediately.', icon: 'heart', passives: { hpBonus: 8 } },
  { id: 'keen_edge', name: 'Keen Edge', description: '+1 to all attack rolls.', icon: 'sword', passives: { attackBonus: 1 } },
  { id: 'bulwark', name: 'Bulwark', description: '+1 AC.', icon: 'shield', passives: { acBonus: 1 } },
  { id: 'deep_well', name: 'Deep Well', description: '+2 maximum class resource.', icon: 'sparkles', passives: { resourceBonus: 2 } },
  { id: 'arcane_focus', name: 'Arcane Focus', description: '+1 to spell attack rolls and spell save DC.', icon: 'staff', passives: { spellBonus: 1 }, magicOnly: true },
  { id: 'warding', name: 'Warded Soul', description: '+1 to all saving throws.', icon: 'gem', passives: { saveBonus: 1 } },
  { id: 'critical_eye', name: 'Critical Eye', description: 'Your attacks score critical hits on a natural 19 or 20.', icon: 'eye', passives: { critRange: 19 }, minLevel: 5 },
  { id: 'fleetfoot', name: 'Fleetfoot', description: '+3 initiative.', icon: 'wind', passives: { initiativeBonus: 3 } },
  { id: 'executioner', name: 'Heavy Hand', description: '+2 damage with weapon attacks and weapon techniques.', icon: 'axe', passives: { weaponDamageBonus: 2 } },
  { id: 'boon_might', name: 'Strength of Stone', description: 'Might +1. Improves Might attacks, damage and checks.', icon: 'axe', stats: { might: 1 } },
  { id: 'boon_agility', name: 'Quick as Thought', description: 'Agility +1. Improves Agility attacks, AC, initiative and checks.', icon: 'wind', stats: { agility: 1 } },
  { id: 'boon_vitality', name: 'Deep Breaths', description: 'Vitality +1. Raises maximum HP.', icon: 'heart', stats: { vitality: 1 } },
  { id: 'boon_intellect', name: 'Widened Mind', description: 'Intellect +1. Improves spell attacks and save DC.', icon: 'book', stats: { intellect: 1 } },
  { id: 'boon_wisdom', name: 'Quiet Certainty', description: 'Wisdom +1. Improves divine magic and insight.', icon: 'sun', stats: { wisdom: 1 } },
  { id: 'boon_presence', name: 'Weight of Word', description: 'Presence +1. Improves force of will and checks.', icon: 'crown', stats: { presence: 1 } },
];

export const ABILITIES: Record<string, AbilityDef> = {
  // ── Warrior ────────────────────────────────────────────────────────────────
  w_brutal_cleave: {
    id: 'w_brutal_cleave', name: 'Brutal Cleave', icon: 'axe', classId: 'warrior', minLevel: 1, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '2d8', type: 'slashing', addMod: 'attack' }],
    statuses: [{ id: 'bleeding', turns: 2, value: 3, on: 'target' }],
    description: 'A heavy arc with your weapon. 2d8 + attack modifier slashing. On a hit, the foe bleeds for 3 damage at the start of each of its turns for 2 turns.',
  },
  w_shield_slam: {
    id: 'w_shield_slam', name: 'Shield Slam', icon: 'shield', classId: 'warrior', minLevel: 2, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, attackStat: 'might', damage: [{ dice: '1d8', type: 'bludgeoning', addMod: 'attack' }],
    statuses: [{ id: 'stunned', turns: 1, on: 'target' }],
    description: 'Drive your shoulder and shield into a foe. 1d8 + Might bludgeoning. On a hit, the target is Stunned and loses its next turn. Some mighty foes are immune.',
  },
  w_second_wind: {
    id: 'w_second_wind', name: 'Second Wind', icon: 'heart', classId: 'warrior', minLevel: 1, cost: 0, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, heal: { dice: '1d10', addMod: 'attack', flat: 2 }, oncePerBattle: true,
    description: 'Breathe, grit your teeth, stand tall. Restore 1d10 + attack modifier + 2 HP. Once per battle. Bonus action.',
  },
  w_whirlwind: {
    id: 'w_whirlwind', name: 'Whirlwind', icon: 'wind', classId: 'warrior', minLevel: 4, cost: 3, costType: 'action', target: 'allFoes',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '1d10', type: 'slashing', addMod: 'attack' }],
    description: 'Sweep your weapon through every foe. Make a separate attack against each enemy for 1d10 + attack modifier slashing.',
  },
  w_executioner: {
    id: 'w_executioner', name: 'Executioner\'s Strike', icon: 'sword', classId: 'warrior', minLevel: 6, cost: 3, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack', critRange: 19 }, weapon: true, damage: [{ dice: '3d8', type: 'slashing', addMod: 'attack' }],
    description: 'One decisive cut. 3d8 + attack modifier slashing. Scores a critical hit on a natural 19 or 20.',
  },
  w_warlord: {
    id: 'w_warlord', name: 'Warlord\'s Roar', icon: 'crown', classId: 'warrior', minLevel: 8, cost: 2, costType: 'bonus', target: 'self', oncePerBattle: true,
    roll: { type: 'none' }, statuses: [{ id: 'empowered', turns: 3, on: 'self' }],
    description: 'A shout that shakes the dust from the stones. Gain Empowered (+2 to attack rolls and +2 damage) for 3 turns. Once per battle. Bonus action.',
  },
  w_unbroken: {
    id: 'w_unbroken', name: 'Unbroken', icon: 'shield', classId: 'warrior', minLevel: 10, cost: 2, costType: 'bonus', target: 'self', oncePerBattle: true,
    roll: { type: 'none' }, heal: { dice: '3d10', addMod: 'attack', flat: 4 }, cleanse: true, statuses: [{ id: 'shielded', turns: 2, value: 4, on: 'self' }],
    description: 'Refuse the grave. Restore 3d10 + attack modifier + 4 HP, remove all debuffs, and gain Shielded 4 for 2 turns. Once per battle. Bonus action.',
  },

  // ── Rogue ──────────────────────────────────────────────────────────────────
  r_twin_fangs: {
    id: 'r_twin_fangs', name: 'Twin Fangs', icon: 'dagger', classId: 'rogue', minLevel: 1, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, hits: 2, damage: [{ dice: '1d6', type: 'piercing', addMod: 'attack' }],
    description: 'Two lightning-fast strikes. Make two separate attacks, each dealing 1d6 + Agility piercing. Each hit can crit and applies your weapon\'s bonus effects.',
  },
  r_dirty_trick: {
    id: 'r_dirty_trick', name: 'Dirty Trick', icon: 'bug', classId: 'rogue', minLevel: 1, cost: 1, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '1d4', type: 'bludgeoning', addMod: 'attack' }],
    statuses: [{ id: 'poisoned', turns: 2, on: 'target' }],
    description: 'A jab with a fistful of grit and stingweed. 1d4 + Agility bludgeoning. On a hit, the target is Poisoned (−2 to attack rolls and saves) for 2 turns.',
  },
  r_steady_aim: {
    id: 'r_steady_aim', name: 'Steady Aim', icon: 'crosshair', classId: 'rogue', minLevel: 1, cost: 0, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, statuses: [{ id: 'focused', turns: 1, on: 'self' }],
    description: 'Take a breath and pick your moment. Gain Focus: your attacks have advantage until the end of your next turn. Bonus action.',
  },
  r_shadowstep: {
    id: 'r_shadowstep', name: 'Shadowstep', icon: 'moon', classId: 'rogue', minLevel: 2, cost: 2, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, statuses: [{ id: 'evasive', turns: 1, on: 'self' }],
    description: 'Melt into the dark. Attacks against you have disadvantage until the end of your next turn. Bonus action.',
  },
  r_crimson_dance: {
    id: 'r_crimson_dance', name: 'Crimson Dance', icon: 'swords', classId: 'rogue', minLevel: 4, cost: 3, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, hits: 3, damage: [{ dice: '1d6', type: 'piercing', addMod: 'attack' }],
    description: 'A blur of three cuts. Make three separate attacks, each dealing 1d6 + Agility piercing.',
  },
  r_assassinate: {
    id: 'r_assassinate', name: 'Assassinate', icon: 'skull', classId: 'rogue', minLevel: 6, cost: 3, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack', advantage: true, critRange: 18 }, weapon: true, damage: [{ dice: '3d6', type: 'piercing', addMod: 'attack' }],
    description: 'Find the seam in your foe\'s guard. 3d6 + Agility piercing with advantage. Scores a critical hit on 18–20.',
  },
  r_death_mark: {
    id: 'r_death_mark', name: 'Death Mark', icon: 'target', classId: 'rogue', minLevel: 8, cost: 2, costType: 'bonus', target: 'singleFoe',
    roll: { type: 'none' }, statuses: [{ id: 'marked', turns: 3, on: 'target' }, { id: 'focused', turns: 1, on: 'self' }],
    description: 'Name your prey. The target is Marked (+2 to hit it from all attacks) for 3 turns, and you gain Focus (advantage) until the end of your next turn. Bonus action.',
  },
  r_thousand_cuts: {
    id: 'r_thousand_cuts', name: 'Thousand Cuts', icon: 'swords', classId: 'rogue', minLevel: 10, cost: 4, costType: 'action', target: 'singleFoe', oncePerBattle: true,
    roll: { type: 'attack', critRange: 19 }, weapon: true, hits: 4, damage: [{ dice: '1d8', type: 'piercing', addMod: 'attack' }],
    description: 'Four blinding strikes, each 1d8 + Agility piercing and each able to crit on 19–20. Once per battle.',
  },

  // ── Mage ───────────────────────────────────────────────────────────────────
  m_fire_bolt: {
    id: 'm_fire_bolt', name: 'Fire Bolt', icon: 'flame', classId: 'mage', minLevel: 1, cost: 1, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, attackStat: 'spell', damage: [{ dice: '2d6', type: 'fire', addMod: 'spell' }],
    statuses: [{ id: 'burning', turns: 2, value: 3, on: 'target' }],
    description: 'A dart of roaring flame. 2d6 + Intellect fire on a spell attack. On a hit, the target burns for 3 fire damage at the start of each of its turns for 2 turns.',
  },
  m_frost_nova: {
    id: 'm_frost_nova', name: 'Frost Nova', icon: 'snowflake', classId: 'mage', minLevel: 1, cost: 2, costType: 'action', target: 'allFoes',
    roll: { type: 'save', saveStat: 'agility', halfOnSave: true }, damage: [{ dice: '2d6', type: 'frost', addMod: 'spell' }],
    statuses: [{ id: 'off_balance', turns: 2, value: 0, on: 'target' }],
    description: 'A ring of killing cold. Every foe makes an Agility save vs your spell DC, taking 2d6 + Intellect frost (half on a success). Foes that fail are Off Balance (−3 AC) for 2 turns.',
  },
  m_blink: {
    id: 'm_blink', name: 'Blink', icon: 'wind', classId: 'mage', minLevel: 1, cost: 2, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, statuses: [{ id: 'evasive', turns: 1, on: 'self' }],
    description: 'Fold space for a heartbeat. Attacks against you have disadvantage until the end of your next turn. Bonus action.',
  },
  m_arcane_missiles: {
    id: 'm_arcane_missiles', name: 'Arcane Missiles', icon: 'sparkles', classId: 'mage', minLevel: 2, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'none' }, hits: 3, damage: [{ dice: '1d4+2', type: 'arcane', addMod: 'none' }],
    description: 'Three unerring darts of force. Each deals 1d4+2 arcane damage. They never miss and cannot crit.',
  },
  m_fireball: {
    id: 'm_fireball', name: 'Fireball', icon: 'flame', classId: 'mage', minLevel: 4, cost: 3, costType: 'action', target: 'allFoes',
    roll: { type: 'save', saveStat: 'agility', halfOnSave: true }, damage: [{ dice: '4d6', type: 'fire', addMod: 'spell' }],
    statuses: [{ id: 'burning', turns: 1, value: 3, on: 'target' }],
    description: 'A bloom of hungry fire. Every foe makes an Agility save vs your spell DC, taking 4d6 + Intellect fire (half on a success). Foes that fail also burn for 3 damage for 1 turn.',
  },
  m_mage_ward: {
    id: 'm_mage_ward', name: 'Mage Ward', icon: 'shield', classId: 'mage', minLevel: 6, cost: 2, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, statuses: [{ id: 'shielded', turns: 2, value: 5, on: 'self' }],
    description: 'Weave a lattice of force around yourself. Reduce each incoming hit by 5 for 2 turns. Bonus action.',
  },
  m_meteor: {
    id: 'm_meteor', name: 'Meteor', icon: 'flame', classId: 'mage', minLevel: 8, cost: 4, costType: 'action', target: 'allFoes', oncePerBattle: true,
    roll: { type: 'save', saveStat: 'agility', halfOnSave: true }, damage: [{ dice: '6d6', type: 'fire', addMod: 'spell' }],
    statuses: [{ id: 'burning', turns: 2, value: 4, on: 'target' }],
    description: 'Call a falling star. Every foe makes an Agility save vs your spell DC, taking 6d6 + Intellect fire (half on a success). Foes that fail burn for 4 damage for 2 turns. Once per battle.',
  },
  m_absolute_zero: {
    id: 'm_absolute_zero', name: 'Absolute Zero', icon: 'snowflake', classId: 'mage', minLevel: 10, cost: 4, costType: 'action', target: 'allFoes', oncePerBattle: true,
    roll: { type: 'save', saveStat: 'vitality', halfOnSave: true }, damage: [{ dice: '6d6', type: 'frost', addMod: 'spell' }],
    statuses: [{ id: 'stunned', turns: 1, on: 'target' }],
    description: 'Still the air in every lung. Every foe makes a Vitality save vs your spell DC, taking 6d6 + Intellect frost (half on a success). Foes that fail are Stunned for 1 turn. Once per battle.',
  },

  // ── Ranger ─────────────────────────────────────────────────────────────────
  n_piercing_shot: {
    id: 'n_piercing_shot', name: 'Piercing Shot', icon: 'bow', classId: 'ranger', minLevel: 1, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '2d8', type: 'piercing', addMod: 'attack' }],
    statuses: [{ id: 'bleeding', turns: 2, value: 3, on: 'target' }],
    description: 'A shot driven clean through mail and hide. 2d8 + Agility piercing. On a hit, the target bleeds for 3 damage at the start of each of its turns for 2 turns.',
  },
  n_crippling_shot: {
    id: 'n_crippling_shot', name: 'Crippling Shot', icon: 'target', classId: 'ranger', minLevel: 1, cost: 1, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '1d8', type: 'piercing', addMod: 'attack' }],
    statuses: [{ id: 'off_balance', turns: 2, value: 0, on: 'target' }],
    description: 'A shot to the knee or wing. 1d8 + Agility piercing. On a hit, the target is Off Balance (−3 AC) for 2 turns.',
  },
  n_hunters_mark: {
    id: 'n_hunters_mark', name: 'Hunter\'s Mark', icon: 'crosshair', classId: 'ranger', minLevel: 1, cost: 1, costType: 'bonus', target: 'singleFoe',
    roll: { type: 'none' }, statuses: [{ id: 'marked', turns: 3, on: 'target' }],
    description: 'Mark your quarry. The target is Marked (+2 to hit it from all attacks) for 3 turns. Bonus action.',
  },
  n_aimed_shot: {
    id: 'n_aimed_shot', name: 'Aimed Shot', icon: 'eye', classId: 'ranger', minLevel: 2, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack', advantage: true, critRange: 19 }, weapon: true, damage: [{ dice: '2d10', type: 'piercing', addMod: 'attack' }],
    description: 'Breathe out, loose. 2d10 + Agility piercing with advantage. Scores a critical hit on 19–20.',
  },
  n_rain_of_arrows: {
    id: 'n_rain_of_arrows', name: 'Rain of Arrows', icon: 'wind', classId: 'ranger', minLevel: 4, cost: 3, costType: 'action', target: 'allFoes',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '1d8', type: 'piercing', addMod: 'attack' }],
    description: 'Loose at every foe in reach. Make a separate attack against each enemy for 1d8 + Agility piercing.',
  },
  n_camouflage: {
    id: 'n_camouflage', name: 'Camouflage', icon: 'leaf', classId: 'ranger', minLevel: 6, cost: 2, costType: 'bonus', target: 'self', oncePerBattle: true,
    roll: { type: 'none' }, statuses: [{ id: 'evasive', turns: 2, on: 'self' }, { id: 'focused', turns: 2, on: 'self' }],
    description: 'Become part of the landscape. Attacks against you have disadvantage, and your attacks have advantage, for 2 turns. Once per battle. Bonus action.',
  },
  n_heartseeker: {
    id: 'n_heartseeker', name: 'Heartseeker', icon: 'heart', classId: 'ranger', minLevel: 8, cost: 3, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack', advantage: true, critRange: 19 }, weapon: true, damage: [{ dice: '4d8', type: 'piercing', addMod: 'attack' }],
    description: 'One arrow, one heartbeat. 4d8 + Agility piercing with advantage. Scores a critical hit on 19–20.',
  },
  n_storm_volley: {
    id: 'n_storm_volley', name: 'Storm Volley', icon: 'zap', classId: 'ranger', minLevel: 10, cost: 4, costType: 'action', target: 'allFoes', oncePerBattle: true,
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '2d8', type: 'piercing', addMod: 'attack' }],
    description: 'A sky-blackening volley. Make a separate attack against each enemy for 2d8 + Agility piercing. Once per battle.',
  },

  // ── Cleric ─────────────────────────────────────────────────────────────────
  c_smite: {
    id: 'c_smite', name: 'Dawn Smite', icon: 'sun', classId: 'cleric', minLevel: 1, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '2d8', type: 'radiant', addMod: 'attack' }],
    description: 'Channel first light through your weapon. 2d8 + Might radiant on a weapon attack.',
  },
  c_sacred_flame: {
    id: 'c_sacred_flame', name: 'Sacred Flame', icon: 'flame', classId: 'cleric', minLevel: 1, cost: 1, costType: 'action', target: 'singleFoe',
    roll: { type: 'save', saveStat: 'agility', halfOnSave: true }, damage: [{ dice: '2d6', type: 'radiant', addMod: 'spell' }],
    description: 'White fire falls on one foe. It makes an Agility save vs your spell DC, taking 2d6 + Wisdom radiant (half on a success).',
  },
  c_healing_word: {
    id: 'c_healing_word', name: 'Healing Word', icon: 'heart', classId: 'cleric', minLevel: 1, cost: 2, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, heal: { dice: '2d4', addMod: 'spell' },
    description: 'A whispered prayer. Restore 2d4 + Wisdom HP. Bonus action.',
  },
  c_aegis: {
    id: 'c_aegis', name: 'Aegis of Dawn', icon: 'shield', classId: 'cleric', minLevel: 2, cost: 2, costType: 'bonus', target: 'self',
    roll: { type: 'none' }, statuses: [{ id: 'shielded', turns: 2, value: 5, on: 'self' }],
    description: 'Wrap yourself in dawnlight. Reduce each incoming hit by 5 for 2 turns. Bonus action.',
  },
  c_radiant_burst: {
    id: 'c_radiant_burst', name: 'Radiant Burst', icon: 'sun', classId: 'cleric', minLevel: 4, cost: 3, costType: 'action', target: 'allFoes',
    roll: { type: 'save', saveStat: 'vitality', halfOnSave: true }, damage: [{ dice: '2d8', type: 'radiant', addMod: 'spell' }],
    statuses: [{ id: 'stunned', turns: 1, on: 'target' }],
    description: 'A pillar of light breaks over the field. Every foe makes a Vitality save vs your spell DC, taking 2d8 + Wisdom radiant (half on a success). Foes that fail are Stunned for 1 turn; mighty foes may be immune.',
  },
  c_dawnstrike: {
    id: 'c_dawnstrike', name: 'Dawnstrike', icon: 'flame', classId: 'cleric', minLevel: 6, cost: 2, costType: 'action', target: 'singleFoe',
    roll: { type: 'attack' }, weapon: true, damage: [{ dice: '3d8', type: 'radiant', addMod: 'attack' }],
    statuses: [{ id: 'burning', turns: 2, value: 3, on: 'target' }],
    description: 'A blazing blow. 3d8 + Might radiant on a weapon attack. On a hit, the foe burns for 3 damage for 2 turns.',
  },
  c_miracle: {
    id: 'c_miracle', name: 'Miracle', icon: 'sparkles', classId: 'cleric', minLevel: 8, cost: 4, costType: 'action', target: 'self', oncePerBattle: true,
    roll: { type: 'none' }, heal: { dice: '4d8', addMod: 'spell', flat: 8 }, cleanse: true,
    statuses: [{ id: 'blessed', turns: 3, on: 'self' }],
    description: 'An impossible answer. Restore 4d8 + Wisdom + 8 HP, remove all debuffs, and gain Blessed (+2 to attacks and saves) for 3 turns. Once per battle.',
  },
  c_judgment: {
    id: 'c_judgment', name: 'Judgment', icon: 'crown', classId: 'cleric', minLevel: 10, cost: 4, costType: 'action', target: 'singleFoe', oncePerBattle: true,
    roll: { type: 'save', saveStat: 'vitality', halfOnSave: true }, damage: [{ dice: '7d8', type: 'radiant', addMod: 'spell' }],
    statuses: [{ id: 'stunned', turns: 1, on: 'target' }, { id: 'off_balance', turns: 2, on: 'target' }],
    description: 'The sky opens above one sinner. Vitality save vs your spell DC: 7d8 + Wisdom radiant (half on a success). On a failure, also Stunned for 1 turn and Off Balance for 2 turns. Once per battle.',
  },
};

export const FIELDS: Record<string, FieldRule> = {
  open: { id: 'open', name: 'Open Ground', text: 'No cover, no tricks. A clean field of battle.' },
  forest: { id: 'forest', name: 'Rootbound', text: 'Trunks and roots break every line. Both sides gain +1 AC.', partyAc: 1, enemyAc: 1 },
  hills: { id: 'hills', name: 'High Ground', text: 'You hold the rise. Your attacks gain +1 to hit.', partyAttack: 1 },
  mountain: { id: 'mountain', name: 'Howling Wind', text: 'The gale steals every arrow and blade. Both sides suffer −1 to attack rolls.', partyAttack: -1, enemyAttack: -1 },
  marsh: { id: 'marsh', name: 'Choking Miasma', text: 'Foul air sours every remedy. All healing is reduced by 2.', healBonus: -2 },
  desert: { id: 'desert', name: 'Blinding Sun', text: 'Glare pours off the sand. Enemy attacks gain +1 to hit.', enemyAttack: 1 },
  cold: { id: 'cold', name: 'Killing Cold', text: 'Frozen ground and numbed fingers. Your attacks suffer −1 to hit, but the cold stiffens your guard (+1 AC).', partyAttack: -1, partyAc: 1 },
};

export function fieldForBiome(biome: string): FieldRule {
  switch (biome) {
    case 'forest': return FIELDS.forest;
    case 'hills': return FIELDS.hills;
    case 'mountain': return FIELDS.mountain;
    case 'marsh': return FIELDS.marsh;
    case 'desert': return FIELDS.desert;
    case 'tundra':
    case 'pine': return FIELDS.cold;
    default: return FIELDS.open;
  }
}

export const WEATHERS: Record<WeatherId, WeatherDef> = {
  clear: { id: 'clear', name: 'Clear Skies', icon: 'sun', description: 'A rare gift. The road is kind today.', encounterBonus: 0 },
  overcast: { id: 'overcast', name: 'Grey Skies', icon: 'cloud', description: 'Flat light and a low, muttering wind.', encounterBonus: 0 },
  rain: { id: 'rain', name: 'Rain', icon: 'rain', description: 'Wet cloaks, full ditches, short tempers.', encounterBonus: 0.03 },
  fog: { id: 'fog', name: 'Fog', icon: 'fog', description: 'The horizon has gone missing. So have some travelers.', encounterBonus: 0.05 },
  storm: { id: 'storm', name: 'Thunderstorm', icon: 'storm', description: 'The sky cracks like a whip. Hard weather for hard roads.', encounterBonus: 0.08 },
  snow: { id: 'snow', name: 'Snowfall', icon: 'snow', description: 'Soft, silent, and cold enough to bite.', encounterBonus: 0.06 },
};

export const WEATHER_ORDER: WeatherId[] = ['clear', 'overcast', 'rain', 'fog', 'storm', 'snow'];

export const statMod = (score: number): number => Math.floor((score - 10) / 2);
export const modStr = (mod: number): string => (mod >= 0 ? `+${mod}` : `${mod}`);

export const CLASS_MAP: Record<string, ClassDef> = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
export const ANCESTRY_MAP: Record<string, AncestryDef> = Object.fromEntries(ANCESTRIES.map((a) => [a.id, a]));
export const ORIGIN_MAP: Record<string, OriginDef> = Object.fromEntries(ORIGINS.map((o) => [o.id, o]));

export const CLASS_ABILITIES: Record<string, AbilityDef[]> = Object.fromEntries(
  CLASSES.map((c) => [c.id, Object.values(ABILITIES).filter((a) => a.classId === c.id).sort((a, b) => (a.minLevel ?? 1) - (b.minLevel ?? 1))]),
);

export const DEFAULT_STATS: Record<StatKey, number> = {
  might: 10,
  agility: 10,
  vitality: 10,
  intellect: 10,
  wisdom: 10,
  presence: 10,
};
