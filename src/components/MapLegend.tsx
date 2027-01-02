import { useState } from 'react';
import Icon from './Icon';
import { BIOME_INFO } from '../game/world';
import { SITE_LABELS } from '../game/mapView';
import type { BiomeId, SiteType } from '../game/types';

/** Map key for terrain, landmarks and pins. Shared by both maps. */
export default function MapLegend() {
  const [showLegend, setShowLegend] = useState(false);

  return (
    <>
      <button className="legend-toggle" onClick={() => setShowLegend((v) => !v)}>{showLegend ? 'Hide legend' : 'Show legend'}</button>
      {showLegend && (
        <div className="map-legend">
          <div className="legend-row">
            <span className="legend-title">Terrain</span>
            {(Object.keys(BIOME_INFO) as BiomeId[]).map((b) => (
              <span key={b} className="legend-item"><i className={`legend-swatch biome-${b}`} /> {BIOME_INFO[b].name}</span>
            ))}
          </div>
          <div className="legend-row">
            <span className="legend-title">Landmarks</span>
            {(Object.keys(SITE_LABELS) as SiteType[]).map((s) => (
              <span key={s} className="legend-item"><Icon name={s} size={13} /> {SITE_LABELS[s]}</span>
            ))}
            <span className="legend-item legend-cleared"><span className="legend-check">✓</span> Cleared</span>
            <span className="legend-item"><span className="legend-main"><Icon name="crown" size={10} /></span> Main quest</span>
            <span className="legend-item"><span className="legend-epilogue"><Icon name="crown" size={10} /></span> Epilogue</span>
            <span className="legend-item"><span className="legend-quest"><Icon name="scroll" size={10} /></span> Active job</span>
          </div>
        </div>
      )}
    </>
  );
}
