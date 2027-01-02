import { ArrowRight, Check, Coins, Dices, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { Dispatch } from 'react';
import Icon from './Icon';
import { useDialogFocus } from './useDialogFocus';
import { ANCESTRY_MAP, statMod, modStr } from '../game/data';
import { ITEMS } from '../game/items';
import { derivePlayer } from '../game/rules';
import { STAT_NAMES } from '../game/types';
import type { EventChoice } from '../game/types';
import type { GameAction } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}

const TONE_ICONS = { safe: Shield, danger: Swords, magic: Sparkles, greed: Coins } as const;

function itemCount(state: GameState, id: string): number {
  return state.player.inventory.find((r) => r.id === id)?.qty ?? 0;
}

function choiceBlockReason(state: GameState, ch: EventChoice): string | null {
  const p = state.player;
  const stats = derivePlayer(p).stats;
  const req = ch.requirement;
  if (req) {
    if (req.stat !== undefined && req.min !== undefined && stats[req.stat] < req.min) return `Needs ${STAT_NAMES[req.stat]} ${req.min}`;
    if (req.gold !== undefined && p.gold < req.gold) return `Needs ${req.gold} gold`;
    if (req.rations !== undefined && p.rations < req.rations) return `Needs ${req.rations} ration${req.rations > 1 ? 's' : ''}`;
    if (req.resource !== undefined && p.resource < req.resource) return `Needs ${req.resource} reserve`;
    if (req.item !== undefined && itemCount(state, req.item) < 1) return `Needs ${ITEMS[req.item]?.name ?? 'an item'}`;
  }
  const cost = ch.cost;
  if (cost) {
    if (cost.gold !== undefined && p.gold < cost.gold) return `Needs ${cost.gold} gold`;
    if (cost.rations !== undefined && p.rations < cost.rations) return `Needs ${cost.rations} ration${cost.rations > 1 ? 's' : ''}`;
    if (cost.resource !== undefined && p.resource < cost.resource) return 'Not enough reserve';
  }
  return null;
}

function costLabel(ch: EventChoice): string | null {
  const parts: string[] = [];
  if (ch.cost?.gold) parts.push(`${ch.cost.gold} gold`);
  if (ch.cost?.rations) parts.push(`${ch.cost.rations} ration${ch.cost.rations > 1 ? 's' : ''}`);
  if (ch.cost?.resource) parts.push(`${ch.cost.resource} reserve`);
  return parts.length ? `Costs ${parts.join(' · ')}` : null;
}

function requirementLabel(ch: EventChoice): string | null {
  const req = ch.requirement;
  if (!req) return null;
  const parts: string[] = [];
  if (req.stat !== undefined && req.min !== undefined) parts.push(`${STAT_NAMES[req.stat]} ${req.min}`);
  if (req.gold !== undefined) parts.push(`${req.gold} gold`);
  if (req.rations !== undefined) parts.push(`${req.rations} ration${req.rations > 1 ? 's' : ''}`);
  if (req.resource !== undefined) parts.push(`${req.resource} reserve`);
  if (req.item !== undefined) parts.push(ITEMS[req.item]?.name ?? 'special item');
  return parts.length ? `Requires ${parts.join(' · ')}` : null;
}

export default function EventModal({ state, dispatch }: Props) {
  const ev = state.event;
  const dialogRef = useDialogFocus<HTMLDivElement>(!!ev);
  if (!ev) return null;
  const p = state.player;
  const anc = ANCESTRY_MAP[p.ancestryId];
  const effStats = derivePlayer(p).stats;
  const res = ev.result;

  return (
    <div className="modal-overlay event-overlay">
      <div ref={dialogRef} tabIndex={-1} className={`modal event-modal ${res ? `tone-${res.tone ?? 'neutral'}` : ''}`} role="dialog" aria-modal="true" aria-label={ev.title}>
        <header className="event-head">
          <div className="event-icon"><Icon name={ev.icon} size={30} /></div>
          <div>
            <div className="modal-kicker">{ev.kicker}</div>
            <h2>{ev.title}</h2>
          </div>
        </header>

        <div className="event-body">
          {!res && ev.body.map((para, i) => <p key={i} className="event-para">{para}</p>)}

          {!res && ev.companionLine && (
            <p className="event-companion-line">
              <span className="event-companion-icon"><Icon name={ev.companionLine.icon} size={15} /></span>
              <span><strong>{ev.companionLine.name}</strong> — {ev.companionLine.text}</span>
            </p>
          )}

          {!res && (
            <div className="event-choices">
              {ev.choices.map((ch) => {
                const reason = choiceBlockReason(state, ch);
                const ToneIcon = TONE_ICONS[ch.tone ?? 'safe'];
                const checkMod = ch.check ? statMod(effStats[ch.check.stat]) + (anc.checkBonuses?.[ch.check.stat] ?? 0) : 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`event-choice tone-${ch.tone ?? 'safe'} ${reason ? 'locked' : ''}`}
                    disabled={!!reason}
                    onClick={() => dispatch({ type: 'EVENT_CHOOSE', choiceId: ch.id })}
                  >
                    <span className="event-choice-icon"><ToneIcon size={17} /></span>
                    <span className="event-choice-main">
                      <span className="event-choice-label">{ch.label}</span>
                      {ch.hint && <span className="event-choice-hint">{ch.hint}</span>}
                      <span className="event-choice-tags">
                        {ch.check && (
                          <span className="choice-tag check"><Dices size={12} /> {STAT_NAMES[ch.check.stat]} check · DC {ch.check.dc} <em>(your modifier {modStr(checkMod)})</em></span>
                        )}
                        {requirementLabel(ch) && <span className="choice-tag req">{requirementLabel(ch)}</span>}
                        {costLabel(ch) && <span className="choice-tag cost">{costLabel(ch)}</span>}
                        {reason && <span className="choice-tag locked"><X size={12} /> {reason}</span>}
                      </span>
                    </span>
                    <ArrowRight size={17} className="event-choice-arrow" />
                  </button>
                );
              })}
            </div>
          )}

          {res && (
            <div className={`event-result result-tone-${res.tone ?? 'neutral'}`}>
              <p className="event-result-text">{res.text}</p>

              {res.check && (
                <div className={`check-breakdown ${res.check.success ? 'success' : 'failure'}`}>
                  <div className="check-mark">{res.check.success ? <Check size={18} /> : <X size={18} />}</div>
                  <div className="check-body">
                    <div className="check-title">{STAT_NAMES[res.check.stat]} Check — {res.check.success ? 'Success' : 'Failure'}</div>
                    <div className="check-math">
                      <span>d20 <strong>{res.check.roll}</strong></span>
                      <em>{modStr(res.check.mod)}</em>
                      <span>= <strong>{res.check.roll + res.check.mod}</strong> vs DC <strong>{res.check.dc}</strong></span>
                    </div>
                  </div>
                </div>
              )}

              {res.effects.length > 0 && (
                <div className="event-effects">
                  <div className="effects-title">What changed</div>
                  <ul>
                    {res.effects.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}

              <div className="event-result-actions">
                {ev.pendingBattle ? (
                  <>
                    <p className="event-battle-warning"><Swords size={15} /> Steel is about to be drawn. Make sure your HP and reserve are where you want them.</p>
                    <button className="btn btn-danger btn-lg" onClick={() => dispatch({ type: 'EVENT_CONTINUE' })}>
                      Face What Waits <Swords size={18} />
                    </button>
                  </>
                ) : (
                  <button className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'EVENT_CONTINUE' })}>
                    Continue <ArrowRight size={18} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
