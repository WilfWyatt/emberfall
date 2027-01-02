import { ChevronRight, Footprints, Info, Sparkles, X } from 'lucide-react';
import Icon from './Icon';
import { BIOME_INFO, DANGER_LABELS } from '../game/world';
import { WAYSTONE_TRAVEL_HOURS } from '../game/engine';
import type { MapView } from '../game/mapView';

interface Props {
  view: MapView;
  onTravel: (tileId: number) => void;
  onFastTravel: (tileId: number) => void;
  onClear: () => void;
}

/** Selection details, route text and travel buttons. Shared by both maps. */
export default function MapInfoStrip({ view, onTravel, onFastTravel, onClear }: Props) {
  const {
    current, selectedTile, found, stepCount, canTravel, canFastTravel, isBoundWaystone, atBoundWaystone,
    mqInfo, mainTarget, epPin,
  } = view;
  const selectedFound = !!selectedTile && found.has(selectedTile.id);
  const selectedSite = selectedFound && selectedTile ? selectedTile.site : null;

  return (
    <div className="map-info-strip">
      {selectedTile ? (
        <>
          <div className="map-info-main">
            <span className={`map-info-site-icon ${selectedSite ? `site-${selectedSite.type}` : ''}`}>
              <Icon name={selectedSite ? selectedSite.type : BIOME_INFO[selectedTile.biome].icon} size={18} />
            </span>
            <div>
              <div className="map-info-title">
                {selectedTile.name}
                {selectedTile.id === current.id && <em>You are here</em>}
                {selectedFound && selectedTile.id === mainTarget && <em className="main-quest-tag">Main quest</em>}
                {selectedFound && selectedTile.id !== mainTarget && epPin && <em className="main-quest-tag epilogue-tag">Epilogue</em>}
              </div>
              <div className="map-info-sub">
                {BIOME_INFO[selectedTile.biome].name}
                {selectedSite ? ` · ${selectedSite.name}` : selectedFound ? ' · Open country' : ' · Uncharted'}
                {isBoundWaystone(selectedTile.id) ? ' · Bound to you' : ''}
                {selectedTile.biome !== 'water' ? ` · Danger: ${DANGER_LABELS[selectedTile.danger]}` : ''}
              </div>
            </div>
          </div>
          <div className="map-info-route">
            {selectedTile.biome === 'water'
              ? 'Open water. There is no road across it.'
              : selectedTile.id === current.id
                ? 'This is where your road currently stands.'
                : canTravel
                  ? `${selectedFound && selectedTile.id === mainTarget ? `Main quest: ${mqInfo.title}. ` : selectedFound && epPin ? `${epPin.label}. ` : ''}${atBoundWaystone && isBoundWaystone(selectedTile.id)
                    ? `Bound waystone. Step through the stone for ${WAYSTONE_TRAVEL_HOURS} hours, or walk it in ${stepCount} step${stepCount === 1 ? '' : 's'}.`
                    : `${stepCount} step${stepCount === 1 ? '' : 's'} · about ${stepCount * 2} hours on foot. Road encounters possible.`}`
                  : 'No passable road leads there from here.'}
          </div>
          <div className="map-info-actions">
            <button className="btn btn-ghost btn-sm" onClick={onClear} aria-label="Clear selected tile"><X size={15} /></button>
            {canFastTravel && (
              <button className="btn btn-secondary" onClick={() => onFastTravel(selectedTile.id)} title="Step between bound waystones with no road encounters.">
                <Sparkles size={16} /> Step Through · {WAYSTONE_TRAVEL_HOURS} h
              </button>
            )}
            <button className="btn btn-primary" disabled={!canTravel} onClick={() => onTravel(selectedTile.id)}>
              <Footprints size={16} /> Travel Here <ChevronRight size={16} />
            </button>
          </div>
        </>
      ) : (
        <div className="map-info-hint">
          <Info size={17} />
          <div>
            <strong>Pick a destination.</strong> Click any land tile to chart a route, then press Travel Here. Each step costs 2 hours.
          </div>
        </div>
      )}
    </div>
  );
}
