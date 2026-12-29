import type { Dispatch } from 'react';
import { Check, MapPin } from 'lucide-react';
import Icon from './Icon';
import { epilogueInfo } from '../game/epilogue';
import type { GameAction } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}

/** Checklist of the five post-ending deeds. Used in the location panel and the journal. */
export default function EpilogueGoals({ state, dispatch }: Props) {
  const info = epilogueInfo(state);
  if (!info.active) return null;
  return (
    <>
      <ul className="epilogue-goals">
        {info.goals.map((g) => (
          <li key={g.id} className={g.done ? 'done' : ''}>
            <span className="epilogue-mark" aria-hidden="true">{g.done ? <Check size={13} /> : <Icon name="crown" size={12} />}</span>
            <div>
              <strong>{g.title}</strong>
              {!g.done && (
                <span className="epilogue-detail">
                  {g.detail}
                  {g.atTarget && <em><MapPin size={12} /> You are here.</em>}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {info.complete && !info.crownClaimed && (
        <button className="btn btn-primary btn-sm epilogue-claim" onClick={() => dispatch({ type: 'CLAIM_EPILOGUE' })}>
          <Icon name="crown" size={15} /> Claim the Reforged Crown
        </button>
      )}
      {info.crownClaimed && (
        <span className="epilogue-final"><Check size={13} /> The Reforged Crown is yours.</span>
      )}
    </>
  );
}
