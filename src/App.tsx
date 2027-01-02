import { useEffect, useReducer, useState } from 'react';
import { Backpack, BookOpen, Coins, Heart, Menu as MenuIcon, Shield, Sparkles, User } from 'lucide-react';
import BattleScreen from './components/BattleScreen';
import CharacterModal from './components/CharacterModal';
import CreationScreen from './components/CreationScreen';
import EndingModal from './components/EndingModal';
import EventModal from './components/EventModal';
import Icon from './components/Icon';
import InventoryModal from './components/InventoryModal';
import JournalModal from './components/JournalModal';
import LevelUpModal from './components/LevelUpModal';
import LocationPanel from './components/LocationPanel';
import MapOverlay from './components/MapOverlay';
import MenuModal from './components/MenuModal';
import TitleScreen, { type SaveSummary } from './components/TitleScreen';
import Toast from './components/Toast';
import TownModal from './components/TownModal';
import WorldMap from './components/WorldMap';
import { playSfx, setMusicMode } from './game/audio';
import { ANCESTRY_MAP, CLASS_MAP, LEVEL_CAP } from './game/data';
import { createNewGame, deleteSave, gameReducer, loadGame, saveGame } from './game/engine';
import { derivePlayer, xpProgress } from './game/rules';
import { companionById } from './game/companions';
import { formatClock, regionOf, timePhase, weatherDef } from './game/world';
import type { GameState } from './game/types';

type Route = 'title' | 'create' | 'game';
type PanelId = 'character' | 'inventory' | 'journal' | 'menu' | null;

function GameView({ initial, onExit, onRestored }: { initial: GameState; onExit: () => void; onRestored: (state: GameState) => void }) {
  const [state, dispatch] = useReducer(gameReducer, initial);
  const [townOpen, setTownOpen] = useState(false);
  const [panel, setPanel] = useState<PanelId>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [showBadges, setShowBadges] = useState<boolean>(() => {
    try { return localStorage.getItem('emberfall_show_badges') === '1'; } catch { return false; }
  });

  const noticeId = state.notice?.id ?? null;
  const eventId = state.event?.id ?? null;
  const battleId = state.battle?.id ?? null;
  const boonOpen = !!state.pendingBoonChoices;
  const endingOpen = state.mainQuest.stage >= 3 && !state.mainQuest.endingSeen;
  const inBattle = !!state.battle && state.battle.phase === 'active';

  // Battle music while blows are traded; road music everywhere else.
  useEffect(() => {
    setMusicMode(inBattle ? 'battle' : 'ambient');
  }, [inBattle]);

  // Autosave after every action.
  useEffect(() => {
    saveGame(state);
  }, [state]);

  // Notices fade on their own and give a short sound cue.
  useEffect(() => {
    if (noticeId === null) return;
    const tone = state.notice?.tone;
    if (tone === 'good') playSfx('coin');
    else if (tone === 'bad') playSfx('deny');
    const t = window.setTimeout(() => dispatch({ type: 'CLEAR_NOTICE' }), 3800);
    return () => window.clearTimeout(t);
  }, [noticeId]);

  // Travel closes local overlays, closes the full map and clears the map selection.
  useEffect(() => {
    setTownOpen(false);
    setPanel(null);
    setMapOpen(false);
    setSelectedTileId(null);
  }, [state.tileId]);

  // Encounters and battles close local overlays.
  useEffect(() => {
    if (eventId !== null || battleId !== null) {
      setTownOpen(false);
      setPanel(null);
      setMapOpen(false);
    }
  }, [eventId, battleId]);

  // Level-up choices and the ending take priority over local overlays.
  useEffect(() => {
    if (boonOpen || endingOpen) {
      setTownOpen(false);
      setPanel(null);
      setMapOpen(false);
    }
  }, [boonOpen, endingOpen]);

  // Keyboard shortcuts: C for character, I for pack, J for journal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      if (battleId !== null || eventId !== null || boonOpen || townOpen || endingOpen || mapOpen) return;
      const shortcut: Record<string, Exclude<PanelId, null>> = { c: 'character', i: 'inventory', j: 'journal' };
      const id = shortcut[e.key.toLowerCase()];
      if (!id) return;
      e.preventDefault();
      setPanel((current) => (current === id ? null : id));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [battleId, eventId, boonOpen, townOpen, endingOpen, mapOpen]);

  const player = state.player;
  const d = derivePlayer(player);
  const tile = state.world.tiles[state.tileId];
  const region = regionOf(state.world, state.tileId);
  const weather = weatherDef(state.weather);
  const xp = xpProgress(player);
  const atTown = tile.site?.type === 'town';

  if (state.battle) {
    return <BattleScreen state={state} dispatch={dispatch} />;
  }

  const openPanel = (id: Exclude<PanelId, null>) => {
    setTownOpen(false);
    setPanel(id);
  };
  const openTown = () => {
    setPanel(null);
    setTownOpen(true);
  };
  const openMap = () => {
    setTownOpen(false);
    setPanel(null);
    setMapOpen(true);
  };
  const handleTravel = (tileId: number) => {
    dispatch({ type: 'TRAVEL', tileId });
    setSelectedTileId(null);
  };
  const handleFastTravel = (tileId: number) => {
    dispatch({ type: 'FAST_TRAVEL', tileId });
    setSelectedTileId(null);
  };
  const handleDelete = () => {
    deleteSave();
    onExit();
  };

  return (
    <div className="game-shell">
      <header className="game-header">
        <div className="gh-brand">
          <span className="brand-sigil"><Sparkles size={15} /></span>
          <div className="gh-brand-text">
            <span className="gh-title">Emberfall</span>
            <span className="gh-place">{tile.site?.name ?? tile.name} · {region.name}</span>
          </div>
        </div>

        <div className="gh-vitals">
          <div className="vital hp">
            <div className="vital-top"><span><Heart size={13} /> HP</span><strong>{player.hp} / {d.maxHp}</strong></div>
            <div className="vital-bar"><span style={{ width: `${Math.max(0, Math.min(100, (player.hp / d.maxHp) * 100))}%` }} /></div>
          </div>
          <div className="vital res">
            <div className="vital-top"><span><Sparkles size={13} /> {d.resourceLabel}</span><strong>{player.resource} / {d.maxResource}</strong></div>
            <div className="vital-bar"><span style={{ width: `${Math.max(0, Math.min(100, (player.resource / d.maxResource) * 100))}%` }} /></div>
          </div>
          <div className="gh-badges">
            <span className="gh-badge level" title="Level and experience"><Shield size={13} /> Lv {player.level}{player.level < LEVEL_CAP && <em> · {xp.current}/{xp.needed} XP</em>}</span>
            {companionById(player.companionId) && <span className="gh-badge" title="Companion"><User size={13} /> {companionById(player.companionId)!.name}</span>}
            {showBadges && (
              <>
                <span className="gh-badge gold" title="Gold"><Coins size={13} /> {player.gold}</span>
                <span className="gh-badge" title="Rations"><Icon name="camp" size={13} /> {player.rations}</span>
                <span className="gh-badge time" title={weather.description}><Icon name={weather.icon} size={13} /> Day {state.day} · {formatClock(state.hour)} · {timePhase(state.hour)}</span>
              </>
            )}
            <button className="gh-badge gh-toggle" title={showBadges ? 'Hide details' : 'Show details'} onClick={() => { const next = !showBadges; setShowBadges(next); try { localStorage.setItem('emberfall_show_badges', next ? '1' : '0'); } catch {} }}>
              {showBadges ? 'Less' : 'More'}
            </button>
          </div>
        </div>

        <nav className="gh-nav" aria-label="Game menu">
          <button onClick={() => openPanel('character')} title="Character sheet (C)" aria-label="Character sheet" aria-keyshortcuts="C"><User size={17} /><span>Character</span></button>
          <button onClick={() => openPanel('inventory')} title="Pack and equipment (I)" aria-label="Pack and equipment" aria-keyshortcuts="I"><Backpack size={17} /><span>Pack</span></button>
          <button onClick={() => openPanel('journal')} title="Journal (J)" aria-label="Journal" aria-keyshortcuts="J"><BookOpen size={17} /><span>Journal</span></button>
          <button onClick={() => openPanel('menu')} title="Menu" aria-label="Menu"><MenuIcon size={17} /><span>Menu</span></button>
        </nav>
      </header>

      <main className="game-main">
        <section className="map-column" aria-label="World map">
          <WorldMap
            state={state}
            selected={selectedTileId}
            onSelect={setSelectedTileId}
            onTravel={handleTravel}
            onFastTravel={handleFastTravel}
            onOpenMap={openMap}
          />
        </section>
        <LocationPanel state={state} dispatch={dispatch} onOpenTown={openTown} />
      </main>

      {state.event && <EventModal state={state} dispatch={dispatch} />}
      {!state.event && boonOpen && <LevelUpModal state={state} dispatch={dispatch} />}
      {!state.event && !boonOpen && townOpen && atTown && (
        <TownModal state={state} dispatch={dispatch} onClose={() => setTownOpen(false)} />
      )}
      {!state.event && !boonOpen && panel === 'character' && (
        <CharacterModal state={state} dispatch={dispatch} onClose={() => setPanel(null)} />
      )}
      {!state.event && !boonOpen && panel === 'inventory' && (
        <InventoryModal state={state} dispatch={dispatch} onClose={() => setPanel(null)} />
      )}
      {!state.event && !boonOpen && panel === 'journal' && (
        <JournalModal state={state} dispatch={dispatch} onClose={() => setPanel(null)} />
      )}
      {!state.event && !boonOpen && panel === 'menu' && (
        <MenuModal state={state} onClose={() => setPanel(null)} onExit={onExit} onDelete={handleDelete} onRestored={onRestored} />
      )}
      {!state.event && !boonOpen && !endingOpen && mapOpen && (
        <MapOverlay
          state={state}
          selected={selectedTileId}
          onSelect={setSelectedTileId}
          onTravel={handleTravel}
          onFastTravel={handleFastTravel}
          onClose={() => setMapOpen(false)}
        />
      )}
      {!state.event && !boonOpen && endingOpen && (
        <EndingModal state={state} dispatch={dispatch} onExit={onExit} />
      )}

      {state.notice && <Toast key={state.notice.id} notice={state.notice} />}
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<Route>('title');
  const [initial, setInitial] = useState<GameState | null>(null);
  const [runKey, setRunKey] = useState(0);

  // The title and creation screens share the quiet road music.
  useEffect(() => {
    if (route !== 'game') setMusicMode('ambient');
  }, [route]);

  const startGame = (game: GameState) => {
    setInitial(game);
    setRunKey((k) => k + 1);
    setRoute('game');
  };
  const exitToTitle = () => {
    setInitial(null);
    setRoute('title');
  };
  const restoreJourney = (game: GameState) => {
    const restored: GameState = { ...game, notice: { id: Date.now(), text: `Backup restored. Welcome back, ${game.player.name}.`, tone: 'good' } };
    saveGame(restored);
    startGame(restored);
  };

  if (route === 'game' && initial) {
    return <GameView key={runKey} initial={initial} onExit={exitToTitle} onRestored={restoreJourney} />;
  }

  if (route === 'create') {
    return (
      <CreationScreen
        onBack={() => setRoute('title')}
        onStart={(player, seed, difficulty) => startGame(createNewGame(player, seed ?? undefined, difficulty))}
      />
    );
  }

  const saved = loadGame();
  const summary: SaveSummary | null = saved
    ? {
        name: saved.player.name,
        className: CLASS_MAP[saved.player.classId]?.name ?? saved.player.classId,
        ancestry: ANCESTRY_MAP[saved.player.ancestryId]?.name ?? saved.player.ancestryId,
        level: saved.player.level,
        day: saved.day,
        location: saved.world.tiles[saved.tileId]?.site?.name ?? saved.world.tiles[saved.tileId]?.name ?? 'the road',
      }
    : null;

  return (
    <TitleScreen
      hasSave={!!saved}
      summary={summary}
      onContinue={() => {
        const game = loadGame();
        if (game) startGame(game);
      }}
      onNew={() => setRoute('create')}
      onRestore={restoreJourney}
    />
  );
}
