import type { BiomeId, EnemyDef } from './types';
import { ENEMY_ABILITIES } from './enemyAbilities';

export const ENEMIES: Record<string, EnemyDef> = {
  // ── Tier 1 ────────────────────────────────────────────────────────────────
  goblin_cutthroat: { id: 'goblin_cutthroat', name: 'Goblin Cutthroat', icon: 'dagger', tier: 1, level: 1, hp: 14, ac: 12, attackMod: 4, dc: 11, saveMod: 1, initMod: 2, xp: 28, gold: [3, 8], abilities: ['gob_stab', 'gob_slash'], loot: ['mat_fang'], lore: 'Small, fast, and always hungry. Goblins rarely fight alone.' },
  bandit_scout: { id: 'bandit_scout', name: 'Bandit Scout', icon: 'sword', tier: 1, level: 2, hp: 18, ac: 13, attackMod: 4, dc: 11, saveMod: 1, initMod: 2, xp: 32, gold: [6, 12], abilities: ['bandit_slash', 'bandit_throw'], loot: ['mat_coin'], lore: 'A road thief with a cutlass and a short memory for faces.' },
  grey_wolf: { id: 'grey_wolf', name: 'Grey Wolf', icon: 'paw', tier: 1, level: 1, hp: 15, ac: 12, attackMod: 4, dc: 11, saveMod: 1, initMod: 3, xp: 26, gold: [0, 2], abilities: ['wolf_bite', 'wolf_hamstring'], loot: ['mat_fang'], lore: 'They hunt the edges of roads and camps, where the light thins.' },
  mire_rat: { id: 'mire_rat', name: 'Mire Rat', icon: 'bug', tier: 1, level: 1, hp: 11, ac: 11, attackMod: 3, dc: 10, saveMod: 0, initMod: 2, xp: 17, gold: [0, 2], abilities: ['rat_bite', 'rat_fever'], loot: ['mat_fang'], lore: 'The size of a dog and twice as spiteful.' },
  skeleton_warrior: { id: 'skeleton_warrior', name: 'Skeleton Warrior', icon: 'skull', tier: 1, level: 2, hp: 17, ac: 13, attackMod: 4, dc: 11, saveMod: 2, initMod: 1, xp: 30, gold: [1, 6], abilities: ['skel_axe', 'skel_guard'], resistances: ['poison'], vulnerabilities: ['bludgeoning'], statusImmune: ['poisoned'], loot: ['mat_coin'], lore: 'Bones held together by an oath no one remembers making.' },
  bog_lurker: { id: 'bog_lurker', name: 'Bog Lurker', icon: 'droplets', tier: 1, level: 2, hp: 21, ac: 12, attackMod: 4, dc: 12, saveMod: 1, initMod: 0, xp: 34, gold: [0, 5], abilities: ['lurk_grasp', 'lurk_spit'], loot: ['mat_moss'], lore: 'It waits under the duckweed until something warm steps close.' },
  dune_stalker: { id: 'dune_stalker', name: 'Dune Stalker', icon: 'bug', tier: 1, level: 2, hp: 15, ac: 14, attackMod: 4, dc: 11, saveMod: 1, initMod: 2, xp: 31, gold: [0, 4], abilities: ['dune_sting', 'dune_pincer'], loot: ['mat_fang'], lore: 'A pale scorpion the colour of the sand it hides in.' },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  goblin_shaman: { id: 'goblin_shaman', name: 'Goblin Shaman', icon: 'staff', tier: 2, level: 3, hp: 22, ac: 12, attackMod: 4, dc: 12, saveMod: 1, initMod: 1, xp: 56, gold: [5, 10], abilities: ['shaman_hex', 'shaman_wither', 'shaman_mend'], loot: ['mat_moss'], lore: 'Its charms are mostly lies. The ones that work are worse.' },
  orc_reaver: { id: 'orc_reaver', name: 'Orc Reaver', icon: 'axe', tier: 2, level: 3, hp: 34, ac: 13, attackMod: 5, dc: 13, saveMod: 2, initMod: 1, xp: 68, gold: [6, 12], abilities: ['reaver_axe', 'reaver_cleave', 'reaver_rage'], loot: ['mat_fang'], lore: 'Ashborn exiles sell their axes to whoever promises the better fight.' },
  dire_wolf: { id: 'dire_wolf', name: 'Dire Wolf', icon: 'paw', tier: 2, level: 3, hp: 28, ac: 13, attackMod: 5, dc: 12, saveMod: 2, initMod: 3, xp: 62, gold: [0, 4], abilities: ['dire_bite', 'dire_howl', 'dire_worry'], loot: ['mat_fang'], lore: 'A wolf the size of a pony, with none of a pony\'s manners.' },
  barrow_knight: { id: 'barrow_knight', name: 'Barrow Knight', icon: 'ghost', tier: 2, level: 4, hp: 38, ac: 15, attackMod: 5, dc: 13, saveMod: 2, initMod: 0, xp: 80, gold: [4, 10], abilities: ['barrow_blade', 'barrow_dread', 'barrow_ward'], resistances: ['necrotic', 'poison'], vulnerabilities: ['radiant'], loot: ['mat_coin'], lore: 'It still guards a tomb that has long since caved in.' },
  frost_wolf: { id: 'frost_wolf', name: 'Frost Wolf', icon: 'snowflake', tier: 2, level: 3, hp: 30, ac: 13, attackMod: 5, dc: 12, saveMod: 2, initMod: 2, xp: 64, gold: [0, 5], abilities: ['frost_bite', 'frost_breath'], resistances: ['frost'], vulnerabilities: ['fire'], loot: ['mat_fang'], lore: 'Its breath frosts steel. Fire is the only argument it respects.' },
  cult_acolyte: { id: 'cult_acolyte', name: 'Ember Cultist', icon: 'flame', tier: 2, level: 4, hp: 25, ac: 13, attackMod: 5, dc: 13, saveMod: 1, initMod: 1, xp: 60, gold: [8, 14], abilities: ['cult_bolt', 'cult_wave', 'cult_mend'], resistances: ['fire'], loot: ['mat_core'], lore: 'They believe the Sundering was a door, not a wound.' },
  stone_sentinel: { id: 'stone_sentinel', name: 'Stone Sentinel', icon: 'shield', tier: 2, level: 4, hp: 44, ac: 17, attackMod: 5, dc: 12, saveMod: 3, initMod: -1, xp: 84, gold: [2, 8], abilities: ['sentry_slam', 'sentry_quake', 'sentry_harden'], resistances: ['poison', 'psychic'], vulnerabilities: ['lightning'], statusImmune: ['poisoned'], loot: ['mat_stariron'], lore: 'An old guardian that has forgotten who it was built to keep out.' },
  // ── Tier 3 ────────────────────────────────────────────────────────────────
  fen_troll: { id: 'fen_troll', name: 'Fen Troll', icon: 'paw', tier: 3, level: 5, hp: 76, ac: 14, attackMod: 6, dc: 13, saveMod: 2, initMod: 1, xp: 155, gold: [10, 20], abilities: ['troll_claw', 'troll_rend', 'troll_roar'], regen: 5, vulnerabilities: ['fire'], loot: ['mat_moss', 'mat_fang'], lore: 'Cut it and it closes. Burn it and it remembers you.' },
  oathbreaker_knight: { id: 'oathbreaker_knight', name: 'Oathbreaker Knight', icon: 'shield', tier: 3, level: 6, hp: 68, ac: 17, attackMod: 7, dc: 14, saveMod: 3, initMod: 0, xp: 180, gold: [10, 22], abilities: ['oath_blade', 'oath_crush', 'oath_guard'], resistances: ['necrotic'], vulnerabilities: ['radiant'], loot: ['mat_coin', 'mat_stariron'], lore: 'It broke one promise and has been trying to kill the memory ever since.' },
  cliff_wyvern: { id: 'cliff_wyvern', name: 'Cliff Wyvern', icon: 'bird', tier: 3, level: 6, hp: 62, ac: 15, attackMod: 7, dc: 14, saveMod: 3, initMod: 4, xp: 175, gold: [8, 16], abilities: ['wyvern_bite', 'wyvern_tail', 'wyvern_screech'], loot: ['mat_fang'], lore: 'It nests high and drops like a thrown spear.' },
  frost_revenant: { id: 'frost_revenant', name: 'Frost Revenant', icon: 'snowflake', tier: 3, level: 6, hp: 70, ac: 15, attackMod: 7, dc: 14, saveMod: 3, initMod: 1, xp: 170, gold: [8, 18], abilities: ['revenant_grasp', 'revenant_ice', 'revenant_wail'], resistances: ['frost', 'necrotic'], vulnerabilities: ['fire', 'radiant'], loot: ['mat_coin'], lore: 'A climber who died in the white and refused to lie still.' },
  flame_priest: { id: 'flame_priest', name: 'Flame Priest', icon: 'flame', tier: 3, level: 6, hp: 55, ac: 14, attackMod: 6, dc: 15, saveMod: 2, initMod: 2, xp: 170, gold: [12, 24], abilities: ['priest_scorch', 'priest_inferno', 'priest_ward'], resistances: ['fire'], vulnerabilities: ['frost'], loot: ['mat_core'], lore: 'He preaches to the fire, and the fire takes notes.' },
  bog_hag: { id: 'bog_hag', name: 'Bog Hag', icon: 'moon', tier: 3, level: 5, hp: 58, ac: 14, attackMod: 6, dc: 14, saveMod: 2, initMod: 1, xp: 150, gold: [10, 20], abilities: ['hag_claw', 'hag_hex', 'hag_mend'], resistances: ['poison'], loot: ['mat_moss'], lore: 'She trades in favors, mostly the kind you did not agree to.' },

  // ── Tier 4 ────────────────────────────────────────────────────────────────
  bone_colossus: { id: 'bone_colossus', name: 'Bone Colossus', icon: 'skull', tier: 4, level: 7, hp: 105, ac: 16, attackMod: 8, dc: 15, saveMod: 3, initMod: -1, xp: 270, gold: [10, 25], abilities: ['colossus_fist', 'colossus_stomp', 'colossus_bones'], resistances: ['poison', 'necrotic', 'psychic'], vulnerabilities: ['bludgeoning', 'radiant'], statusImmune: ['stunned', 'poisoned'], loot: ['mat_coin', 'mat_stariron'], lore: 'Hundreds of soldiers, one grudge.' },
  dusk_wraith: { id: 'dusk_wraith', name: 'Dusk Wraith', icon: 'ghost', tier: 4, level: 7, hp: 72, ac: 16, attackMod: 8, dc: 15, saveMod: 3, initMod: 4, xp: 250, gold: [12, 24], abilities: ['wraith_touch', 'wraith_howl', 'wraith_veil'], resistances: ['necrotic', 'poison'], vulnerabilities: ['radiant'], loot: ['mat_coin'], lore: 'A cold absence that has learned to want things.' },
  cinder_ogre: { id: 'cinder_ogre', name: 'Cinder Ogre', icon: 'flame', tier: 4, level: 7, hp: 112, ac: 14, attackMod: 8, dc: 15, saveMod: 2, initMod: -1, xp: 270, gold: [14, 28], abilities: ['ogre_club', 'ogre_flame', 'ogre_frenzy'], resistances: ['fire'], vulnerabilities: ['frost'], loot: ['mat_core'], lore: 'It ate something it should not have and has been on fire ever since.' },
  storm_caller: { id: 'storm_caller', name: 'Storm Caller', icon: 'zap', tier: 4, level: 8, hp: 78, ac: 15, attackMod: 8, dc: 16, saveMod: 4, initMod: 3, xp: 285, gold: [18, 32], abilities: ['caller_bolt', 'caller_storm', 'caller_shelter'], resistances: ['lightning'], loot: ['mat_stariron', 'mat_core'], lore: 'The weather follows it like a dog that has learned to be afraid.' },

  // ── Tier 5 ────────────────────────────────────────────────────────────────
  young_shadow_drake: { id: 'young_shadow_drake', name: 'Young Shadow Drake', icon: 'crown', tier: 5, level: 9, hp: 150, ac: 18, attackMod: 9, dc: 17, saveMod: 5, initMod: 3, xp: 480, gold: [30, 60], abilities: ['drake_rend', 'drake_breath', 'drake_wing', 'drake_fury'], resistances: ['necrotic', 'poison'], vulnerabilities: ['radiant'], statusImmune: ['stunned'], loot: ['mat_scale', 'mat_scale'], boss: true, lore: 'A drake still young enough to be careless, and old enough to be terrible.' },
  ashen_hierophant: { id: 'ashen_hierophant', name: 'Ashen Hierophant', icon: 'flame', tier: 5, level: 10, hp: 140, ac: 17, attackMod: 10, dc: 18, saveMod: 5, initMod: 2, xp: 520, gold: [40, 70], abilities: ['hiero_pyre', 'hiero_judgment', 'hiero_mend', 'hiero_cataclysm'], resistances: ['fire', 'necrotic'], vulnerabilities: ['frost'], statusImmune: ['stunned'], loot: ['mat_core', 'mat_stariron'], boss: true, lore: 'The first priest to mistake a wound for a god.' },
  hollow_king: { id: 'hollow_king', name: 'The Hollow King', icon: 'crown', tier: 5, level: 10, hp: 180, ac: 18, attackMod: 10, dc: 18, saveMod: 5, initMod: 1, xp: 600, gold: [50, 90], abilities: ['king_blade', 'king_decree', 'king_guard', 'king_ruin'], resistances: ['necrotic', 'poison', 'psychic'], vulnerabilities: ['radiant'], statusImmune: ['stunned'], loot: ['mat_scale', 'mat_stariron'], boss: true, lore: 'He sundered the crown to keep it. The crown has been keeping him ever since.' },
};

export function enemyAbility(id: string) {
  const a = ENEMY_ABILITIES[id];
  if (!a) throw new Error(`Unknown enemy ability: ${id}`);
  return a;
}

export const BIOME_ENEMIES: Record<BiomeId, string[]> = {
  water: ['bandit_scout', 'mire_rat'],
  plains: ['bandit_scout', 'goblin_cutthroat', 'grey_wolf', 'orc_reaver', 'dire_wolf', 'oathbreaker_knight', 'cliff_wyvern', 'storm_caller', 'hollow_king'],
  meadow: ['bandit_scout', 'goblin_cutthroat', 'grey_wolf', 'orc_reaver', 'dire_wolf', 'oathbreaker_knight', 'cliff_wyvern', 'storm_caller'],
  forest: ['goblin_cutthroat', 'grey_wolf', 'goblin_shaman', 'dire_wolf', 'dusk_wraith', 'fen_troll', 'bog_hag', 'cinder_ogre', 'young_shadow_drake'],
  pine: ['grey_wolf', 'goblin_cutthroat', 'frost_wolf', 'dire_wolf', 'cliff_wyvern', 'frost_revenant', 'dusk_wraith', 'young_shadow_drake', 'hollow_king'],
  hills: ['goblin_cutthroat', 'bandit_scout', 'orc_reaver', 'dire_wolf', 'cliff_wyvern', 'stone_sentinel', 'oathbreaker_knight', 'storm_caller', 'hollow_king'],
  mountain: ['grey_wolf', 'dire_wolf', 'frost_wolf', 'stone_sentinel', 'cliff_wyvern', 'frost_revenant', 'oathbreaker_knight', 'storm_caller', 'young_shadow_drake', 'ashen_hierophant'],
  marsh: ['mire_rat', 'bog_lurker', 'goblin_shaman', 'cult_acolyte', 'bog_hag', 'fen_troll', 'dusk_wraith', 'drake_placeholder'].filter((id) => id !== 'drake_placeholder'),
  desert: ['dune_stalker', 'bandit_scout', 'cult_acolyte', 'stone_sentinel', 'flame_priest', 'cinder_ogre', 'bone_colossus', 'ashen_hierophant'],
  tundra: ['grey_wolf', 'frost_wolf', 'dire_wolf', 'frost_revenant', 'dusk_wraith', 'storm_caller', 'young_shadow_drake', 'hollow_king'],
};

export interface EncounterSpawn {
  id: string;
  elite?: boolean;
  label?: string;
}

function pickOne<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/** Choose the enemy (or group) for a biome and danger tier (1-5). */
export function buildEncounter(
  tier: number,
  biome: BiomeId,
  rng: () => number,
  mode: 'standard' | 'lair' | 'boss' = 'standard',
): EncounterSpawn[] {
  const poolIds = BIOME_ENEMIES[biome] ?? BIOME_ENEMIES.plains;
  const pool = poolIds.map((id) => ENEMIES[id]).filter(Boolean).filter((d) => d.tier <= tier && !d.boss);
  const bosses = poolIds.map((id) => ENEMIES[id]).filter(Boolean).filter((d) => d.boss && d.tier <= tier);
  const topTier = Math.max(...pool.map((d) => d.tier), 1);
  const strong = pool.filter((d) => d.tier === topTier);
  const weak = pool.filter((d) => d.tier <= Math.max(1, topTier - 1));
  const out: EncounterSpawn[] = [];

  if (mode === 'boss' || (mode === 'lair' && tier >= 5)) {
    const id = bosses.length ? pickOne(bosses, rng).id : pickOne(strong, rng).id;
    out.push({ id });
    if (tier >= 4 && weak.length && rng() < 0.65) out.push({ id: pickOne(weak, rng).id });
    return out;
  }

  if (mode === 'lair') {
    const primary = pickOne(strong, rng);
    out.push({ id: primary.id, elite: tier >= 2 ? rng() < 0.85 : rng() < 0.45 });
    if (tier >= 2 && weak.length && rng() < (tier >= 3 ? 0.65 : 0.35)) out.push({ id: pickOne(weak, rng).id });
    if (tier >= 4 && rng() < 0.3) out.push({ id: pickOne(weak, rng).id });
    return out.slice(0, 3);
  }

  // Standard encounter
  if (tier >= 5 && bosses.length && rng() < 0.22) {
    out.push({ id: pickOne(bosses, rng).id });
    if (rng() < 0.5) out.push({ id: pickOne(weak, rng).id });
    return out;
  }
  const count = tier <= 1 ? (rng() < 0.45 ? 2 : 1) : tier <= 2 ? (rng() < 0.5 ? 2 : 1) : tier <= 4 ? (rng() < 0.25 ? 3 : 2) : 1 + (rng() < 0.4 ? 1 : 0);
  const first = pickOne(strong, rng);
  out.push({ id: first.id, elite: tier >= 4 && rng() < 0.18 });
  for (let i = 1; i < count; i++) {
    const src = weak.length && rng() < (tier >= 3 ? 0.75 : 0.5) ? weak : strong;
    out.push({ id: pickOne(src, rng).id });
  }
  return out.slice(0, 3);
}

/** Non-boss enemies that suit a hunt quest at this danger tier. */
export function huntCandidates(tier: number, biome: BiomeId): EnemyDef[] {
  const pool = (BIOME_ENEMIES[biome] ?? BIOME_ENEMIES.plains)
    .map((id) => ENEMIES[id])
    .filter((d) => d && !d.boss && d.tier <= tier && d.tier >= Math.max(1, tier - 1));
  return pool.length ? pool : [ENEMIES.goblin_cutthroat];
}
