import { Clock, Eye, Footprints, Hourglass, ScrollText, Tent } from 'lucide-react';
import { useState } from 'react';
import Icon from './Icon';
import { BIOME_INFO, DANGER_LABELS, formatClock, regionOf, timePhase, weatherDef } from '../game/world';
import { ENEMIES } from '../game/enemies';
import { ITEMS } from '../game/items';
import type { Dispatch } from 'react';
import { WAYSTONE_TRAVEL_HOURS, type GameAction } from '../game/engine';
import { mainQuestInfo } from '../game/mainQuest';
import { epilogueInfo } from '../game/epilogue';
import EpilogueGoals from './EpilogueGoals';
import type { GameState, SiteType } from '../game/types';

const SITE_ICONS: Record<SiteType, string> = {
  town: 'town', ruin: 'ruin', lair: 'lair', shrine: 'shrine', grove: 'grove', tower: 'tower', mine: 'mine', waystone: 'waystone',
};
const SITE_LABELS: Record<SiteType, string> = {
  town: 'Town', ruin: 'Ruin', lair: 'Lair', shrine: 'Shrine', grove: 'Grove', tower: 'Tower', mine: 'Mine', waystone: 'Waystone',
};

const SITE_VERBS: Record<string, string> = {
  ruin: 'Explore the ruin', lair: 'Delve into the lair', shrine: 'Approach the shrine', grove: 'Enter the grove', tower: 'Enter the tower', mine: 'Search the mine', waystone: 'Approach the waystone',
};

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  onOpenTown: () => void;
}

export default function LocationPanel({ state, dispatch, onOpenTown }: Props) {
  const { world, tileId, player, cleared, waystones } = state;
  const tile = world.tiles[tileId];
  const site = tile.site;
  const region = regionOf(world, tileId);
  const biome = BIOME_INFO[tile.biome];
  const weather = weatherDef(state.weather);
  const isCleared = !!cleared[String(tileId)];
  const isTown = site?.type === 'town';
  const town = site?.town;
  const siteJobs = state.quests.filter((q) => !q.objectiveMet && q.targetTileId === tileId);
  const canAffordCamp = player.rations > 0;
  const locked = !!state.pendingBoonChoices || state.pendingLevelUps > 0;
  const boundHere = site?.type === 'waystone' && waystones.includes(tileId);
  const boundWaystones = waystones.filter((id) => id !== tileId && world.tiles[id]?.site?.type === 'waystone');

  const mqInfo = mainQuestInfo(state);
  const atStorySite = tileId === state.mainQuest.spireTileId || tileId === state.mainQuest.throneTileId;
  const storyReady = (tileId === state.mainQuest.spireTileId && state.mainQuest.stage === 1) || (tileId === state.mainQuest.throneTileId && state.mainQuest.stage === 2);
  const canTalkSteward = mqInfo.stage === 0 && tileId === world.startTile && isTown;
  const showMainQuest = mqInfo.stage < 3 || !state.mainQuest.endingSeen;
  const epInfo = epilogueInfo(state);
  const showEpilogue = state.mainQuest.stage >= 3;
  const echoReady = showEpilogue && !!site && (
    (tileId === state.mainQuest.spireTileId && !state.epilogue.spireCleared) ||
    (tileId === state.mainQuest.throneTileId && !state.epilogue.throneCleared)
  );
  const baseExploreLabel = site && !isTown && !isCleared ? `${SITE_VERBS[site.type]}${site.type === 'lair' || site.type === 'tower' || site.type === 'mine' ? '' : `: ${site.name}`}` : 'Search the Area';
  const exploreLabel = (storyReady || echoReady) && site ? `Enter ${site.name}` : atStorySite && site && !isCleared ? `Approach ${site.name}` : baseExploreLabel;

  const [tab, setTab] = useState<'here' | 'quests' | 'road'>('here');

  return (
    <aside className="location-panel">
      <div className="location-head">
        <div className="location-region">
          <span className="region-dot" />
          {region.name}
          <span className="location-weather"><Icon name={weather.icon} size={14} /> {weather.name}</span>
        </div>
        <h2 className="location-title">{tile.name}</h2>
        {site && <div className="location-site-line"><Icon name={SITE_ICONS[site.type]} size={15} /> {site.name} <span>· {SITE_LABELS[site.type]}</span></div>}
        <div className="location-tags">
          <span className="tag"><Icon name={biome.icon} size={13} /> {biome.name}</span>
          <span className={`tag danger-${tile.danger}`}>
            <span className="danger-pips" aria-hidden="true">{Array.from({ length: 5 }).map((_, i) => <i key={i} className={i < tile.danger ? 'on' : ''} />)}</span>
            {DANGER_LABELS[tile.danger]}
          </span>
          <span className="tag"><Icon name="compass" size={13} /> {region.name}</span>
        </div>
      </div>

      <div className="location-body">
        <nav className="loc-tabs" aria-label="Location details">
          <button className={`loc-tab ${tab === 'here' ? 'active' : ''}`} onClick={() => setTab('here')}>Here</button>
          <button className={`loc-tab ${tab === 'quests' ? 'active' : ''}`} onClick={() => setTab('quests')}>Quests{(showMainQuest || showEpilogue || siteJobs.length > 0) ? ' •' : ''}</button>
          <button className={`loc-tab ${tab === 'road' ? 'active' : ''}`} onClick={() => setTab('road')}>Road</button>
        </nav>

        {tab === 'here' && (
          <>
            {isTown && town && site ? (
              <>
                <p className="location-lead">{site.desc}</p>
                <div className="town-teaser">
                  <div><span>Steward</span><strong>{town.steward}</strong></div>
                  <div><span>Tavern</span><strong>{town.tavern}</strong></div>
                  <p>“{town.tavernDesc}”</p>
                </div>
                <p className="location-copy">{region.subtitle} {region.desc}</p>
              </>
            ) : site && !isCleared ? (
              <>
                <div className="location-lead-callout">
                  <span className="callout-kicker">{SITE_LABELS[site.type]} <em>· suggested level {site.level}</em></span>
                  <p>{site.desc}</p>
                </div>
                <p className="location-copy">{biome.description}</p>
              </>
            ) : site && isCleared ? (
              <>
                <div className="cleared-banner">
                  <Icon name="check" size={15} /> {boundHere ? 'This waystone is bound to you.' : `You have dealt with ${site.name}.`}
                </div>
                <p className="location-copy">{biome.description} The wilds around you still hold small surprises for those who look.</p>
              </>
            ) : (
              <>
                <p className="location-copy">{biome.description}</p>
                <p className="location-copy dim">No landmark is marked here. {region.subtitle}</p>
              </>
            )}

            <div className="location-actions">
              {isTown ? (
                <>
                  <button className="btn btn-primary btn-block btn-lg" onClick={onOpenTown} disabled={locked}>
                    <Icon name="town" size={18} /> Enter {site?.name} — Market, Inn &amp; Rumor Board
                  </button>
                  <div className="location-action-row">
                    <button className="btn btn-secondary" onClick={() => dispatch({ type: 'SEARCH' })} disabled={locked}>
                      <Eye size={16} /> Scout the Outskirts <span className="btn-meta">2 h</span>
                    </button>
                    <button className="btn btn-secondary" onClick={() => dispatch({ type: 'CAMP' })} disabled={locked || !canAffordCamp} title={!canAffordCamp ? 'You have no rations' : 'Rest in the wild'}>
                      <Tent size={16} /> Make Camp <span className="btn-meta">1 ration</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button className="btn btn-primary btn-block btn-lg" onClick={() => dispatch({ type: 'SEARCH' })} disabled={locked}>
                    {site && !isCleared ? <Icon name={SITE_ICONS[site.type]} size={18} /> : <Eye size={18} />}
                    {exploreLabel}
                    <span className="btn-meta inside">2 h</span>
                  </button>
                  <div className="location-action-row">
                    <button className="btn btn-secondary" onClick={() => dispatch({ type: 'CAMP' })} disabled={locked || !canAffordCamp} title={!canAffordCamp ? 'You have no rations' : 'Rest by a fire'}>
                      <Tent size={16} /> Make Camp <span className="btn-meta">1 ration</span>
                    </button>
                  </div>
                </>
              )}
              <p className="location-hint">
                {site && !isCleared && !isTown
                  ? `${SITE_LABELS[site.type]} country is rated for level ${site.level} heroes. You can still try your luck.`
                  : 'Travel costs 2 hours per step. Select any land tile on the map to begin.'}
              </p>
            </div>
          </>
        )}

        {tab === 'quests' && (
          <>
            {showMainQuest && (
              <div className={`main-quest-box ${canTalkSteward || storyReady ? 'ready' : ''}`}>
                <div className="panel-mini-title"><Icon name="crown" size={14} /> Main Quest · {mqInfo.chapter} <span className="mq-step">{mqInfo.stepLabel}</span></div>
                <strong>{mqInfo.title}</strong>
                <p>{mqInfo.objective}</p>
                {!mqInfo.complete && mqInfo.targetTileId !== null && tileId !== mqInfo.targetTileId && (
                  <span className="main-quest-target"><Icon name="map" size={13} /> Target: {mqInfo.targetName}</span>
                )}
                {canTalkSteward && (
                  <button className="btn btn-primary btn-sm" disabled={locked} onClick={() => dispatch({ type: 'MAIN_TALK' })}>
                    <Icon name="scroll" size={15} /> Ask Steward {town?.steward ?? 'Marda Thorne'} about the crown
                  </button>
                )}
                {storyReady && site && (
                  <span className="main-quest-target warn"><Icon name="swords" size={13} /> Boss battle · suggested level {site.level}{tileId === state.mainQuest.throneTileId ? ' · the final fight' : ''}</span>
                )}
                {atStorySite && !isCleared && !storyReady && (
                  <span className="main-quest-target warn"><Icon name="lock" size={13} /> {mqInfo.stage < 1 ? 'Ask Marda Thorne in Hearthglen first.' : 'Defeat the Ashen Hierophant first.'}</span>
                )}
              </div>
            )}

            {showEpilogue && (
              <div className={`main-quest-box epilogue-box ${epInfo.complete && !epInfo.crownClaimed ? 'ready' : ''}`}>
                <div className="panel-mini-title"><Icon name="crown" size={14} /> Epilogue · The Crown's Vigil <span className="mq-step">{epInfo.doneCount} of {epInfo.total} done</span></div>
                <strong>{epInfo.crownClaimed ? 'The Crown Rests' : epInfo.complete ? 'All Deeds Done' : 'The Realm Still Needs You'}</strong>
                <p>
                  {epInfo.crownClaimed
                    ? 'The crown you reforged sits where it belongs, and the roads are quiet.'
                    : epInfo.complete
                      ? 'Two echoes silenced and three quarries brought down. The Reforged Crown is yours to claim.'
                      : 'The crown is whole, but old dangers still stir. Finish these five deeds to earn the Reforged Crown.'}
                </p>
                <EpilogueGoals state={state} dispatch={dispatch} />
                {echoReady && (
                  <span className="main-quest-target warn"><Icon name="swords" size={13} /> Echo battle · for a level 12 hero{tileId === state.mainQuest.throneTileId ? ' · you cannot flee this one' : ''}</span>
                )}
              </div>
            )}

            {siteJobs.length > 0 && (
              <div className="location-jobs">
                <div className="panel-mini-title"><ScrollText size={14} /> Work waiting here</div>
                {siteJobs.map((q) => {
                  if (q.kind === 'hunt') {
                    const def = q.enemyId ? ENEMIES[q.enemyId] : null;
                    return (
                      <div key={q.id} className="job-callout">
                        <div><strong>{q.title}</strong><span>Pick up the trail and finish the hunt. This is an elite fight.</span></div>
                        <button className="btn btn-primary btn-sm" disabled={locked} onClick={() => dispatch({ type: 'TRACK_HUNT', questId: q.id })}><Footprints size={15} /> Track {def?.name ?? 'Quarry'}</button>
                      </div>
                    );
                  }
                  if (q.kind === 'relic' && q.relicItemId) {
                    return (
                      <div key={q.id} className="job-callout">
                        <div><strong>{q.title}</strong><span>Search this area for the {ITEMS[q.relicItemId]?.name}. Something may be guarding it.</span></div>
                        <button className="btn btn-primary btn-sm" disabled={locked} onClick={() => dispatch({ type: 'RECOVER_RELIC', questId: q.id })}><Eye size={15} /> Recover the {ITEMS[q.relicItemId]?.name}</button>
                      </div>
                    );
                  }
                  return (
                    <div key={q.id} className="job-callout">
                      <div><strong>{q.title}</strong><span>{site && !isCleared ? `Clear ${site.name} to finish this job.` : 'This job is ready to claim in your Journal.'}</span></div>
                    </div>
                  );
                })}
              </div>
            )}

            {!showMainQuest && !showEpilogue && siteJobs.length === 0 && (
              <p className="location-copy dim">No quests or jobs wait here. Check the Rumor Board in town.</p>
            )}
          </>
        )}

        {tab === 'road' && (
          <>
            {boundHere && (
              <div className="waystone-net">
                <div className="panel-mini-title"><Icon name="waystone" size={14} /> The Waystone Road</div>
                {boundWaystones.length > 0 ? (
                  <>
                    <p className="waystone-net-copy">Step from this stone to another bound waystone. The crossing takes {WAYSTONE_TRAVEL_HOURS} hours, and no road ambush can follow you.</p>
                    <div className="waystone-dest-list">
                      {boundWaystones.map((id) => {
                        const dest = world.tiles[id];
                        const name = dest.site?.name ?? dest.name;
                        return (
                          <button key={id} className="btn btn-secondary waystone-dest" disabled={locked} onClick={() => dispatch({ type: 'FAST_TRAVEL', tileId: id })} aria-label={`Fast travel to ${name}`}>
                            <Icon name="waystone" size={16} />
                            <span className="waystone-dest-text">
                              <strong>{name}</strong>
                              <em>{dest.name} · {regionOf(world, id).name}</em>
                            </span>
                            <span className="btn-meta">{WAYSTONE_TRAVEL_HOURS} h</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="waystone-net-copy">This stone is bound to you. Bind one more waystone and you can step between them.</p>
                )}
              </div>
            )}

            <div className="location-meta-grid">
              <div><Hourglass size={14} /><span>Day {state.day}</span><strong>{formatClock(state.hour)} · {timePhase(state.hour)}</strong></div>
              <div><Clock size={14} /><span>Weather</span><strong>{weather.name}</strong></div>
              <div><Footprints size={14} /><span>Sanctuary</span><strong>{world.tiles[state.sanctuaryTileId].site?.name ?? world.tiles[state.sanctuaryTileId].name}</strong></div>
            </div>

            <div className="region-note">
              <span>{region.name}</span>
              <p>{region.desc}</p>
            </div>

            {state.journal.length > 0 && (
              <div className="location-recent">
                <div className="panel-mini-title"><ScrollText size={14} /> From your chronicle</div>
                {state.journal.slice(-2).reverse().map((j, i) => (
                  <div key={i} className="recent-entry"><span>Day {j.day}</span><p>{j.text}</p></div>
                ))}
              </div>
            )}

            {!boundHere && state.journal.length === 0 && (
              <p className="location-copy dim">Bind a waystone to unlock fast travel between stones.</p>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
