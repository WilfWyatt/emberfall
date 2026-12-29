import { ArrowRight, Check, Sparkles, Zap } from 'lucide-react';
import type { Dispatch } from 'react';
import Icon from './Icon';
import { useDialogFocus } from './useDialogFocus';
import { ABILITIES, ANCESTRY_MAP, CLASS_MAP } from '../game/data';
import { derivePlayer } from '../game/rules';
import type { GameAction } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}

export default function LevelUpModal({ state, dispatch }: Props) {
  const choices = state.pendingBoonChoices;
  const dialogRef = useDialogFocus<HTMLDivElement>(!!choices);
  if (!choices) return null;
  const p = state.player;
  const newLevel = p.level - state.pendingLevelUps + 1;
  const cls = CLASS_MAP[p.classId];
  const anc = ANCESTRY_MAP[p.ancestryId];
  const d = derivePlayer(p);
  const unlocked = Object.values(ABILITIES).filter((a) => a.classId === p.classId && a.minLevel === newLevel);

  return (
    <div className="modal-overlay levelup-overlay">
      <div ref={dialogRef} tabIndex={-1} className="modal levelup-modal" role="dialog" aria-modal="true" aria-label={`Level ${newLevel}`}>
        <header className="levelup-head">
          <div className="levelup-rays" aria-hidden="true" />
          <div className="levelup-crest"><Zap size={30} /></div>
          <div className="modal-kicker">THE ROAD SHAPES YOU</div>
          <h2>Level {newLevel}</h2>
          <p>{p.name} the {anc.name} {cls.title} grows stronger. HP rises, your proficiency keeps pace, and {cls.resource.label.toLowerCase()} runs deeper.</p>
          <div className="levelup-pills">
            <span>HP {d.maxHp}</span>
            <span>{d.resourceLabel} {d.maxResource}</span>
            <span>Proficiency +{d.prof}</span>
            {state.pendingLevelUps > 1 && <span className="more-levels">{state.pendingLevelUps} level-ups to resolve</span>}
          </div>
        </header>

        {unlocked.length > 0 && (
          <section className="levelup-abilities">
            <div className="panel-mini-title"><Sparkles size={14} /> New {unlocked.length === 1 ? 'technique' : 'techniques'} learned</div>
            <div className="unlocked-list">
              {unlocked.map((a) => (
                <div key={a.id} className="unlocked-item">
                  <span className="unlocked-icon"><Icon name={a.icon} size={18} /></span>
                  <div>
                    <strong>{a.name} <em>{a.cost > 0 ? `${a.cost} ${d.resourceLabel}` : 'Free'} · {a.costType === 'bonus' ? 'Bonus action' : 'Action'}</em></strong>
                    <p>{a.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="levelup-boons">
          <div className="boon-heading">
            <h3>Choose a Boon</h3>
            <p>Pick one permanent gift. It applies immediately.</p>
          </div>
          <div className="boon-grid">
            {choices.map((b) => (
              <button key={b.id} type="button" className="boon-card" onClick={() => dispatch({ type: 'CHOOSE_BOON', boonId: b.id })}>
                <span className="boon-icon"><Icon name={b.icon} size={24} /></span>
                <h4>{b.name}</h4>
                <p>{b.description}</p>
                <span className="boon-pick">Choose this boon <ArrowRight size={14} /></span>
              </button>
            ))}
          </div>
        </section>

        <footer className="levelup-foot">
          <Check size={14} /> Your character sheet tracks everything this changes.
        </footer>
      </div>
    </div>
  );
}
