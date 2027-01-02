import { useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { CLASS_MAP } from '../game/data';
import { BIOME_INFO, DANGER_LABELS } from '../game/world';
import { tileAriaLabel, type MapView } from '../game/mapView';
import type { GameState } from '../game/types';

const SLAB = 9;
const WATER_DROP = 5;
const WATER_SLAB = 3;
const PAD_Y = 16;

interface Props {
  state: GameState;
  selected: number | null;
  view: MapView;
  onSelect: (tileId: number) => void;
}

/** The tilted 12×8 board. Same world, selection and route as the flat map. */
export default function IsoMap({ state, selected, view, onSelect }: Props) {
  const { world, tileId, discovered, cleared, player } = state;
  const { selectedTile, found, route, canTravel, isBoundWaystone, mqInfo, mainTarget, epPins, questTiles } = view;
  const { width: cols, height: rows, tiles } = world;
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => setFrameWidth(frame.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const D = Math.max(28, Math.min(96, Math.floor((2 * (frameWidth || 640)) / (cols + rows))));
  const stageW = ((cols + rows) * D) / 2;
  const stageH = ((cols + rows) * D) / 4 + SLAB + PAD_Y * 2;
  const ox = (rows * D) / 2;
  const oy = PAD_Y + D / 4;
  const center = (x: number, y: number) => ({ x: ox + ((x - y) * D) / 2, y: oy + ((x + y) * D) / 4 });
  const centerOf = (id: number) => {
    const t = tiles[id];
    return center(t.x, t.y);
  };
  const topOf = (tile: (typeof tiles)[number]) => {
    const c = center(tile.x, tile.y);
    const drop = tile.biome === 'water' ? WATER_DROP : 0;
    return { left: c.x - D / 2, top: c.y - D / 4 + drop, cx: c.x, cy: c.y };
  };

  const hovering = hovered !== null && hovered !== selected ? tiles[hovered] : null;
  const pawn = centerOf(tileId);
  const pawnScale = Math.max(0.62, Math.min(1.15, D / 82));
  const markerScale = Math.max(0.68, Math.min(1, D / 80));
  const classIcon = CLASS_MAP[player.classId]?.icon ?? 'sun';
  const epByTile = new Map(epPins.map((p) => [p.tileId, p]));

  const routeDots: { x: number; y: number }[] = [];
  if (canTravel && selectedTile) {
    for (let i = 0; i < route.length - 1; i++) {
      const a = centerOf(route[i]);
      const b = centerOf(route[i + 1]);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.max(2, Math.round(len / (D * 0.42)));
      for (let j = i === 0 ? 1 : 0; j < n; j++) {
        const f = j / n;
        routeDots.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      }
    }
  }

  return (
    <div className="map-frame">
      <div className="iso-frame" ref={frameRef} onMouseLeave={() => setHovered(null)}>
        <div className="iso-stage" style={{ width: stageW, height: stageH }} role="group" aria-label="World map tiles">
          <div className="iso-layer iso-sides" aria-hidden="true">
            {tiles.map((t) => {
              const p = topOf(t);
              const thick = t.biome === 'water' ? WATER_SLAB : SLAB;
              return (
                <span key={t.id} className={`tile-side biome-${t.biome}`} style={{ left: p.left, top: p.top + thick, width: D, height: D / 2 }} />
              );
            })}
          </div>

          <div className="iso-layer iso-tops">
            {tiles.map((t) => {
              const p = topOf(t);
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`tile-top biome-${t.biome} ${discovered.includes(t.id) ? 'explored' : 'unexplored'}`}
                  style={{ left: p.left, top: p.top, width: D, height: D / 2 }}
                  onClick={() => onSelect(t.id)}
                  onMouseEnter={() => setHovered(t.id)}
                  onFocus={() => setHovered(t.id)}
                  onBlur={() => setHovered((h) => (h === t.id ? null : h))}
                  aria-label={tileAriaLabel(t, found)}
                  aria-pressed={selected === t.id}
                >
                  <span className="tile-face">
                    <span className="tile-weave" />
                    <span className="tile-shade" />
                  </span>
                </button>
              );
            })}
          </div>

          <svg className="iso-roads" width={stageW} height={stageH} viewBox={`0 0 ${stageW} ${stageH}`} aria-hidden="true">
            {world.roads.map((path, i) => {
              if (path.length < 2) return null;
              const points = path.map((id) => {
                const c = centerOf(id);
                return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
              }).join(' ');
              return <polyline key={i} points={points} />;
            })}
          </svg>

          <div className="iso-layer iso-route" aria-hidden="true">
            {selectedTile && (() => {
              const p = topOf(selectedTile);
              return <span className="sel-tint" style={{ left: p.left, top: p.top, width: D, height: D / 2 }} />;
            })()}
            {routeDots.map((dot, i) => <span key={i} className="route-dot" style={{ left: dot.x, top: dot.y }} />)}
          </div>

          <div className="iso-layer iso-markers" aria-hidden="true">
            {tiles.map((t) => {
              const p = topOf(t);
              const isFound = found.has(t.id);
              const site = isFound ? t.site : null;
              const isCleared = !!cleared[String(t.id)];
              const questTitles = isFound ? questTiles.get(t.id) : undefined;
              const isMain = isFound && mainTarget === t.id;
              const ep = isFound ? epByTile.get(t.id) : undefined;
              if (!site && !questTitles && !isMain && !ep) return null;
              return (
                <div key={t.id} className="iso-marker" style={{ left: p.cx, top: p.cy, transform: `translate(-50%, -62%) scale(${markerScale})` }}>
                  {site && (
                    <span className={`site-marker site-${site.type} ${isCleared ? 'cleared' : ''} ${isBoundWaystone(t.id) ? 'bound' : ''}`}>
                      <Icon name={site.type} size={site.type === 'town' ? 14 : 12} strokeWidth={2} />
                      {isCleared && site.type !== 'town' && <span className="marker-cleared">✓</span>}
                    </span>
                  )}
                  {questTitles && (
                    <span className="iso-badge badge-quest" title={questTitles.join(' · ')}>
                      <Icon name="scroll" size={10} strokeWidth={2.4} />
                    </span>
                  )}
                  {isMain && (
                    <span className="iso-badge badge-main" title={`Main quest: ${mqInfo.title} — ${mqInfo.objective}`}>
                      <Icon name="crown" size={10} strokeWidth={2.4} />
                    </span>
                  )}
                  {ep && (
                    <span className="iso-badge badge-epilogue" title={ep.label}>
                      <Icon name="crown" size={10} strokeWidth={2.4} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="iso-layer iso-pawn-layer" aria-hidden="true">
            <div className="pawn-wrap" style={{ left: pawn.x, top: pawn.y }}>
              <div className="pawn-scale" style={{ transform: `scale(${pawnScale})` }}>
                <span className="pawn-ring" />
                <span className="pawn-shadow" />
                <span className="pawn">
                  <span className="pawn-head"><Icon name={classIcon} size={11} strokeWidth={2.4} /></span>
                  <span className="pawn-body" />
                  <span className="pawn-base" />
                </span>
              </div>
            </div>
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
  );
}
