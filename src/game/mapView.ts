import type { GameState, SiteType } from './types';
import { BIOME_INFO, findPath } from './world';
import { mainQuestInfo } from './mainQuest';
import { epiloguePins } from './epilogue';

export const SITE_LABELS: Record<SiteType, string> = {
  town: 'Town', ruin: 'Ruin', lair: 'Lair', shrine: 'Shrine', grove: 'Grove', tower: 'Tower', mine: 'Mine', waystone: 'Waystone',
};

export type MapTile = GameState['world']['tiles'][number];
export type MapPin = ReturnType<typeof epiloguePins>[number];
export type MainQuestView = ReturnType<typeof mainQuestInfo>;

/** Tile label for screen readers. The site is named only after the player has found the tile. */
export function tileAriaLabel(tile: MapTile, found: Set<number>): string {
  const site = tile.site && found.has(tile.id) ? `, ${SITE_LABELS[tile.site.type]} ${tile.site.name}` : '';
  return `${tile.name}, ${BIOME_INFO[tile.biome].name}${site}`;
}

/** Everything both maps need to know about the current selection, the route and travel. */
export interface MapView {
  current: MapTile;
  selectedTile: MapTile | null;
  found: Set<number>;
  route: number[];
  routeSet: Set<number>;
  stepCount: number;
  canTravel: boolean;
  canFastTravel: boolean;
  isBoundWaystone: (tileId: number) => boolean;
  atBoundWaystone: boolean;
  mqInfo: MainQuestView;
  mainTarget: number | null;
  mainTargetTile: MapTile | null;
  epPins: MapPin[];
  epPin: MapPin | undefined;
  questTiles: Map<number, string[]>;
}

export function buildMapView(state: GameState, selected: number | null): MapView {
  const { world, tileId, quests, waystones } = state;
  const found = new Set(state.discovered);
  const current = world.tiles[tileId];
  const selectedTile = selected === null ? null : world.tiles[selected] ?? null;
  const route = selected === null ? [] : findPath(world, tileId, selected);
  const routeSet = new Set(route);
  const stepCount = route.length >= 2 ? route.length - 1 : 0;
  const canTravel = !!selectedTile && selectedTile.id !== tileId && selectedTile.biome !== 'water' && stepCount > 0;
  const isBoundWaystone = (id: number) => world.tiles[id]?.site?.type === 'waystone' && waystones.includes(id);
  const atBoundWaystone = !!current.site && current.site.type === 'waystone' && waystones.includes(current.id);
  const canFastTravel = canTravel && atBoundWaystone && !!selectedTile && isBoundWaystone(selectedTile.id);
  const mqInfo = mainQuestInfo(state);
  const mainTarget = mqInfo.targetTileId;
  const mainTargetTile = mainTarget !== null ? world.tiles[mainTarget] : null;
  const epPins = epiloguePins(state);
  const epPin = selectedTile ? epPins.find((p) => p.tileId === selectedTile.id) : undefined;

  const questTiles = new Map<number, string[]>();
  for (const q of quests) {
    if (q.objectiveMet) continue;
    const arr = questTiles.get(q.targetTileId) ?? [];
    arr.push(q.title);
    questTiles.set(q.targetTileId, arr);
  }

  return {
    current, selectedTile, found, route, routeSet, stepCount, canTravel, canFastTravel,
    isBoundWaystone, atBoundWaystone, mqInfo, mainTarget, mainTargetTile, epPins, epPin, questTiles,
  };
}
