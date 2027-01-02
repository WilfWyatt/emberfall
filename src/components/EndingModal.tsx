import type { Dispatch } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import Icon from './Icon';
import JourneySummary from './JourneySummary';
import { useDialogFocus } from './useDialogFocus';
import { saveGame, type GameAction } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  onExit: () => void;
}

export default function EndingModal({ state, dispatch, onExit }: Props) {
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const p = state.player;
  const stats = state.stats;

  const handleExit = () => {
    // Mark the ending as seen before leaving, so Continue does not replay it.
    saveGame({ ...state, notice: null, mainQuest: { ...state.mainQuest, endingSeen: true } });
    onExit();
  };

  return (
    <div className="modal-overlay ending-overlay">
      <div ref={dialogRef} tabIndex={-1} className="modal ending-modal" role="dialog" aria-modal="true" aria-label="Ending: The Crown Reforged">
        <div className="ending-crest"><Icon name="crown" size={36} strokeWidth={2} /></div>
        <div className="ending-kicker">THE SUNDERED CROWN · EPILOGUE</div>
        <h2>The Crown Reforged</h2>
        <p className="ending-lead">
          The Ashen Hierophant is ash on the wind. The Hollow King sits no longer on his broken throne.
          In your hands, the Ember Shard and the Hollow Shard burn as one.
        </p>
        <p className="ending-text">
          You carry the whole crown through the gates of Hearthglen. You do not set it on your own head.
          You lay it on the hearth of the Gilded Stag, where every road begins, and let the realm decide what it will become.
          {' '}{p.name}, the road that began at that hearth has come full circle.
        </p>

        <div className="ending-stats stat-tile-grid">
          <div><span>Days Travelled</span><strong>{state.day}</strong></div>
          <div><span>Level</span><strong>{p.level}</strong></div>
          <div><span>Battles Won</span><strong>{stats.battlesWon}</strong></div>
          <div><span>Foes Slain</span><strong>{stats.enemiesSlain}</strong></div>
          <div><span>Sites Cleared</span><strong>{stats.sitesCleared}</strong></div>
          <div><span>Jobs Completed</span><strong>{stats.questsCompleted}</strong></div>
          <div><span>Gold Earned</span><strong>{stats.goldEarned}</strong></div>
          <div><span>Times Fallen</span><strong>{stats.deaths}</strong></div>
        </div>

        <JourneySummary state={state} kind="ending" />

        <p className="ending-foot">The realm is yours to walk. Old roads, side jobs and unopened ruins remain.</p>
        <p className="ending-next">
          <Icon name="crown" size={14} />
          <span><strong>Epilogue · The Crown's Vigil:</strong> face the echoes at both story sites, and take three Crown's Hunts from the Hearthglen board. Finish all five to earn the Reforged Crown.</span>
        </p>

        <div className="ending-actions">
          <button className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'ACK_ENDING' })}>
            Keep Exploring <ArrowRight size={18} />
          </button>
          <button className="btn btn-secondary btn-lg" onClick={handleExit}>
            <RotateCcw size={16} /> Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}
