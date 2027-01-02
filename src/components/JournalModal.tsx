import { useEffect, useState, type Dispatch } from 'react';
import { BookOpen, Check, Coins, MapPin, ScrollText, Star, X } from 'lucide-react';
import Icon from './Icon';
import { useDialogFocus } from './useDialogFocus';
import { ENEMIES } from '../game/enemies';
import { ITEMS } from '../game/items';
import { questLabel, questTargetHint } from '../game/quests';
import { mainQuestInfo } from '../game/mainQuest';
import { epilogueInfo } from '../game/epilogue';
import EpilogueGoals from './EpilogueGoals';
import type { GameAction } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  onClose: () => void;
}

type JournalTab = 'quests' | 'chronicle';

const JOURNAL_ICONS: Record<string, string> = { travel: 'footprints', battle: 'swords', quest: 'scroll', discovery: 'map', story: 'book' };

export default function JournalModal({ state, dispatch, onClose }: Props) {
  const [tab, setTab] = useState<JournalTab>('quests');
  const active = state.quests.filter((q) => !q.claimed);
  const done = state.quests.filter((q) => q.claimed);
  const claimableCount = active.filter((q) => q.objectiveMet).length;
  const mqInfo = mainQuestInfo(state);
  const epInfo = epilogueInfo(state);
  const dialogRef = useDialogFocus<HTMLDivElement>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const questCard = (q: GameState['quests'][number]) => {
    const details: string[] = [];
    if (q.kind === 'hunt' && q.enemyId && ENEMIES[q.enemyId]) details.push(`Quarry: ${ENEMIES[q.enemyId].name}`);
    if (q.kind === 'relic' && q.relicItemId && ITEMS[q.relicItemId]) details.push(`Relic: ${ITEMS[q.relicItemId].name}`);
    if (q.kind === 'purge' && q.siteName) details.push(`Place: ${q.siteName}`);
    const doneState = q.claimed ? 'claimed' : q.objectiveMet ? 'ready' : 'active';
    return (
      <article key={q.id} className={`journal-quest ${doneState}`}>
        <div className="journal-quest-top">
          <span className={`quest-kind kind-${q.epilogue ? 'main' : q.kind}`}>{questLabel(q)}</span>
          <span className={`quest-state ${doneState}`}>{q.claimed ? 'Completed' : q.objectiveMet ? 'Ready to claim' : 'In progress'}</span>
        </div>
        <h4>{q.title}</h4>
        <p className="journal-quest-desc">{q.description}</p>
        <div className="journal-quest-meta">
          <span><Icon name="compass" size={13} /> Target: {q.targetName} {details.length > 0 && `· ${details.join(' · ')}`}</span>
          <span>Posted by {q.giver}</span>
          {!q.objectiveMet && !q.claimed && <span className="quest-hint"><MapPin size={13} /> {questTargetHint(q, state.tileId)}</span>}
        </div>
        <div className="journal-quest-foot">
          <div className="quest-rewards">
            {q.rewardGold > 0 && <span><Coins size={13} /> {q.rewardGold} gold</span>}
            <span><Star size={13} /> {q.rewardXp} XP</span>
            {q.rewardItem && ITEMS[q.rewardItem] && <span><Icon name={ITEMS[q.rewardItem].icon} size={13} /> {ITEMS[q.rewardItem].name}</span>}
          </div>
          {q.objectiveMet && !q.claimed && (
            <button className="btn btn-primary btn-sm" onClick={() => dispatch({ type: 'CLAIM_QUEST', questId: q.id })}><Check size={15} /> Claim Reward</button>
          )}
          {q.claimed && <span className="claimed-stamp"><Check size={13} /> Reward paid</span>}
        </div>
      </article>
    );
  };

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} className="modal sheet-modal journal-modal" role="dialog" aria-modal="true" aria-label="Journal">
        <header className="modal-head sheet-head">
          <div className="sheet-crest journal"><BookOpen size={28} /></div>
          <div className="modal-title-block">
            <div className="modal-kicker">THE WAYFARER'S RECORD</div>
            <h2>Journal</h2>
            <p>Jobs taken, roads walked, and the things that happened along the way.</p>
          </div>
          <button className="icon-btn modal-close" onClick={onClose} aria-label="Close journal"><X size={20} /></button>
        </header>

        <nav className="journal-tabs">
          <button className={tab === 'quests' ? 'active' : ''} onClick={() => setTab('quests')}>
            <ScrollText size={16} /> Jobs {active.length > 0 && <span className="tab-badge">{active.length}</span>}
          </button>
          <button className={tab === 'chronicle' ? 'active' : ''} onClick={() => setTab('chronicle')}>
            <BookOpen size={16} /> Chronicle <span className="tab-count">{state.journal.length}</span>
          </button>
        </nav>

        <div className="sheet-body journal-body">
          {tab === 'quests' && (
            <>
              <section className={`main-quest-card ${mqInfo.complete ? 'complete' : ''}`} aria-label="Main quest">
                <div className="main-quest-card-top">
                  <span className="quest-kind kind-main"><Icon name="crown" size={12} /> Main Quest</span>
                  <span className={`quest-state ${mqInfo.complete ? 'claimed' : 'ready'}`}>{mqInfo.stepLabel}</span>
                </div>
                <div className="main-quest-card-title">
                  <span className="main-quest-num">{mqInfo.chapter}</span>
                  <h4>{mqInfo.title}</h4>
                </div>
                <p className="main-quest-card-desc">{mqInfo.description}</p>
                <div className="main-quest-card-objective">
                  <MapPin size={14} />
                  <span>{mqInfo.objective}</span>
                </div>
                {!mqInfo.complete && mqInfo.targetTileId !== null && (
                  <div className="main-quest-card-target">
                    <Icon name="compass" size={13} /> Target: {mqInfo.targetName}{mqInfo.targetTileId === state.tileId ? ' · You are here' : ''}
                  </div>
                )}
                {mqInfo.complete && <span className="claimed-stamp"><Check size={13} /> Crown reforged</span>}
              </section>

              {epInfo.active && (
                <section className={`main-quest-card epilogue-card ${epInfo.complete ? 'complete' : ''}`} aria-label="Epilogue">
                  <div className="main-quest-card-top">
                    <span className="quest-kind kind-main"><Icon name="crown" size={12} /> Epilogue</span>
                    <span className={`quest-state ${epInfo.complete ? 'claimed' : 'ready'}`}>{epInfo.doneCount} of {epInfo.total} done</span>
                  </div>
                  <div className="main-quest-card-title">
                    <span className="main-quest-num">AFTER THE ENDING</span>
                    <h4>The Crown's Vigil</h4>
                  </div>
                  <p className="main-quest-card-desc">Old dangers still stir now that the crown is whole. Silence the two echoes at the story sites, and take Marda Thorne's three Crown's Hunts from the Hearthglen board. Finish all five to earn the Reforged Crown.</p>
                  <EpilogueGoals state={state} dispatch={dispatch} />
                </section>
              )}

              <div className="journal-summary">
                <span><strong>{active.length}</strong> open job{active.length === 1 ? '' : 's'}</span>
                <span><strong>{claimableCount}</strong> ready to claim</span>
                <span><strong>{done.length}</strong> completed</span>
                <span><strong>{state.stats.questsCompleted}</strong> paid out</span>
              </div>
              {active.length === 0 && done.length === 0 && (
                <div className="empty-note big">
                  <ScrollText size={26} />
                  <strong>No jobs yet.</strong>
                  <p>Every town keeps a rumor board. Read the notices, accept work, and the job will appear here with its target marked on your map.</p>
                </div>
              )}
              {active.length > 0 && <div className="journal-quest-list">{active.map(questCard)}</div>}
              {done.length > 0 && (
                <>
                  <h3 className="sheet-heading journal-sub">Completed Jobs</h3>
                  <div className="journal-quest-list">{done.map(questCard)}</div>
                </>
              )}
              <p className="sheet-foot-note">Finished a job? Claim its reward here or straight from the road. The coin is paid wherever you are.</p>
            </>
          )}

          {tab === 'chronicle' && (
            <>
              {state.journal.length === 0 ? (
                <div className="empty-note big"><BookOpen size={26} /><strong>Your chronicle is blank.</strong><p>Travel, search, fight and bargain — the page fills itself as you go.</p></div>
              ) : (
                <div className="chronicle-list">
                  {state.journal.slice().reverse().map((entry, i) => (
                    <div key={`${entry.day}-${i}-${entry.kind}`} className={`chronicle-entry kind-${entry.kind}`}>
                      <div className="chronicle-marker"><Icon name={JOURNAL_ICONS[entry.kind] ?? 'book'} size={15} /></div>
                      <div>
                        <span className="chronicle-day">Day {entry.day}</span>
                        <p>{entry.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
