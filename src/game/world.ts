import type { BiomeId, Region, Site, SiteType, Tile, TownInfo, WeatherId, WeatherDef, World } from './types';
import { WEATHERS, WEATHER_ORDER } from './data';
import { MARKET_STOCK_BY_TIER, START_MARKET_STOCK } from './items';

export const GRID_W = 12;
export const GRID_H = 8;
export const TOTAL_TILES = GRID_W * GRID_H;

// ─── Deterministic random helpers ────────────────────────────────────────────
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Largest world seed number. Seeds are whole numbers from 0 to this value. */
export const MAX_WORLD_SEED = 0x7fffffff;

export function randomWorldSeed(rng: () => number = Math.random): number {
  return Math.floor(rng() * MAX_WORLD_SEED);
}

export function isValidWorldSeed(seed: unknown): seed is number {
  return typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed <= MAX_WORLD_SEED;
}

export type SeedParseResult = { ok: true; seed: number | null } | { ok: false; error: string };

/** Read pasted seed text. Empty text gives null, which means a random world. */
export function parseSeedInput(text: string): SeedParseResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, seed: null };
  if (trimmed.length > 40) return { ok: false, error: 'That seed is too long. Use up to 40 letters or numbers.' };
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    if (!Number.isSafeInteger(n) || n > MAX_WORLD_SEED) {
      return { ok: false, error: `A number seed must be a whole number from 0 to ${MAX_WORLD_SEED}.` };
    }
    return { ok: true, seed: n };
  }
  return { ok: true, seed: hashString(trimmed) & MAX_WORLD_SEED };
}

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

function fbm(x: number, y: number, seed: number): number {
  return valueNoise(x, y, seed) * 0.58 + valueNoise(x * 2.07 + 5.2, y * 2.07 + 1.3, seed + 101) * 0.28 + valueNoise(x * 4.11 + 9.7, y * 4.11 + 6.4, seed + 223) * 0.14;
}

export function shuffleArr<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Biome metadata ──────────────────────────────────────────────────────────
export const BIOME_INFO: Record<BiomeId, { name: string; icon: string; description: string }> = {
  plains: { name: 'Plains', icon: 'leaf', description: 'Wide grass and long sightlines. Good country for walking, poor country for hiding.' },
  meadow: { name: 'Meadow', icon: 'leaf', description: 'Wildflowers, bees and old boundary stones. Something kind lives here, or did.' },
  forest: { name: 'Forest', icon: 'tree', description: 'Deep eaves and a green hush. The paths move when no one is counting.' },
  pine: { name: 'Pinewood', icon: 'tree', description: 'Cold, resin-sweet air under black-green boughs. Sound carries strangely.' },
  hills: { name: 'Hills', icon: 'hill', description: 'Rolling ridges and hidden combes. Every crest shows you another crest.' },
  mountain: { name: 'Mountains', icon: 'mountain', description: 'Stone teeth against the sky. Only the desperate or the mighty go high.' },
  marsh: { name: 'Marsh', icon: 'reeds', description: 'Reeds, black water, and lantern-lights that are not lanterns.' },
  desert: { name: 'Desert', icon: 'dune', description: 'A dry sea of ochre and glass. The sun takes a tithe from every traveler.' },
  tundra: { name: 'Tundra', icon: 'snow', description: 'A white silence broken only by wind and the crack of ice underfoot.' },
  water: { name: 'Open Water', icon: 'water', description: 'Cold water and no road. You cannot walk here.' },
};

export const DANGER_LABELS = ['', 'Quiet', 'Uneasy', 'Perilous', 'Deadly', 'Forsaken'];

export function siteLevelForDanger(danger: number): number {
  return [0, 1, 3, 5, 7, 9][Math.max(1, Math.min(5, danger))] ?? 1;
}

// ─── World generation ────────────────────────────────────────────────────────
export function generateWorld(seed: number): World {
  const rng = mulberry32(seed);
  const landSeed = seed & 0xffff;
  const elevs: number[] = [];
  const moist: number[] = [];
  const temps: number[] = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const nx = x / (GRID_W - 1);
      const ny = y / (GRID_H - 1);
      const ex = nx * 2 - 1;
      const ey = ny * 2 - 1;
      const d = Math.sqrt(ex * ex * 0.86 + ey * ey * 0.72);
      const base = 0.54 * fbm(x * 0.27 + 1.7, y * 0.27 + 4.2, landSeed) + 0.3 * fbm(x * 0.52 + 13.1, y * 0.52 + 4.7, landSeed + 37) + 0.16 * fbm(x * 0.93 + 7.7, y * 0.93 + 1.9, landSeed + 71);
      elevs.push(base * 1.12 - d * d * 0.34);
      moist.push(0.55 * fbm(x * 0.34 + 31.4, y * 0.34 + 17.2, landSeed + 19) + 0.3 * fbm(x * 0.71 + 2.2, y * 0.71 + 8.9, landSeed + 53) + 0.15 * (1 - ny));
      temps.push(1 - ny + (fbm(x * 0.5 + 44, y * 0.5 + 12, landSeed + 91) - 0.5) * 0.3);
    }
  }
  const sorted = [...elevs].sort((a, b) => b - a);
  const threshold = Math.min(0.365, sorted[Math.max(0, TOTAL_TILES - 63)]);
  const elevAt = (i: number) => elevs[i];

  // First pass: biomes
  const rawBiomes: BiomeId[] = [];
  for (let i = 0; i < TOTAL_TILES; i++) {
    const e = elevAt(i);
    const y = Math.floor(i / GRID_W);
    if (e < threshold) {
      rawBiomes.push('water');
      continue;
    }
    const m = moist[i];
    const ny = y / (GRID_H - 1);
    const t = temps[i];
    let b: BiomeId;
    if (e > 0.76) b = 'mountain';
    else if (e > 0.61) b = ny < 0.2 && m > 0.5 ? 'pine' : 'hills';
    else if (t < 0.22 && m < 0.58) b = 'tundra';
    else if (m > 0.6 && e < 0.5) b = 'marsh';
    else if (m < 0.37 && ny > 0.48) b = 'desert';
    else if (m < 0.43 && ny > 0.64) b = 'desert';
    else if (m > 0.57) b = ny < 0.34 ? 'pine' : 'forest';
    else if (ny < 0.2) b = 'tundra';
    else if (ny < 0.32 && m > 0.44) b = 'pine';
    else b = m > 0.49 ? 'meadow' : 'plains';
    rawBiomes.push(b);
  }

  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H ? -1 : y * GRID_W + x);
  const neighbors4 = (i: number): number[] => {
    const x = i % GRID_W;
    const y = Math.floor(i / GRID_W);
    return [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].filter((n) => n >= 0);
  };

  // Keep the largest connected land mass
  const seen = new Set<number>();
  const components: number[][] = [];
  for (let i = 0; i < TOTAL_TILES; i++) {
    if (rawBiomes[i] === 'water' || seen.has(i)) continue;
    const comp: number[] = [];
    const stack = [i];
    seen.add(i);
    while (stack.length) {
      const c = stack.pop()!;
      comp.push(c);
      for (const n of neighbors4(c)) {
        if (!seen.has(n) && rawBiomes[n] !== 'water') {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    components.push(comp);
  }
  components.sort((a, b) => b.length - a.length);
  const main = new Set(components[0] ?? []);
  for (let i = 0; i < TOTAL_TILES; i++) {
    if (rawBiomes[i] !== 'water' && !main.has(i)) rawBiomes[i] = 'water';
  }

  // Start tile: nearest land to the west-south-west of center
  let startTile = 0;
  let bestScore = Infinity;
  for (let i = 0; i < TOTAL_TILES; i++) {
    if (rawBiomes[i] === 'water') continue;
    const x = i % GRID_W;
    const y = Math.floor(i / GRID_W);
    const score = Math.abs(x - 3) * 1.1 + Math.abs(y - 4.5) + (rawBiomes[i] === 'mountain' ? 2 : rawBiomes[i] === 'hills' ? 0.4 : 0) + rng() * 0.2;
    if (score < bestScore) {
      bestScore = score;
      startTile = i;
    }
  }

  // BFS distances from start
  const dist = new Array<number>(TOTAL_TILES).fill(-1);
  dist[startTile] = 0;
  const queue = [startTile];
  while (queue.length) {
    const c = queue.shift()!;
    for (const n of neighbors4(c)) {
      if (dist[n] === -1 && rawBiomes[n] !== 'water') {
        dist[n] = dist[c] + 1;
        queue.push(n);
      }
    }
  }

  const regions = buildRegions(rng);
  const usedTileNames = new Set<string>();
  const tiles: Tile[] = [];
  for (let i = 0; i < TOTAL_TILES; i++) {
    const x = i % GRID_W;
    const y = Math.floor(i / GRID_W);
    const biome = rawBiomes[i];
    const region = Math.min(2, Math.floor(x / 4)) + Math.min(1, Math.floor(y / 4)) * 3;
    const danger = biome === 'water' || i === startTile ? 1 : Math.max(1, Math.min(5, 1 + Math.floor(Math.max(0, dist[i]) / 3.2)));
    tiles.push({ id: i, x, y, biome, name: pickTileName(biome, usedTileNames, rng, i), danger, region, site: null });
  }

  // Towns: farthest-point sampling among land tiles
  const landTiles = tiles.filter((t) => t.biome !== 'water');
  const townTiles: Tile[] = [tiles[startTile]];
  const townRng = mulberry32(seed ^ 0x51f15e);
  const candidates = landTiles.filter((t) => t.id !== startTile && t.biome !== 'mountain');
  while (townTiles.length < 6 && candidates.length) {
    let best: Tile | null = null;
    let bestVal = -Infinity;
    for (const c of candidates) {
      if (townTiles.some((t) => t.id === c.id)) continue;
      let minD = Infinity;
      for (const t of townTiles) {
        const d = Math.abs(t.x - c.x) + Math.abs(t.y - c.y) + (dist[c.id] >= 0 && dist[t.id] >= 0 ? Math.abs(dist[c.id] - dist[t.id]) * 0.25 : 0);
        minD = Math.min(minD, d);
      }
      const val = minD + townRng() * 1.2 - (c.danger >= 4 ? 0.6 : 0);
      if (val > bestVal) {
        bestVal = val;
        best = c;
      }
    }
    if (!best || bestVal < 1.2) break;
    townTiles.push(best);
  }

  const townNames = shuffleArr(['Duskmere', 'Amberhold', 'Stonebridge', 'Oakhaven', 'Greywater', 'Mirewatch', 'Thornwick', 'Frostford', 'Larkspur', 'Redcliff', 'Sunhollow', 'Coldharbour'], townRng);
  const taverns = shuffleArr(['The Gilded Stag', 'The Bent Spoon', 'The Sleepy Griffin', 'The Salt & Candle', 'The Hanged Lantern', 'The Brass Feather', 'The Broken Wheel', 'The Merry Gallows'], townRng);
  const stewards = shuffleArr(['Marda Thorne', 'Corvin Ashby', 'Ysolde of the Green', 'Tobias Fenwick', 'Old Brack', 'Sabine Voss', 'Doran Pike', 'Willa Marrow'], townRng);
  const subtitles = shuffleArr(['Crossroads of the Realm', 'A Lantern in the Dark', 'Where Every Road Arrives', 'The Last Warm Hearth', 'A City of Bells and Secrets', 'The Watch on the Wild', 'Salt, Smoke and Stories', 'A Fortress with a Market Heart'], townRng);
  const tavernDescs = shuffleArr(['Warm beds, thick stew, and a fire that never quite goes out.', 'The ale is honest and the rumors are not.', 'A low ceiling, loud company, and the best pies for forty leagues.', 'You can hear the river from the back rooms. It is the only thing that keeps secrets.', 'A fire, a fiddle, and a landlord who remembers every face.', 'Soup thick enough to stand a spoon in. Beds soft enough to forget your quest.'], townRng);

  townTiles.forEach((tile, idx) => {
    const isStart = idx === 0;
    const marketTier: 1 | 2 | 3 = isStart ? 1 : tile.danger >= 4 ? 3 : 2;
    const town: TownInfo = isStart
      ? { subtitle: 'The Last Warm Hearth', tavern: 'The Gilded Stag', tavernDesc: 'Warm beds, thick stew, and a fire that never quite goes out.', steward: 'Marda Thorne', marketTier: 1 }
      : {
          subtitle: subtitles[(idx - 1) % subtitles.length],
          tavern: taverns[(idx - 1) % taverns.length],
          tavernDesc: tavernDescs[(idx - 1) % tavernDescs.length],
          steward: stewards[(idx - 1) % stewards.length],
          marketTier,
        };
    const site: Site = {
      type: 'town',
      name: isStart ? 'Hearthglen' : townNames[(idx - 1) % townNames.length],
      level: isStart ? 1 : siteLevelForDanger(tile.danger),
      desc: isStart
        ? 'Smoke curls from a hundred chimneys and the gate lanterns are always lit. Hearthglen is where the map ends and the stories begin.'
        : townMarketDesc(marketTier, tile.biome),
      town,
    };
    tile.site = site;
    if (isStart) {
      tile.marketStock = [...START_MARKET_STOCK];
      tile.name = 'Hearthglen';
      tile.danger = 1;
      usedTileNames.add('Hearthglen');
    } else {
      const pool = MARKET_STOCK_BY_TIER[marketTier];
      const stockRng = mulberry32(seed ^ (tile.id * 7919 + 13));
      const w = shuffleArr(pool.weapons, stockRng).slice(0, 2);
      const a = shuffleArr(pool.armors, stockRng).slice(0, 1);
      const tr = shuffleArr(pool.trinkets, stockRng).slice(0, 2);
      tile.marketStock = [...w, ...a, ...tr];
    }
  });

  // Other sites
  const siteRng = mulberry32(seed ^ 0x51a7e5);
  const usedSiteNames = new Set<string>(townTiles.map((t) => t.site!.name));
  const siteCounts: Record<string, number> = {};
  const caps: Record<string, number> = { waystone: 3, tower: 4, mine: 5, shrine: 6, grove: 6, ruin: 8, lair: 8 };
  for (const tile of landTiles) {
    if (tile.site) continue;
    if (siteRng() > 0.46) continue;
    const type = pickSiteType(tile.biome, siteCounts, caps, siteRng);
    if (!type) continue;
    siteCounts[type] = (siteCounts[type] ?? 0) + 1;
    const level = siteLevelForDanger(tile.danger);
    const name = pickSiteName(type, tile, usedSiteNames, siteRng);
    tile.site = { type, name, level, desc: describeSite(type, tile, level) };
  }

  // Guarantee a couple of waystones and at least one lair/grove
  const ensureSite = (type: Exclude<SiteType, 'town'>, count: number) => {
    let have = landTiles.filter((t) => t.site?.type === type).length;
    const free = shuffleArr(landTiles.filter((t) => !t.site), siteRng);
    for (const tile of free) {
      if (have >= count) break;
      const name = pickSiteName(type, tile, usedSiteNames, siteRng);
      tile.site = { type, name, level: siteLevelForDanger(tile.danger), desc: describeSite(type, tile, siteLevelForDanger(tile.danger)) };
      have++;
    }
  };
  ensureSite('waystone', 2);
  ensureSite('lair', 4);
  ensureSite('ruin', 3);

  // Roads: MST between towns using BFS distances
  const townIds = townTiles.map((t) => t.id);
  const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const roads: number[][] = [];
  const inTree = new Set<number>([townIds[0]]);
  while (inTree.size < townIds.length) {
    let bestA = -1;
    let bestB = -1;
    let bestLen = Infinity;
    for (const a of inTree) {
      for (const b of townIds) {
        if (inTree.has(b)) continue;
        const p = findPathInGrid(tiles, a, b);
        if (p.length && p.length < bestLen) {
          bestLen = p.length;
          bestA = a;
          bestB = b;
        }
      }
    }
    if (bestA < 0) break;
    inTree.add(bestB);
    const p = findPathInGrid(tiles, bestA, bestB);
    if (p.length) roads.push(p);
  }
  // Extra road between two nearest non-tree pairs for a richer network
  for (let i = 1; i < townIds.length; i++) {
    const p = findPathInGrid(tiles, townIds[i], townIds[(i + 1) % townIds.length]);
    if (p.length && roads.length < 8) {
      const key = pairKey(townIds[i], townIds[(i + 1) % townIds.length]);
      if (!roads.some((r) => pairKey(r[0], r[r.length - 1]) === key)) roads.push(p);
    }
  }

  const world: World = {
    seed,
    width: GRID_W,
    height: GRID_H,
    tiles,
    regions,
    roads,
    startTile,
    landCount: tiles.filter((t) => t.biome !== 'water').length,
  };
  return world;
}

// ─── Naming ──────────────────────────────────────────────────────────────────
const TILE_NAME_POOLS: Record<BiomeId, string[]> = {
  plains: ['Goldmere', 'Windmere', "King's Ford", 'Oxenfield', 'Longgrass', 'Hearthvale', 'Greenwatch', 'Summerford', 'Cloverfield', 'Dunmoor', "Wayfarer's Plain", 'Elmsway', 'Sablefield', 'Amberley', 'Redfurrow', 'Millbrook'],
  meadow: ['Wildrose Vale', 'Honeybrook', 'Larkfield', 'Briarley', 'Dawnmeadow', 'Thistledown', 'Fairhaven', 'Beekeeper\'s Rest', 'Petalcross', 'Summerlea', 'Mothwing Glade', 'Gilded Furrow'],
  forest: ['Whisperwood', 'Elderwood', 'Mossglen', 'Thornhollow', 'Greenmaw', "Owl's Rest", 'Briarwick', 'Sablewood', 'Gloamwood', 'Foxfire Glade', 'The Tangles', 'Ravenstree', 'Hollowbough', 'Fernhollow', 'Witchlight Wood', 'Duskleaf'],
  pine: ['Frostpine', 'Wolfrun', 'Mistfall', 'Tall Pines', 'Coldwater', "Raven's Perch", 'Greybough', "Winter's Edge", 'Pinewatch', 'Howling Timber', 'Snowroot', 'The Needles', 'Hushwood', 'Icemoss'],
  hills: ['Highbarrow', 'Cinder Ridge', 'Kingshill', 'Redcrag', 'Barrow Downs', 'Stormcrest', 'Windbreak', 'Goldridge', 'The Kettles', "Harrow's Rise", 'Ochre Bluffs', "Hound's Rest"],
  mountain: ["Dragon's Tooth", 'The Grey Spires', 'Highcairn', "Wyrm's Back", 'Skysunder', 'Frostspine', 'The Anvils', 'Stormcrown', "Eagle's Fall", 'Thunderpeak', 'The Pale Teeth', 'Ironhold'],
  marsh: ['Mirefen', 'Drownmoor', 'Bogwhistle', 'The Sunken Mile', "Widow's Fen", 'Murkwater', 'Reedmere', 'Croakwood', 'The Quag', 'Lantern Bog', 'Blackwater', 'Fenhollow'],
  desert: ['Sunscar', 'Ashen Dunes', 'The Dry Sea', 'Goldwaste', 'Mirage Flats', "Scorpion's Rest", 'Bleached Bones', 'Ember Sands', 'Dustfall', 'The Long Thirst', 'Glasswind', 'Red Mesa'],
  tundra: ['White Silence', 'The Shivering', 'Frostfall', 'Grey Tundra', 'Mammoth Steps', 'Snowveil', 'Cold Havens', 'The Still', 'Wintermarch', 'Icefang Reach', 'Pale Expanse', 'Last Hearth'],
  water: ['The Veiled Sea', 'Moonlit Sound', 'Lake Sorrow', "Serpent's Deep", 'The Blue Vast', 'Gullswater', 'Mirror Mere', 'The Grey Wash', 'Drowned Sound', 'Stillwater'],
};

function uniquePick(pool: string[], used: Set<string>, rng: () => number, fallbackBase: string, fallbackPrefixes: string[]): string {
  const avail = pool.filter((p) => !used.has(p));
  if (avail.length) {
    const name = avail[Math.floor(rng() * avail.length)];
    used.add(name);
    return name;
  }
  for (let i = 0; i < 24; i++) {
    const candidate = `${fallbackPrefixes[i % fallbackPrefixes.length]} ${fallbackBase}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const cand = `${fallbackBase} ${used.size + 1}`;
  used.add(cand);
  return cand;
}

function pickTileName(biome: BiomeId, used: Set<string>, rng: () => number, id: number): string {
  const base = TILE_NAME_POOLS[biome][id % TILE_NAME_POOLS[biome].length];
  return uniquePick(TILE_NAME_POOLS[biome], used, rng, base, ['Upper', 'Lower', 'Far', 'Old', 'Little', 'High']);
}

const REGION_PREFIXES = ['The Ashen', 'The Verdant', 'The Hollow', 'The Stormward', 'The Gilded', 'The Sunken', 'The Elder', 'The Broken', 'The Quiet', 'The Long', 'The Pale', 'The Ember', 'The Wandering', 'The Sundered'];
const REGION_SUFFIXES = ['Reach', 'Marches', 'Weald', 'Downs', 'Expanse', 'Vale', 'Coast', 'Moor', 'Hollow', 'Barrens', 'Meadows', 'Heights', 'Wilds', 'Shore'];

function buildRegions(rng: () => number): Region[] {
  const regions: Region[] = [];
  const used = new Set<string>();
  for (let ry = 0; ry < 2; ry++) {
    for (let rx = 0; rx < 3; rx++) {
      let name = '';
      do {
        name = `${REGION_PREFIXES[Math.floor(rng() * REGION_PREFIXES.length)]} ${REGION_SUFFIXES[Math.floor(rng() * REGION_SUFFIXES.length)]}`;
      } while (used.has(name));
      used.add(name);
      regions.push({
        id: ry * 3 + rx,
        name,
        subtitle: pickFrom(['Old maps disagree about where it ends.', 'Every road here has a story, and most of them bite.', 'Beautiful country, if you like your beauty with teeth.', 'The locals give directions by which ruins to avoid.', 'A place that remembers being part of something larger.', 'Travelers speak of it in a lower voice.'], rng),
        desc: pickFrom(['Its people share old blood and older grudges with the land.', 'Here the soil is thin, the sky is wide, and the roads are never quite where you left them.', 'Something vast once passed through and left its shape behind.', 'Prosperity and peril grow from the same stubborn root.'], rng),
        x0: rx * 4,
        y0: ry * 4,
        x1: rx * 4 + 3,
        y1: ry * 4 + 3,
      });
    }
  }
  return regions;
}

function pickFrom<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function townMarketDesc(tier: 1 | 2 | 3, biome: BiomeId): string {
  const base = biome === 'desert' ? 'A walled town of flat roofs and deep wells' : biome === 'tundra' || biome === 'pine' ? 'A firelit town of thick walls and steep roofs' : biome === 'marsh' ? 'A stilted town of lanterns and walkways built over black water' : biome === 'mountain' ? 'A stone town tucked beneath a ridge' : 'A busy town of timber, plaster and many chimneys';
  if (tier === 1) return `${base}. The market is modest, the gossip free, and the gate is always open.`;
  if (tier === 2) return `${base}. Its market draws traders from across the region, and its taverns never truly close.`;
  return `${base}. It is rich, guarded and proud, with goods from far stranger places than this.`;
}

function pickSiteType(biome: BiomeId, counts: Record<string, number>, caps: Record<string, number>, rng: () => number): Exclude<SiteType, 'town'> | null {
  const weights: Partial<Record<SiteType, number>> = {
    lair: 26,
    ruin: biome === 'desert' || biome === 'hills' || biome === 'plains' ? 24 : 16,
    shrine: 16,
    grove: biome === 'forest' || biome === 'pine' || biome === 'meadow' ? 18 : 8,
    tower: 9,
    mine: biome === 'hills' || biome === 'mountain' || biome === 'tundra' ? 16 : 8,
    waystone: 10,
  };
  const entries = Object.entries(weights).filter(([type, w]) => (counts[type] ?? 0) < (caps[type] ?? 99) && w);
  const total = entries.reduce((s, [, w]) => s + (w ?? 0), 0);
  let roll = rng() * total;
  for (const [type, w] of entries) {
    roll -= w ?? 0;
    if (roll <= 0) return type as Exclude<SiteType, 'town'>;
  }
  return null;
}

const SITE_NAME_POOLS: Record<Exclude<SiteType, 'town'>, string[]> = {
  ruin: ['The Fallen Vault', 'The Weeping Abbey', 'The Broken Bastion', "Kings' Rest", 'The Hollow Archive', 'The Sunken Chapel', 'The Shattered Gate', 'Mourning Hall', 'The Old Observatory', 'The Silent Cloister', 'The Buried Library', 'The Grey Barrow', 'The Drowned Court', 'The Ashen Tribunal', 'Barrow of the Last Laugh', 'The Unfinished Keep'],
  lair: ['The Bone Pit', "Wolf's Hollow", "Crow's Roost", 'The Webbed Hollow', 'The Mud Wallow', 'The Shallow Grave', 'The Black Warren', 'The Ember Nest', 'The Screaming Cave', 'The Stolen Barrow', 'The Tangle', 'The Drowned Den', 'The Cliffside Eyrie', 'The Ruined Kennel'],
  shrine: ['Shrine of the Quiet Moon', 'Shrine of First Light', 'The Hearthstone Altar', 'Shrine of the Wanderer', 'The Weeping Statue', 'Shrine of the Silver Flame', 'The Last Lantern', 'Altar of the Green Mother', 'The Listening Stone', 'Shrine of the Forgotten Name', 'The Sunlit Plinth', 'Shrine of Safe Return'],
  grove: ['The Old Grove', 'Whispering Grove', "The Green Mother's Garden", 'Grove of the Silver Birch', 'The Heartwood Circle', 'Mothwing Grove', 'The Sleeping Grove', 'Grove of Broken Arrows', 'The Cider Trees', "Thornmother's Grove", 'The Lantern Glade', 'Grove of the Quiet Bees'],
  tower: ['The Broken Tower', "Astronomer's Folly", 'The Glass Spire', "Sorcerer's Bastion", 'The Leaning Tower', 'The Signal Tower', "The Starwatcher's Rest", 'The Iron Spire', 'The Sunken Belfry', 'The Hollow Spire'],
  mine: ['The Gilded Pit', 'Deep Seam', 'The Old Delve', 'The Weeping Mine', 'Dwarf-Road', 'The Red Shaft', 'The Lantern Mine', 'The Buried Anvil', 'The Cinder Pit', 'The Silver Stair'],
  waystone: ["Waystone of Safe Return", "The Traveller's Stone", 'The Standing Oath', 'Waystone of the Long Road', 'The Moonlit Menhir', "The King's Marker", 'Waystone of the Lost', 'The Windswept Menhir', 'The Old Boundary', 'The Unbending Stone'],
};

function pickSiteName(type: Exclude<SiteType, 'town'>, tile: Tile, used: Set<string>, rng: () => number): string {
  const pool = SITE_NAME_POOLS[type];
  const avail = pool.filter((n) => !used.has(n));
  if (avail.length) {
    const n = avail[Math.floor(rng() * avail.length)];
    used.add(n);
    return n;
  }
  const prefixes = ['Outer', 'Inner', 'Forgotten', 'Nameless', 'Far', 'Lost'];
  for (let i = 0; i < 24; i++) {
    const c = `${prefixes[i % prefixes.length]} ${pool[i % pool.length]}`;
    if (!used.has(c)) {
      used.add(c);
      return c;
    }
  }
  const c = `${tile.name} ${type === 'ruin' ? 'Ruins' : type === 'lair' ? 'Lair' : type[0].toUpperCase() + type.slice(1)}`;
  used.add(c);
  return c;
}

function describeSite(type: Exclude<SiteType, 'town'>, tile: Tile, level: number): string {
  const lines: Record<Exclude<SiteType, 'town'>, string[]> = {
    ruin: ['Broken columns lean like tired sentries. Whatever was kept here has not been left unguarded.', 'A cold draft slips out between fallen stones, carrying the smell of dust and old incense.', 'Once this was a place of law or learning. Now the doors are sealed from the inside.'],
    lair: ['Bones and broken gear litter the approach. Something large has made its den here, and it does not share.', 'Claw marks score the stone at a man\'s height. The ground is trampled with tracks going in.', 'A low growl rolls out of the dark. This is a place that hunts back.'],
    shrine: ['A weathered figure watches the road with stone eyes. Offerings of old coins sit at its feet.', 'Someone keeps this place clean. The candles are fresh, though no pilgrim is in sight.', 'Quiet hangs here like a held breath. Something answers those who ask politely.'],
    grove: ['The trees stand in a ring older than any road. The air smells green and sweet and watchful.', 'Silver leaves turn without wind. A path of flat stones leads between the roots.', 'Bees hum in the hedgerow, and something older watches from the shade.'],
    tower: ['A narrow tower leans against the sky. One window glows, though the door hangs open.', 'Slate tiles have slid from the roof. Arcane sigils still tick faintly around the lintel.', 'The tower has no visible door, only a circle of scorched grass around its base.'],
    mine: ['Timber props frame a black mouth in the hillside. A rusted pick lies just inside.', 'Ore carts stand half-loaded, abandoned where they rolled. The seam beyond glitters.', 'Cold air breathes out of the shaft, smelling of iron and deep earth.'],
    waystone: ['A standing stone carved with rings and worn runes. When you touch it, the runes grow warm.', 'This old marker has outlived kingdoms. A soft ache in your feet eases as you approach.', 'An ancient waystone hums under the open sky. Old roads meet at its foot.'],
  };
  const base = lines[type][(tile.id + level) % lines[type].length];
  if (type === 'lair') return `${base} Local folk rate its danger as level ${level} country.`;
  return base;
}

// ─── Queries & pathfinding ───────────────────────────────────────────────────
export function getTile(world: World, tileId: number): Tile {
  return world.tiles[tileId];
}

export function regionOf(world: World, tileId: number): Region {
  return world.regions[getTile(world, tileId).region];
}

export function isLand(tile: Tile): boolean {
  return tile.biome !== 'water';
}

function findPathInGrid(tiles: Tile[], from: number, to: number): number[] {
  if (from === to) return tiles[from]?.biome === 'water' ? [] : [from];
  if (!tiles[from] || !tiles[to] || tiles[from].biome === 'water' || tiles[to].biome === 'water') return [];
  const W = GRID_W;
  const prev = new Map<number, number>();
  const seen = new Set<number>([from]);
  const q: number[] = [from];
  while (q.length) {
    const c = q.shift()!;
    if (c === to) break;
    const x = c % W;
    const y = Math.floor(c / W);
    const ns = [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, y > 0 ? c - W : -1, y < GRID_H - 1 ? c + W : -1];
    for (const n of ns) {
      if (n < 0 || seen.has(n) || tiles[n].biome === 'water') continue;
      seen.add(n);
      prev.set(n, c);
      q.push(n);
    }
  }
  if (!seen.has(to)) return [];
  const path: number[] = [to];
  let c = to;
  while (c !== from) {
    const p = prev.get(c);
    if (p === undefined) return [];
    path.push(p);
    c = p;
  }
  return path.reverse();
}

export function findPath(world: World, from: number, to: number): number[] {
  return findPathInGrid(world.tiles, from, to);
}

/** Land tiles reachable from a tile, nearest first. */
export function reachableLand(world: World, from: number): { tile: Tile; dist: number }[] {
  const out: { tile: Tile; dist: number }[] = [];
  if (world.tiles[from].biome === 'water') return out;
  const dist = new Map<number, number>([[from, 0]]);
  const q = [from];
  while (q.length) {
    const c = q.shift()!;
    const t = world.tiles[c];
    if (isLand(t)) out.push({ tile: t, dist: dist.get(c)! });
    for (const n of adjacentTiles(world, c)) {
      if (!dist.has(n) && isLand(world.tiles[n])) {
        dist.set(n, dist.get(c)! + 1);
        q.push(n);
      }
    }
  }
  return out.sort((a, b) => a.dist - b.dist);
}

export function adjacentTiles(world: World, tileId: number): number[] {
  const x = tileId % world.width;
  const y = Math.floor(tileId / world.width);
  const out: number[] = [];
  if (x > 0) out.push(tileId - 1);
  if (x < world.width - 1) out.push(tileId + 1);
  if (y > 0) out.push(tileId - world.width);
  if (y < world.height - 1) out.push(tileId + world.width);
  return out;
}

// ─── Time & weather ──────────────────────────────────────────────────────────
export function advanceClock(day: number, hour: number, deltaHours: number): { day: number; hour: number } {
  const total = (day - 1) * 24 + hour + deltaHours;
  const d = Math.floor(total / 24);
  const h = Math.round(total - d * 24);
  return { day: d + 1, hour: ((h % 24) + 24) % 24 };
}

export function timePhase(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5) return 'Night';
  if (h < 8) return 'Dawn';
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  if (h < 20) return 'Dusk';
  return 'Night';
}

export function formatClock(hour: number): string {
  const h = ((Math.round(hour) % 24) + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

export function weatherForDay(seed: number, day: number, previous?: WeatherId): WeatherId {
  const rng = mulberry32((seed ^ Math.imul(day, 2654435761)) >>> 0);
  const weights: Record<WeatherId, number> = { clear: 28, overcast: 22, rain: 18, fog: 10, storm: 8, snow: 13 };
  if (previous) weights[previous] *= 0.5;
  const total = WEATHER_ORDER.reduce((s, w) => s + weights[w], 0);
  let roll = rng() * total;
  for (const w of WEATHER_ORDER) {
    roll -= weights[w];
    if (roll <= 0) return w;
  }
  return 'clear';
}

export function weatherDef(id: WeatherId): WeatherDef {
  return WEATHERS[id] ?? WEATHERS.clear;
}
