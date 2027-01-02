import { useEffect } from 'react';
import { X } from 'lucide-react';
import Icon from './Icon';
import IsoMap from './IsoMap';
import MapInfoStrip from './MapInfoStrip';
import MapLegend from './MapLegend';
import { useDialogFocus } from './useDialogFocus';
import { useMapView } from '../hooks/useMapView';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  selected: number | null;
  onSelect: (tileId: number | null) => void;
  onTravel: (tileId: number) => void;
  onFastTravel: (tileId: number) => void;
  onClose: () => void;
}

/** Full-screen map. Shows the tilted board, selection details and travel buttons. */
export default function MapOverlay({ state, selected, onSelect, onTravel, onFastTravel, onClose }: Props) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const view = useMapView(state, selected);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay map-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} className="map-overlay-shell" role="dialog" aria-modal="true" aria-label="Full map">
        <header className="map-overlay-head">
          <div className="map-overlay-heading">
            <div className="map-overlay-crest"><Icon name="map" size={21} /></div>
            <div className="modal-title-block">
              <div className="modal-kicker">THE ROAD AHEAD</div>
              <h2>World Map</h2>
            </div>
          </div>
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close map"><X size={20} /></button>
        </header>

        <div className="map-overlay-body">
          <IsoMap state={state} selected={selected} view={view} onSelect={onSelect} />
          <MapInfoStrip
            view={view}
            onTravel={onTravel}
            onFastTravel={onFastTravel}
            onClear={() => onSelect(null)}
          />
          <MapLegend />
        </div>
      </div>
    </div>
  );
}
