import { useEffect, type Dispatch } from 'react';
import { Lock, Shield, Sparkles, Swords, X } from 'lucide-react';
import Icon from './Icon';
import { useDialogFocus } from './useDialogFocus';
import { ANCESTRY_MAP, BOONS, CLASS_ABILITIES, CLASS_MAP, LEVEL_CAP, statMod, modStr } from '../game/data';
import { ITEMS } from '../game/items';
import { derivePlayer, itemStatLine, unmetRequirements, xpProgress } from '../game/rules';
import { STAT_KEYS, STAT_NAMES } from '../game/types';
import type { GameAction } from '../game/engine';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  onClose: () => void;
}

export default function CharacterModal({ state, dispatch, onClose }: Props) {
  const p = state.player;
  const d = derivePlayer(p);
  const anc = ANCESTRY_MAP[p.ancestryId];
  const cls = CLASS_MAP[p.classId];
  const xp = xpProgress(p);
  const capped = p.level >= LEVEL_CAP;
  const weapon = ITEMS[p.equipment.weapon];
  const armor = ITEMS[p.equipment.armor];
  const trinket = p.equipment.trinket ? ITEMS[p.equipment.trinket] : null;
  const abilities = CLASS_ABILITIES[p.classId] ?? [];
  const spellAttack = d.prof + d.spellMod + d.passives.spellBonus;
  const spellDc = 8 + spellAttack;
  const knownBoons = p.boons.map((id) => BOONS.find((b) => b.id === id)).filter(Boolean);
  const dialogRef = useDialogFocus<HTMLDivElement>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} className="modal sheet-modal character-modal" role="dialog" aria-modal="true" aria-label="Character sheet">
        <header className="modal-head sheet-head">
          <div className="sheet-crest" style={{ ['--class-color' as string]: cls.color }}><Icon name={cls.icon} size={28} /></div>
          <div className="modal-title-block">
            <div className="modal-kicker">{anc.name} {cls.title} · {anc.epithet}</div>
            <h2>{p.name}</h2>
            <p>Level {p.level} · {capped ? 'Maximum level reached' : `${xp.current} / ${xp.needed} XP toward level ${p.level + 1}`}</p>
          </div>
          <button className="icon-btn modal-close" onClick={onClose} aria-label="Close character sheet"><X size={20} /></button>
        </header>

        <div className="sheet-body">
          <section className="sheet-section">
            <h3 className="sheet-heading">Combat Numbers</h3>
            <div className="stat-tile-grid">
              <div><span>Hit Points</span><strong>{p.hp} / {d.maxHp}</strong></div>
              <div><span>Armor Class</span><strong>{d.ac}</strong></div>
              <div><span>{d.resourceLabel}</span><strong>{p.resource} / {d.maxResource}</strong></div>
              <div><span>Initiative</span><strong>{modStr(d.initiative)}</strong></div>
              <div><span>Weapon Attack</span><strong>{modStr(d.weaponAttackMod)}</strong></div>
              <div><span>Weapon Damage</span><strong>{modStr(d.weaponDamageMod)}</strong></div>
              <div><span>Spell Attack</span><strong>{modStr(spellAttack)}</strong></div>
              <div><span>Spell Save DC</span><strong>{spellDc}</strong></div>
              <div><span>Proficiency</span><strong>+{d.prof}</strong></div>
              <div><span>Saving Throws</span><strong>{modStr(d.passives.saveBonus)}</strong></div>
              <div><span>Critical Range</span><strong>{d.passives.critRange}–20</strong></div>
              <div><span>Gold · Rations</span><strong>{p.gold} g · {p.rations}</strong></div>
            </div>
            {(d.resistances.length > 0 || p.blessings > 0) && (
              <div className="sheet-trait-chips">
                {p.blessings > 0 && <span className="trait-chip"><Sparkles size={12} /> Blessed for next battle ×{p.blessings}</span>}
                {d.resistances.map((r) => <span key={r} className="trait-chip"><Shield size={12} /> Resists {r}</span>)}
              </div>
            )}
          </section>

          <div className="sheet-columns">
            <section className="sheet-section">
              <h3 className="sheet-heading">Attributes</h3>
              <div className="attr-table">
                {STAT_KEYS.map((k) => (
                  <div key={k} className={`attr-row ${cls.primary.includes(k) ? 'primary' : ''}`}>
                    <span>{STAT_NAMES[k]}{cls.primary.includes(k) && <em>primary</em>}</span>
                    <strong>{d.stats[k]}</strong>
                    <span className="attr-mod">{modStr(statMod(d.stats[k]))}</span>
                  </div>
                ))}
              </div>
              <p className="sheet-note">Weapon attack uses {STAT_NAMES[weapon?.kind === 'weapon' ? weapon.attackStat : cls.primary[0]]}. Spells use {STAT_NAMES[d.spellStat]}. Your {d.resourceLabel.toLowerCase()} starts each battle full.</p>
            </section>

            <section className="sheet-section">
              <h3 className="sheet-heading">Equipment</h3>
              <div className="equip-list">
                <div className="equip-row">
                  <span className="equip-icon"><Icon name={weapon?.icon ?? 'sword'} size={20} /></span>
                  <div><span className="equip-slot">Weapon</span><strong className={`rarity-${weapon?.rarity ?? 'common'}`}>{weapon?.name}</strong><p>{weapon ? itemStatLine(weapon) : ''}</p></div>
                </div>
                <div className="equip-row">
                  <span className="equip-icon"><Icon name={armor?.icon ?? 'armor'} size={20} /></span>
                  <div><span className="equip-slot">Armour</span><strong className={`rarity-${armor?.rarity ?? 'common'}`}>{armor?.name}</strong><p>{armor ? itemStatLine(armor) : ''}</p></div>
                </div>
                <div className="equip-row">
                  <span className="equip-icon"><Icon name={trinket?.icon ?? 'gem'} size={20} /></span>
                  <div>
                    <span className="equip-slot">Trinket</span>
                    <strong className={trinket ? `rarity-${trinket.rarity}` : 'dim'}>{trinket?.name ?? 'Empty slot'}</strong>
                    <p>{trinket ? itemStatLine(trinket) : 'Trinkets add passive bonuses. Find or buy one and equip it from your pack.'}</p>
                    {trinket && <button className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: 'UNEQUIP_TRINKET' })}>Remove trinket</button>}
                  </div>
                </div>
              </div>
              {[weapon, armor].filter(Boolean).map((it) => {
                if (!it || (it.kind !== 'weapon' && it.kind !== 'armor')) return null;
                const unmet = unmetRequirements(p.stats, it);
                return unmet.length ? <p key={it.id} className="req-warning">Note: {it.name} needs {unmet.join(', ')}.</p> : null;
              })}
            </section>
          </div>

          <section className="sheet-section">
            <h3 className="sheet-heading"><Swords size={16} /> {cls.name} Techniques</h3>
            <div className="known-abilities">
              {abilities.map((a) => {
                const unlocked = (a.minLevel ?? 1) <= p.level;
                return (
                  <div key={a.id} className={`known-ability ${unlocked ? '' : 'locked'}`}>
                    <span className="known-icon"><Icon name={unlocked ? a.icon : 'lock'} size={17} /></span>
                    <div>
                      <strong>{unlocked ? a.name : `${a.minLevel ? `Level ${a.minLevel}` : 'Locked'}${a.name ? ` — ${a.name}` : ''}`} {unlocked && <em>{a.cost > 0 ? `${a.cost} ${d.resourceLabel}` : 'Free'} · {a.costType === 'bonus' ? 'Bonus action' : 'Action'}{a.oncePerBattle ? ' · once per battle' : ''}</em>}</strong>
                      <p>{a.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="sheet-columns">
            <section className="sheet-section">
              <h3 className="sheet-heading">Boons</h3>
              {knownBoons.length === 0 ? (
                <p className="sheet-note">No boons chosen yet. You pick one whenever you gain a level.</p>
              ) : (
                <ul className="trait-list plain">
                  {knownBoons.map((b) => b && <li key={b.id}><strong>{b.name}:</strong> {b.description}</li>)}
                </ul>
              )}
            </section>
            <section className="sheet-section">
              <h3 className="sheet-heading">{anc.name} Traits</h3>
              <ul className="trait-list plain">
                {anc.traits.map((t) => <li key={t.name}><strong>{t.name}:</strong> {t.desc}</li>)}
              </ul>
            </section>
          </div>
          <p className="sheet-foot-note"><Lock size={12} /> Your character updates automatically as you equip gear, gain levels and choose boons.</p>
        </div>
      </div>
    </div>
  );
}
