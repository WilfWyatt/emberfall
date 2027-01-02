import { useMemo } from 'react';
import type { GameState } from '../game/types';
import { buildMapView, type MapView } from '../game/mapView';

/** Shared map state for the flat map and the full-screen map. */
export function useMapView(state: GameState, selected: number | null): MapView {
  return useMemo(() => buildMapView(state, selected), [state, selected]);
}
