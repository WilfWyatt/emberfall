import { useState } from 'react';
import Icon from './Icon';
import MapInfoStrip from './MapInfoStrip';
import MapLegend from './MapLegend';
import { useMapView } from '../hooks/useMapView';
import { CLASS_MAP } from '../game/data';
import { BIOME_INFO, DANGER_LABELS } from '../game/world';
import { tileAriaLabel } from '../game/mapView';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  selected: number | null;
  onSelect: (tileId: number | null) => void;
  onTravel: (tileId: number) => void;
  onFastTravel: (tileId: number) => void;
  onOpenMap: () => void;
}

export default function WorldMap({ state, selected, onSelect, onTravel, onFastTravel, onOpenMap }: Props) {
  const { world, tileId, discovered, cleared, player } = state;
  const [hovered, setHovered] = useState<number | null>(null);

  const view = useMapView(state, selected);
  const { current, found, routeSet, isBoundWaystone, mainTarget, mainTargetTile, epPins, questTiles } = view;

  const hovering = hovered !== null && hovered !== selected ? world.tiles[hovered] : null;

  return (
    <div className="map-card">
      <div className="map-card-head">
        <span className="map-card-title"><Icon name="map" size={14} /> World Map</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenMap} aria-label="Open full map" aria-haspopup="dialog" title="Open full map">
          <Icon name="map" size={15} /> Map
        </button>
      </div>

      <div className="map-frame">
        <div className={`world-map weather-${state.weather}`} onMouseLeave={() => setHovered(null)}>
          <div className="map-tiles" role="group" aria-label="World map tiles">
            {world.tiles.map((t) => {
              const cls = [
                'map-tile',
                `biome-${t.biome}`,
                discovered.includes(t.id) ? 'explored' : 'unexplored',
                t.id === tileId ? 'current' : '',
                t.id === selected ? 'selected' : '',
                routeSet.has(t.id) && t.id !== tileId && t.id !== selected ? 'on-route' : '',
                t.biome === 'water' ? 'water' : '',
              ].filter(Boolean).join(' ');
              return (
                <button
                  key={t.id}
                  type="button"
                  className={cls}
                  onClick={() => onSelect(t.id)}
                  onMouseEnter={() => setHovered(t.id)}
                  onFocus={() => setHovered(t.id)}
                  aria-label={tileAriaLabel(t, found)}
                  aria-pressed={selected === t.id}
                >
                  <span className="tile-weave" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <svg className="map-roads" viewBox={`0 0 ${world.width} ${world.height}`} preserveAspectRatio="none" aria-hidden="true">
            {world.roads.map((path, i) => {
              if (path.length < 2) return null;
              const points = path.map((id) => `${world.tiles[id].x + 0.5},${world.tiles[id].y + 0.5}`).join(' ');
              return <polyline key={i} points={points} />;
            })}
          </svg>

          <div className="map-regions" aria-hidden="true">
            {world.regions.map((r) => (
              <div
                key={r.id}
                className="map-region-label"
                style={{
                  left: `${(r.x0 / world.width) * 100}%`,
                  top: `${(r.y0 / world.height) * 100}%`,
                  width: `${((r.x1 - r.x0 + 1) / world.width) * 100}%`,
                }}
              >
                {r.name}
              </div>
            ))}
          </div>

          <div className="map-markers" aria-hidden="true">
            {world.tiles.map((t) => {
              if (!t.site || !found.has(t.id)) return null;
              const isCleared = !!cleared[String(t.id)];
              return (
                <div
                  key={`m-${t.id}`}
                  className={`map-marker site-marker site-${t.site.type} ${isCleared ? 'cleared' : ''} ${isBoundWaystone(t.id) ? 'bound' : ''}`}
                  style={{ left: `${((t.x + 0.5) / world.width) * 100}%`, top: `${((t.y + 0.5) / world.height) * 100}%` }}
                >
                  <Icon name={t.site.type} size={t.site.type === 'town' ? 14 : 12} strokeWidth={2} />
                  {isCleared && t.site.type !== 'town' && <span className="marker-cleared">✓</span>}
                </div>
              );
            })}

            {Array.from(questTiles.entries()).map(([tid, titles]) => {
              if (!found.has(tid)) return null;
              const t = world.tiles[tid];
              return (
                <div
                  key={`q-${tid}`}
                  className="map-marker quest-pin"
                  style={{ left: `${((t.x + 0.82) / world.width) * 100}%`, top: `${((t.y + 0.18) / world.height) * 100}%` }}
                  title={titles.join(' · ')}
                >
                  <Icon name="scroll" size={10} strokeWidth={2.4} />
                </div>
              );
            })}

            {mainTargetTile && mainTarget !== null && found.has(mainTarget) && (
              <div
                key={`main-${mainTarget}`}
                className="map-marker main-pin"
                style={{ left: `${((mainTargetTile.x + 0.18) / world.width) * 100}%`, top: `${((mainTargetTile.y + 0.18) / world.height) * 100}%` }}
                title={`Main quest: ${view.mqInfo.title} — ${view.mqInfo.objective}`}
              >
                <Icon name="crown" size={11} strokeWidth={2.4} />
              </div>
            )}

            {epPins.map((p) => {
              if (!found.has(p.tileId)) return null;
              const t = world.tiles[p.tileId];
              return (
                <div
                  key={`ep-${p.tileId}`}
                  className="map-marker main-pin epilogue-pin"
                  style={{ left: `${((t.x + 0.18) / world.width) * 100}%`, top: `${((t.y + 0.18) / world.height) * 100}%` }}
                  title={p.label}
                >
                  <Icon name="crown" size={11} strokeWidth={2.4} />
                </div>
              );
            })}

            <div
              className="map-marker player-marker"
              style={{ left: `${((current.x + 0.5) / world.width) * 100}%`, top: `${((current.y + 0.5) / world.height) * 100}%` }}
            >
              <span className="player-pulse" />
              <span className="player-pin"><Icon name={CLASS_MAP[player.classId]?.icon ?? 'sun'} size={13} strokeWidth={2.2} /></span>
            </div>
          </div>

          {hovering && (
            <div className="map-hover-chip">
              <strong>{hovering.name}</strong>
              <span>{BIOME_INFO[hovering.biome].name}</span>
              {hovering.biome !== 'water' && <span>Danger: {DANGER_LABELS[hovering.danger]}</span>}
            </div>
          )}

          <div className="map-compass" aria-hidden="true">
            <span>N</span>
            <div className="compass-needle" />
          </div>
        </div>
      </div>

      <MapInfoStrip
        view={view}
        onTravel={onTravel}
        onFastTravel={onFastTravel}
        onClear={() => onSelect(null)}
      />

      <MapLegend />
    </div>
  );
}
