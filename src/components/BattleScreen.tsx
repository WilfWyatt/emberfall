import { useEffect, useRef, useState, type Dispatch } from 'react';
import { ArrowRight, Coins, Heart, Info, Shield, Skull, Sparkles, Swords, Target, Users, X, Zap } from 'lucide-react';
import Icon from './Icon';
import JourneySummary from './JourneySummary';
import Toast from './Toast';
import { ABILITIES, STATUSES } from '../game/data';
import { playSfx } from '../game/audio';
import { enemyAbility } from '../game/enemies';
import { ITEMS } from '../game/items';
import { basicAttack, currentCombatant, findCombatant, playerCombatant } from '../game/battle';
import { companionById } from '../game/companions';
import { dayCount } from '../game/difficulty';
import { BIOME_INFO, weatherDef } from '../game/world';
import type { GameAction } from '../game/engine';
import type { AbilityDef, BattleFx, Combatant, ConsumableDef, GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}

function FxLayer({ fx, id }: { fx: BattleFx | null; id: string }) {
  if (!fx) return null;
  const items = fx.results.filter((r) => r.targetId === id).slice(-4);
  if (!items.length) return null;
  return (
    <div className="fx-layer" aria-hidden="true">
      {items.map((r, i) => (
        <span
          key={`${fx.seq}-${i}`}
          className={`fx-float fx-${r.kind}`}
          style={{ left: `${26 + (i % 3) * 22}%`, top: `${10 + Math.floor(i / 3) * 14}%`, animationDelay: `${i * 0.05}s` }}
        >
          {r.text}
        </span>
      ))}
    </div>
  );
}

function StatusChips({ c }: { c: Combatant }) {
  if (!c.statuses.length) return null;
  return (
    <div className="status-row">
      {c.statuses.map((s) => {
        const def = STATUSES[s.id];
        return (
          <span key={s.id} className={`status-chip ${def.kind}`} title={`${def.name}${s.value ? ` ${s.value}` : ''}: ${def.description}`}>
            <Icon name={def.icon} size={12} /> <span>{def.name}{s.value ? ` ${s.value}` : ''}</span><em>{s.turns}</em>
          </span>
        );
      })}
    </div>
  );
}

interface EnemyCardProps {
  c: Combatant;
  isCurrent: boolean;
  selected: boolean;
  targetable: boolean;
  fx: BattleFx | null;
  intent: AbilityDef | null;
  onSelect: () => void;
}

function EnemyCard({ c, isCurrent, selected, targetable, fx, intent, onSelect }: EnemyCardProps) {
  const pct = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
  return (
    <div
      className={`combatant-card enemy-card ${isCurrent ? 'current' : ''} ${selected && c.alive ? 'targeted' : ''} ${!c.alive ? 'dead' : ''}`}
      role={targetable ? 'button' : undefined}
      tabIndex={targetable ? 0 : undefined}
      aria-label={`${c.name}, ${c.hp} of ${c.maxHp} HP, AC ${c.ac}${selected ? ', targeted' : ''}`}
      aria-pressed={targetable ? selected : undefined}
      onClick={targetable ? onSelect : undefined}
      onKeyDown={targetable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } } : undefined}
    >
      <FxLayer fx={fx} id={c.id} />
      {c.alive && intent && (
        <div className="intent-banner" title={intent.description}>
          <span className="intent-tag">Next</span>
          <Icon name={intent.icon} size={13} />
          <strong>{intent.name}</strong>
        </div>
      )}
      <div className="card-topline">
        <span className="card-level">Lv {c.level}</span>
        {c.boss && <span className="tag-boss">Boss</span>}
        {c.elite && !c.boss && <span className="tag-elite">Elite</span>}
        {selected && c.alive && targetable && <span className="target-flag"><Target size={11} /> Target</span>}
      </div>
      <div className="card-body">
        <div className="combatant-medallion enemy-medallion">
          <Icon name={c.icon} size={28} />
        </div>
        <div className="combatant-info">
          <div className="combatant-name">{c.name}</div>
          <div className="hp-bar enemy"><span style={{ width: `${pct}%` }} /></div>
          <div className="combatant-numbers"><span><Heart size={12} /> {c.hp} / {c.maxHp}</span><span className="ac-badge" title="Armor Class"><Shield size={12} /> AC {c.ac}</span></div>
        </div>
      </div>
      <StatusChips c={c} />
      {!c.alive && <div className="slain-stamp">Slain</div>}
    </div>
  );
}

interface AbilityCardProps {
  ab: AbilityDef;
  resourceLabel: string;
  disabledReason: string | null;
  onUse: () => void;
  compact?: boolean;
}

function AbilityCard({ ab, resourceLabel, disabledReason, onUse, compact }: AbilityCardProps) {
  return (
    <button
      type="button"
      className={`ability-card ${ab.costType === 'bonus' ? 'bonus' : ''} ${compact ? 'compact' : ''} ${disabledReason ? 'disabled' : ''}`}
      disabled={!!disabledReason}
      onClick={onUse}
      title={disabledReason ?? ab.description}
    >
      <div className="ability-head">
        <span className="ability-icon"><Icon name={ab.icon} size={18} /></span>
        <span className="ability-name">{ab.name}</span>
        <span className="ability-cost">{ab.cost > 0 ? `${ab.cost} ${resourceLabel}` : 'Free'}</span>
      </div>
      <div className="ability-desc">{ab.description}</div>
      <div className="ability-foot">
        <span className={`ability-type ${ab.costType}`}>{ab.costType === 'bonus' ? 'Bonus action' : ab.oncePerBattle ? 'Action · once per battle' : 'Action'}</span>
        {disabledReason && <span className="ability-lock">{disabledReason}</span>}
      </div>
    </button>
  );
}

export default function BattleScreen({ state, dispatch }: Props) {
  const b = state.battle;
  const [targetId, setTargetId] = useState<string | null>(null);
  const [showItems, setShowItems] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  // Automatic turns: enemies and stunned/skipped player turns.
  useEffect(() => {
    if (!b || b.phase !== 'active') return;
    const cur = currentCombatant(b);
    const auto = !cur || cur.kind !== 'player' || b.autoSkip;
    if (!auto) return;
    const delay = cur && cur.kind === 'enemy' ? 900 : 700;
    const t = window.setTimeout(() => dispatch({ type: 'BATTLE_STEP' }), delay);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b?.id, b?.turnIndex, b?.round, b?.phase, b?.autoSkip, b?.logSeq, dispatch]);

  // Keep a living enemy targeted.
  useEffect(() => {
    if (!b) return;
    const alive = b.combatants.filter((c) => c.side === 'enemy' && c.alive);
    if (!targetId || !alive.some((c) => c.id === targetId)) {
      setTargetId(alive[0]?.id ?? null);
    }
  }, [b, targetId]);

  // Scroll the battle log.
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [b?.logSeq]);

  // New battle: reset transient UI.
  useEffect(() => {
    setShowItems(false);
    setTargetId(null);
  }, [b?.id]);

  // Hit, critical, heal and miss sounds follow the newest floating numbers.
  const fxSeq = b?.fx?.seq ?? 0;
  const phase = b?.phase ?? null;
  const previousPhase = useRef<string | null>(null);
  const playedFxSeq = useRef(0);

  useEffect(() => {
    if (!b || fxSeq === 0 || fxSeq === playedFxSeq.current) return;
    const fx = b.fx;
    if (!fx || fx.seq !== fxSeq) return;
    playedFxSeq.current = fxSeq;
    const heroId = b.combatants.find((c) => c.kind === 'player')?.id;
    const results = fx.results;
    if (results.some((r) => r.kind === 'crit')) {
      playSfx('crit');
      return;
    }
    const hits = results.filter((r) => r.kind === 'damage');
    if (hits.length > 0) {
      playSfx(hits.some((r) => r.targetId === heroId) ? 'hurt' : 'hit');
      return;
    }
    if (results.some((r) => r.kind === 'heal')) {
      playSfx('heal');
      return;
    }
    if (results.some((r) => r.kind === 'miss')) {
      playSfx('miss');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fxSeq]);

  // Victory, defeat and escape sounds when the battle ends.
  useEffect(() => {
    const previous = previousPhase.current;
    previousPhase.current = phase;
    if (!phase || phase === previous) return;
    if (phase === 'won') playSfx('victory');
    else if (phase === 'lost') playSfx('defeat');
    else if (phase === 'fled') playSfx('miss');
  }, [phase]);

  if (!b) return null;
  const pc = playerCombatant(b);
  const current = currentCombatant(b);
  const tile = state.world.tiles[b.tileId];
  const biome = tile.biome;
  const weather = weatherDef(state.weather);
  const playerTurn = b.phase === 'active' && !!current && current.kind === 'player' && !b.autoSkip;
  const enemies = b.combatants.filter((c) => c.side === 'enemy');
  const selectedTarget = enemies.find((c) => c.alive && c.id === targetId) ?? enemies.find((c) => c.alive) ?? null;

  const basic: AbilityDef | null = pc ? {
    ...basicAttack(pc),
    name: 'Basic Attack',
    description: `Strike with ${pc.weaponName} — ${pc.weaponDice} ${pc.weaponType}. Restores 1 ${pc.resource?.label ?? 'resource'}.`,
  } : null;
  const actionAbilities: AbilityDef[] = [];
  const bonusAbilities: AbilityDef[] = [];
  if (basic) actionAbilities.push(basic);
  for (const id of pc?.abilityIds ?? []) {
    const ab = ABILITIES[id];
    if (!ab) continue;
    if (ab.costType === 'action') actionAbilities.push(ab);
    else bonusAbilities.push(ab);
  }

  const lockReason = (ab: AbilityDef): string | null => {
    if (!pc) return 'No hero';
    if (b.phase !== 'active') return 'Battle over';
    if (!playerTurn) return 'Not your turn';
    if (ab.costType === 'action' && b.actionsLeft <= 0) return 'Action spent';
    if (ab.costType === 'bonus' && b.bonusLeft <= 0) return 'Bonus spent';
    if (ab.id !== 'basic' && (pc.resource?.value ?? 0) < ab.cost) return `Need ${ab.cost} ${pc.resource?.label ?? 'reserve'}`;
    if (ab.oncePerBattle && pc.usedOnce?.includes(ab.id)) return 'Already used';
    if (ab.target === 'singleFoe' && !selectedTarget) return 'No target';
    return null;
  };

  const useAbility = (ab: AbilityDef) => {
    if (lockReason(ab)) return;
    if (ab.id === 'basic') {
      dispatch({ type: 'BATTLE_ACTION', action: { kind: 'basic', targetId: selectedTarget?.id } });
    } else {
      dispatch({ type: 'BATTLE_ACTION', action: { kind: 'ability', abilityId: ab.id, targetId: ab.target === 'singleFoe' ? selectedTarget?.id : undefined } });
    }
    setShowItems(false);
  };

  const battleItems = state.player.inventory
    .filter((row) => row.qty > 0 && ITEMS[row.id]?.kind === 'consumable' && (ITEMS[row.id] as ConsumableDef).usableInBattle)
    .map((row) => ({ row, item: ITEMS[row.id] as ConsumableDef }));

  const itemLock = (item: ConsumableDef): string | null => {
    if (b.actionsLeft <= 0) return 'Action spent';
    if (!pc) return 'No hero';
    if (item.use.effect === 'resource' && pc.resource && pc.resource.value >= pc.resource.max) return `Your ${pc.resource.label} is already full.`;
    if (item.use.effect === 'cleanse' && !pc.statuses.some((s) => STATUSES[s.id]?.kind === 'debuff')) return 'You have no debuffs to cleanse.';
    return null;
  };

  const companion = companionById(b.companionId ?? state.player.companionId);
  const companionUpgraded = !!companion && !!b.companionUpgraded;
  const companionDesc = companion ? (companionUpgraded ? companion.upgrade.supportDescription : companion.support.description) : '';
  const companionLock = (): string | null => {
    if (!pc) return 'No hero';
    if (b.phase !== 'active') return 'Battle over';
    if (!playerTurn) return 'Not your turn';
    if (b.companionUsed) return 'Already used this fight';
    if (b.bonusLeft <= 0) return 'Bonus spent';
    return null;
  };

  const rewards = b.rewards;
  const daysLost = rewards?.daysLost ?? 0;
  const canFlee = b.context.fleeable !== false;

  return (
    <div className={`battle-screen battle-biome-${biome}`}>
      <header className="battle-top">
        <div className="battle-title-block">
          <div className="battle-kicker"><Swords size={13} /> BATTLE · {BIOME_INFO[biome].name.toUpperCase()}</div>
          <h1>{b.name}</h1>
          <p>{b.subtitle}</p>
        </div>
        <div className="battle-meta">
          <span className="battle-chip"><Swords size={14} /> Round {b.round}</span>
          <span className="battle-chip" title={b.field.text}><Info size={14} /> {b.field.name}</span>
          <span className="battle-chip"><Icon name={weather.icon} size={14} /> {weather.name}</span>
          <span className="battle-chip"><Skull size={14} /> {enemies.filter((e) => e.alive).length} / {enemies.length} foes</span>
        </div>
      </header>

      <div className="field-rule"><strong>{b.field.name}:</strong> {b.field.text}</div>

      <div className="initiative-rail" aria-label="Initiative order">
        {b.order.map((id, idx) => {
          const c = findCombatant(b, id);
          if (!c) return null;
          return (
            <div key={id} className={`init-token ${idx === b.turnIndex ? 'active' : ''} ${!c.alive ? 'dead' : ''} ${c.side}`} title={`${c.name} — ${c.hp}/${c.maxHp} HP`}>
              <span className="init-icon"><Icon name={c.icon} size={14} /></span>
              <span className="init-name">{c.name}</span>
              {!c.alive && <Skull size={12} />}
            </div>
          );
        })}
        <span className="initiative-label"><Zap size={12} /> Initiative</span>
      </div>

      <div className="battle-layout">
        <div className="battle-main">
          <div className={`battlefield field-${biome} ${b.phase !== 'active' ? 'ended' : ''}`}>
            <div className="battlefield-sky" aria-hidden="true" />
            <div className="battlefield-hills" aria-hidden="true" />
            <div className="battlefield-ground" aria-hidden="true" />

            <div className="enemy-row">
              {enemies.map((e) => {
                const intent = e.intent ? enemyAbility(e.intent.abilityId) : null;
                return (
                  <EnemyCard
                    key={e.id}
                    c={e}
                    isCurrent={current?.id === e.id && b.phase === 'active'}
                    selected={selectedTarget?.id === e.id}
                    targetable={e.alive && b.phase === 'active'}
                    fx={b.fx}
                    intent={intent}
                    onSelect={() => setTargetId(e.id)}
                  />
                );
              })}
            </div>

            {pc && (
              <div className="party-row">
                <div className={`combatant-card player-card ${current?.id === pc.id && b.phase === 'active' ? 'current' : ''} ${!pc.alive ? 'dead' : ''}`}>
                  <FxLayer fx={b.fx} id={pc.id} />
                  <div className="card-topline">
                    <span className="card-level">Lv {pc.level}</span>
                    <span className="tag-hero">{pc.ancestryId ? pc.ancestryId[0].toUpperCase() + pc.ancestryId.slice(1) : 'Hero'}</span>
                    {current?.id === pc.id && b.phase === 'active' && <span className="acting-flag">Acting</span>}
                  </div>
                  <div className="card-body">
                    <div className="combatant-medallion player-medallion">
                      <Icon name={pc.icon} size={30} />
                    </div>
                    <div className="combatant-info">
                      <div className="combatant-name">{pc.name}</div>
                      <div className="hp-bar player"><span style={{ width: `${Math.max(0, Math.min(100, (pc.hp / pc.maxHp) * 100))}%` }} /></div>
                      <div className="combatant-numbers">
                        <span><Heart size={12} /> {pc.hp} / {pc.maxHp}</span>
                        <span className="ac-badge"><Shield size={12} /> AC {pc.ac}</span>
                      </div>
                      {pc.resource && (
                        <>
                          <div className="resource-bar"><span style={{ width: `${Math.max(0, Math.min(100, (pc.resource.value / pc.resource.max) * 100))}%` }} /></div>
                          <div className="combatant-numbers resource-numbers"><span><Sparkles size={12} /> {pc.resource.label} {pc.resource.value} / {pc.resource.max}</span><span className="weapon-note">{pc.weaponName}</span></div>
                        </>
                      )}
                    </div>
                  </div>
                  <StatusChips c={pc} />
                  {!pc.alive && <div className="slain-stamp">Fallen</div>}
                </div>
              </div>
            )}
          </div>

          <section className="action-dock" aria-label="Your actions">
            <div className="dock-head">
              <div className="turn-info">
                {playerTurn ? (
                  <>
                    <span className="turn-title">Your turn</span>
                    <span className={`pip ${b.actionsLeft > 0 ? 'on' : ''}`}>Action {b.actionsLeft > 0 ? 'ready' : 'spent'}</span>
                    <span className={`pip ${b.bonusLeft > 0 ? 'on' : ''}`}>Bonus {b.bonusLeft > 0 ? 'ready' : 'spent'}</span>
                    {b.actionsLeft <= 0 && b.bonusLeft > 0 && <span className="turn-hint">Bonus action still available — use it, or end your turn.</span>}
                    {b.bonusLeft <= 0 && b.actionsLeft > 0 && <span className="turn-hint">Bonus spent. Your action is still ready.</span>}
                  </>
                ) : b.phase === 'active' ? (
                  <>
                    <span className="turn-title enemy-turn">{b.autoSkip && current?.kind === 'player' ? 'Stunned' : `${current?.name ?? 'Enemy'} is acting`}</span>
                    <span className="turn-hint">{b.autoSkip && current?.kind === 'player' ? 'Your turn is lost — shaking off the effect.' : 'Watch the intent above each foe. The log records every roll.'}</span>
                  </>
                ) : (
                  <span className="turn-title">Battle over</span>
                )}
              </div>
              <div className="dock-utilities">
                <div className="items-wrap">
                  <button className="btn btn-secondary btn-sm" disabled={!playerTurn || b.actionsLeft <= 0} onClick={() => setShowItems((v) => !v)}>
                    <Icon name="potion" size={15} /> Items
                  </button>
                  {showItems && playerTurn && (
                    <div className="item-popover" role="menu">
                      <div className="item-popover-head"><span>Use an item <em>· costs your action</em></span><button className="icon-btn" onClick={() => setShowItems(false)} aria-label="Close items"><X size={15} /></button></div>
                      {battleItems.length === 0 ? (
                        <div className="item-empty">No battle items in your pack. Visit a market when you can.</div>
                      ) : battleItems.map(({ row, item }) => {
                        const lock = itemLock(item);
                        return (
                          <button key={row.id} className="item-option" role="menuitem" disabled={!!lock} title={lock ?? item.description} onClick={() => { dispatch({ type: 'BATTLE_ACTION', action: { kind: 'item', itemId: row.id } }); setShowItems(false); }}>
                            <span className="item-option-icon"><Icon name={item.icon} size={17} /></span>
                            <span className="item-option-text"><strong>{item.name} <em>×{row.qty}</em></strong><small>{lock ?? item.description}</small></span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button className="btn btn-secondary btn-sm" disabled={!playerTurn || b.actionsLeft <= 0} onClick={() => { dispatch({ type: 'BATTLE_ACTION', action: { kind: 'guard' } }); setShowItems(false); }} title="Attacks against you have disadvantage until the end of your next turn.">
                  <Shield size={15} /> Guard
                </button>
                {canFlee && (
                  <button className="btn btn-ghost btn-sm" disabled={!playerTurn || b.actionsLeft <= 0} onClick={() => { dispatch({ type: 'BATTLE_ACTION', action: { kind: 'flee' } }); setShowItems(false); }} title="Agility check vs DC 12. Costs your action.">
                    <ArrowRight size={15} /> Flee
                  </button>
                )}
                <button className="btn btn-primary btn-sm" disabled={!playerTurn} onClick={() => { dispatch({ type: 'BATTLE_ACTION', action: { kind: 'end' } }); setShowItems(false); }}>
                  End Turn <ArrowRight size={15} />
                </button>
              </div>
            </div>

            {playerTurn ? (
              <>
                <div className="dock-section-label">Actions <span>· choose one</span></div>
                <div className="ability-grid action-grid">
                  {actionAbilities.map((ab) => (
                    <AbilityCard key={ab.id} ab={ab} resourceLabel={pc?.resource?.label ?? 'reserve'} disabledReason={lockReason(ab)} onUse={() => useAbility(ab)} />
                  ))}
                </div>
                {bonusAbilities.length > 0 && (
                  <>
                    <div className="dock-section-label">Bonus actions <span>· one per turn, alongside your action</span></div>
                    <div className="ability-grid bonus-grid">
                      {bonusAbilities.map((ab) => (
                        <AbilityCard key={ab.id} ab={ab} resourceLabel={pc?.resource?.label ?? 'reserve'} disabledReason={lockReason(ab)} onUse={() => useAbility(ab)} compact />
                      ))}
                    </div>
                  </>
                )}
                {companion && (() => {
                  const lock = companionLock();
                  return (
                    <>
                      <div className="dock-section-label">Companion <span>· one support action per fight, uses your bonus action</span></div>
                      <div className="ability-grid bonus-grid">
                        <button
                          type="button"
                          className={`ability-card companion-card compact ${lock ? 'disabled' : ''}`}
                          disabled={!!lock}
                          onClick={() => { dispatch({ type: 'BATTLE_ACTION', action: { kind: 'companion' } }); setShowItems(false); }}
                          title={lock ?? companionDesc}
                        >
                          <div className="ability-head">
                            <span className="ability-icon"><Icon name={companion.support.icon} size={18} /></span>
                            <span className="ability-name">{companion.name}: {companion.support.name}</span>
                          </div>
                          <div className="ability-desc">{companionDesc}</div>
                          <div className="ability-foot">
                            <span className="ability-type bonus">{b.companionUsed ? 'Support · used this fight' : companionUpgraded ? `Upgraded ${companion.support.name} · once per fight` : 'Support action · once per fight'}</span>
                            {lock && <span className="ability-lock">{lock}</span>}
                          </div>
                        </button>
                      </div>
                    </>
                  );
                })()}
              </>
            ) : (
              <div className="waiting-bar">
                <span className="waiting-dots"><i /><i /><i /></span>
                {b.phase === 'active'
                  ? b.autoSkip && current?.kind === 'player'
                    ? 'You are Stunned. This turn is skipped.'
                    : `${current?.name ?? 'Your foe'} is choosing its move…`
                  : 'The dust settles.'}
              </div>
            )}
          </section>
        </div>

        <aside className="battle-log-panel" aria-label="Battle log">
          <div className="log-head"><span><Swords size={14} /> Battle Log</span><span className="log-round">Round {b.round}</span></div>
          <div className="log-scroll" ref={logRef}>
            {b.log.map((entry) => (
              <div key={entry.id} className={`log-entry log-${entry.kind}`}>{entry.text}</div>
            ))}
          </div>
          <div className="log-foot">
            <span><Info size={12} /> Hover a status or intent for details.</span>
          </div>
        </aside>
      </div>

      {b.phase !== 'active' && (
        <div className="battle-overlay">
          <div className={`battle-result result-${b.phase}`}>
            {b.phase === 'won' && (
              <>
                <div className="result-crest won"><Sparkles size={30} /></div>
                <div className="result-kicker">THE FIELD IS YOURS</div>
                <h2>Victory</h2>
                <p className="result-lead">{b.name} is over. The road goes on.</p>
                {rewards && (
                  <div className="result-rewards">
                    <div className="reward-line"><span><Swords size={15} /> Experience</span><strong>+{rewards.xp} XP</strong></div>
                    <div className="reward-line"><span><Coins size={15} /> Gold</span><strong>+{rewards.gold + (rewards.companionCut ?? 0)}</strong></div>
                    {rewards.companionCut ? (
                      <div className="reward-line"><span><Users size={15} /> {rewards.companionName ?? 'Companion'} takes</span><strong>{rewards.companionCut} gold</strong></div>
                    ) : null}
                    {rewards.items.length > 0 && (
                      <div className="reward-items">
                        <span className="reward-label">Spoils</span>
                        {rewards.items.map((it) => (
                          <span key={it.id} className="reward-item"><Icon name={ITEMS[it.id]?.icon ?? 'pouch'} size={14} /> {ITEMS[it.id]?.name ?? it.id}{it.qty > 1 ? ` ×${it.qty}` : ''}</span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {b.context.siteName && <p className="result-note">Word of your victory at {b.context.siteName} will travel.</p>}
                {state.pendingLevelUps > 0 && <p className="result-note level-note"><Zap size={14} /> A new level awaits. Choose your boon after you leave the field.</p>}
                <button className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'BATTLE_CONTINUE' })}>Continue the Journey <ArrowRight size={18} /></button>
              </>
            )}
            {b.phase === 'lost' && (
              <>
                <div className="result-crest lost"><Skull size={30} /></div>
                <div className="result-kicker">THE THREAD FRAYS</div>
                <h2>You Fall</h2>
                <p className="result-lead">Cold ground. A sound like a bell rung underwater. Then nothing.</p>
                <p className="result-text">
                  You wake at <strong>{rewards?.retreatTo ?? 'your sanctuary'}</strong>, {daysLost > 0 ? `${dayCount(daysLost)} older` : 'no worse for time'} and lighter by <strong>{rewards?.goldLost ?? 0} gold</strong>. Your wounds are half-closed and your reserve is half-full. The world has not ended. Neither have you.
                </p>
                <div className="result-rewards">
                  <div className="reward-line"><span><Coins size={15} /> Coin lost</span><strong className="loss">−{rewards?.goldLost ?? 0} gold</strong></div>
                  <div className="reward-line"><span><Icon name="flag" size={15} /> Retreat</span><strong>{rewards?.retreatTo ?? 'Sanctuary'}</strong></div>
                  <div className="reward-line"><span><Icon name="hourglass" size={15} /> Time passes</span><strong>{daysLost > 0 ? dayCount(daysLost) : 'No days'}</strong></div>
                </div>
                <JourneySummary state={state} kind="defeat" />
                <p className="result-note">Some fights are not meant to be won the first time. Rest, buy better gear, and come back.</p>
                <button className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'BATTLE_CONTINUE' })}>Wake at Sanctuary <ArrowRight size={18} /></button>
              </>
            )}
            {b.phase === 'fled' && (
              <>
                <div className="result-crest fled"><ArrowRight size={30} /></div>
                <div className="result-kicker">NO SPOILS, NO SHAME</div>
                <h2>You Break Away</h2>
                <p className="result-lead">You slip free of the fight and put ground between yourself and the blades.</p>
                <p className="result-text">There is no loot and no glory in it — only another evening, another road, and a fight you get to choose again.</p>
                <button className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'BATTLE_CONTINUE' })}>Back to the Road <ArrowRight size={18} /></button>
              </>
            )}
          </div>
        </div>
      )}
      {state.notice && <Toast key={state.notice.id} notice={state.notice} />}
    </div>
  );
}
