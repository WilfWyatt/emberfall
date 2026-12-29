import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Footprints, Info, Sparkles, X } from 'lucide-react';
import Icon from './Icon';
import { BIOME_INFO, DANGER_LABELS, findPath } from '../game/world';
import { WAYSTONE_TRAVEL_HOURS } from '../game/engine';
import { mainQuestInfo } from '../game/mainQuest';
import { epiloguePins } from '../game/epilogue';
import type { GameState, SiteType } from '../game/types';

const SITE_ICONS: Record<SiteType, string> = {
  town: 'town', ruin: 'ruin', lair: 'lair', shrine: 'shrine', grove: 'grove', tower: 'tower', mine: 'mine', waystone: 'waystone',
};
const SITE_LABELS: Record<SiteType, string> = {
  town: 'Town', ruin: 'Ruin', lair: 'Lair', shrine: 'Shrine', grove: 'Grove', tower: 'Tower', mine: 'Mine', waystone: 'Waystone',
};

interface Props {
  state: GameState;
  onTravel: (tileId: number) => void;
  onFastTravel: (tileId: number) => void;
}

export default function WorldMap({ state, onTravel, onFastTravel }: Props) {
  const { world, tileId, discovered, cleared, quests, player, waystones } = state;
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [showLegend, setShowLegend] = useState(false);

  useEffect(() => {
    setSelected(null);
  }, [tileId]);

  const route = useMemo(() => (selected === null ? [] : findPath(world, tileId, selected)), [world, tileId, selected]);
  const routeSet = useMemo(() => new Set(route), [route]);
  const current = world.tiles[tileId];
  const selectedTile = selected === null ? null : world.tiles[selected];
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

  const questTiles = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const q of quests) {
      if (q.objectiveMet) continue;
      const arr = map.get(q.targetTileId) ?? [];
      arr.push(q.title);
      map.set(q.targetTileId, arr);
    }
    return map;
  }, [quests]);

  const hovering = hovered !== null && hovered !== selected ? world.tiles[hovered] : null;

  return (
    <div className="map-card">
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
                  onClick={() => setSelected(t.id)}
                  onMouseEnter={() => setHovered(t.id)}
                  onFocus={() => setHovered(t.id)}
                  aria-label={`${t.name}, ${BIOME_INFO[t.biome].name}${t.site ? `, ${SITE_LABELS[t.site.type]} ${t.site.name}` : ''}`}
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
              if (!t.site) return null;
              const isCleared = !!cleared[String(t.id)];
              return (
                <div
                  key={`m-${t.id}`}
                  className={`map-marker site-marker site-${t.site.type} ${isCleared ? 'cleared' : ''} ${isBoundWaystone(t.id) ? 'bound' : ''}`}
                  style={{ left: `${((t.x + 0.5) / world.width) * 100}%`, top: `${((t.y + 0.5) / world.height) * 100}%` }}
                >
                  <Icon name={SITE_ICONS[t.site.type]} size={t.site.type === 'town' ? 14 : 12} strokeWidth={2} />
                  {isCleared && t.site.type !== 'town' && <span className="marker-cleared">✓</span>}
                </div>
              );
            })}

            {Array.from(questTiles.entries()).map(([tid, titles]) => {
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

            {mainTargetTile && mainTarget !== null && (
              <div
                key={`main-${mainTarget}`}
                className="map-marker main-pin"
                style={{ left: `${((mainTargetTile.x + 0.18) / world.width) * 100}%`, top: `${((mainTargetTile.y + 0.18) / world.height) * 100}%` }}
                title={`Main quest: ${mqInfo.title} — ${mqInfo.objective}`}
              >
                <Icon name="crown" size={11} strokeWidth={2.4} />
              </div>
            )}

            {epPins.map((p) => {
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
              <span className="player-pin"><Icon name={player.classId === 'warrior' ? 'sword' : player.classId === 'rogue' ? 'dagger' : player.classId === 'mage' ? 'staff' : player.classId === 'ranger' ? 'bow' : 'sun'} size={13} strokeWidth={2.2} /></span>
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

      <div className={`map-info-strip ${selectedTile ? 'has-selection' : ''}`}>
        {selectedTile ? (
          <>
            <div className="map-info-main">
              <span className={`map-info-site-icon site-${selectedTile.site?.type ?? 'wild'}`}>
                <Icon name={selectedTile.site ? SITE_ICONS[selectedTile.site.type] : BIOME_INFO[selectedTile.biome].icon} size={18} />
              </span>
              <div>
                <div className="map-info-title">
                  {selectedTile.name}
                  {selectedTile.id === tileId && <em>You are here</em>}
                  {selectedTile.id === mainTarget && <em className="main-quest-tag">Main quest</em>}
                  {selectedTile.id !== mainTarget && epPin && <em className="main-quest-tag epilogue-tag">Epilogue</em>}
                </div>
                <div className="map-info-sub">
                  {BIOME_INFO[selectedTile.biome].name}
                  {selectedTile.site ? ` · ${selectedTile.site.name}` : ' · Open country'}
                  {isBoundWaystone(selectedTile.id) ? ' · Bound to you' : ''}
                  {selectedTile.biome !== 'water' ? ` · Danger: ${DANGER_LABELS[selectedTile.danger]}` : ''}
                </div>
              </div>
            </div>
            <div className="map-info-route">
              {selectedTile.biome === 'water'
                ? 'Open water. There is no road across it.'
                : selectedTile.id === tileId
                  ? 'This is where your road currently stands.'
                  : canTravel
                    ? `${selectedTile.id === mainTarget ? `Main quest: ${mqInfo.title}. ` : epPin ? `${epPin.label}. ` : ''}${atBoundWaystone && isBoundWaystone(selectedTile.id)
                      ? `Bound waystone. Step through the stone for ${WAYSTONE_TRAVEL_HOURS} hours, or walk it in ${stepCount} step${stepCount === 1 ? '' : 's'}.`
                      : `${stepCount} step${stepCount === 1 ? '' : 's'} · about ${stepCount * 2} hours on foot. Road encounters possible.`}`
                    : 'No passable road leads there from here.'}
            </div>
            <div className="map-info-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)} aria-label="Clear selected tile"><X size={15} /></button>
              {canFastTravel && (
                <button className="btn btn-secondary" onClick={() => { if (selectedTile) { onFastTravel(selectedTile.id); setSelected(null); } }} title="Step between bound waystones with no road encounters.">
                  <Sparkles size={16} /> Step Through · {WAYSTONE_TRAVEL_HOURS} h
                </button>
              )}
              <button className="btn btn-primary" disabled={!canTravel} onClick={() => { if (selectedTile && canTravel) { onTravel(selectedTile.id); setSelected(null); } }}>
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

      <button className="legend-toggle" onClick={() => setShowLegend((v) => !v)}>{showLegend ? 'Hide legend' : 'Show legend'}</button>
      {showLegend && (
      <div className="map-legend">
        <div className="legend-row">
          <span className="legend-title">Terrain</span>
          {(['plains', 'meadow', 'forest', 'pine', 'hills', 'mountain', 'marsh', 'desert', 'tundra', 'water'] as const).map((b) => (
            <span key={b} className="legend-item"><i className={`legend-swatch biome-${b}`} /> {BIOME_INFO[b].name}</span>
          ))}
        </div>
        <div className="legend-row">
          <span className="legend-title">Landmarks</span>
          {(Object.keys(SITE_ICONS) as SiteType[]).map((s) => (
            <span key={s} className="legend-item"><Icon name={SITE_ICONS[s]} size={13} /> {SITE_LABELS[s]}</span>
          ))}
          <span className="legend-item legend-cleared"><span className="legend-check">✓</span> Cleared</span>
          <span className="legend-item"><span className="legend-main"><Icon name="crown" size={10} /></span> Main quest</span>
          <span className="legend-item"><span className="legend-epilogue"><Icon name="crown" size={10} /></span> Epilogue</span>
          <span className="legend-item"><span className="legend-quest"><Icon name="scroll" size={10} /></span> Active job</span>
        </div>
      </div>
      )}
    </div>
  );
}
