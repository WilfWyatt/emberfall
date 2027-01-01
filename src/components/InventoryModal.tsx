import { useEffect, type Dispatch } from 'react';
import { Coins, Heart, X } from 'lucide-react';
import Icon from './Icon';
import { useDialogFocus } from './useDialogFocus';
import { ITEMS } from '../game/items';
import { derivePlayer, gearChanges, itemStatLine, unmetRequirements } from '../game/rules';
import type { GameAction } from '../game/engine';
import type { GameState, ItemDef } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  onClose: () => void;
}

const KIND_ORDER: Record<ItemDef['kind'], number> = { weapon: 0, armor: 1, trinket: 2, consumable: 3, material: 4, quest: 5 };
const KIND_LABEL: Record<ItemDef['kind'], string> = { weapon: 'Weapon', armor: 'Armour', trinket: 'Trinket', consumable: 'Consumable', material: 'Material', quest: 'Quest item' };

export default function InventoryModal({ state, dispatch, onClose }: Props) {
  const p = state.player;
  const d = derivePlayer(p);
  const weapon = ITEMS[p.equipment.weapon];
  const armor = ITEMS[p.equipment.armor];
  const trinket = p.equipment.trinket ? ITEMS[p.equipment.trinket] : null;
  const dialogRef = useDialogFocus<HTMLDivElement>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows = p.inventory
    .filter((r) => r.qty > 0 && ITEMS[r.id])
    .map((r) => ({ row: r, item: ITEMS[r.id] }))
    .sort((a, b) => KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || a.item.name.localeCompare(b.item.name));

  const slotRow = (label: string, item: ItemDef | null, slot: 'weapon' | 'armor' | 'trinket') => (
    <div className="inv-slot">
      <span className={`inv-slot-icon ${item ? '' : 'empty'}`}><Icon name={item?.icon ?? (slot === 'weapon' ? 'sword' : slot === 'armor' ? 'armor' : 'gem')} size={22} /></span>
      <div className="inv-slot-info">
        <span className="equip-slot">{label}</span>
        <strong className={item ? `rarity-${item.rarity}` : 'dim'}>{item?.name ?? 'Empty'}</strong>
        {item && <p>{itemStatLine(item)}</p>}
      </div>
      {slot === 'trinket' && trinket && <button className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: 'UNEQUIP_TRINKET' })}>Remove</button>}
    </div>
  );

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} className="modal sheet-modal inventory-modal" role="dialog" aria-modal="true" aria-label="Pack and equipment">
        <header className="modal-head sheet-head">
          <div className="sheet-crest pack"><Icon name="backpack" size={28} /></div>
          <div className="modal-title-block">
            <div className="modal-kicker">PACK &amp; EQUIPMENT</div>
            <h2>Your Belongings</h2>
            <p>Swap gear, drink a cordial, or take stock before the next road.</p>
          </div>
          <div className="inv-purse"><span><Coins size={14} /> {p.gold} gold</span><span><Icon name="camp" size={14} /> {p.rations} rations</span></div>
          <button className="icon-btn modal-close" onClick={onClose} aria-label="Close inventory"><X size={20} /></button>
        </header>

        <div className="sheet-body">
          <section className="sheet-section">
            <h3 className="sheet-heading">Equipped</h3>
            <div className="inv-equipped">
              {slotRow('Weapon', weapon, 'weapon')}
              {slotRow('Armour', armor, 'armor')}
              {slotRow('Trinket', trinket, 'trinket')}
            </div>
          </section>

          <section className="sheet-section">
            <h3 className="sheet-heading">In Your Pack <span className="heading-count">{rows.reduce((s, r) => s + r.row.qty, 0)} items</span></h3>
            {rows.length === 0 ? (
              <div className="empty-note">Your pack is empty. Markets sell cordials, tonics, rations and gear — and the wild sometimes leaves loot behind.</div>
            ) : (
              <div className="inv-list">
                {rows.map(({ row, item }) => {
                  const isEquip = item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'trinket';
                  const unmet = isEquip && (item.kind === 'weapon' || item.kind === 'armor') ? unmetRequirements(d.stats, item) : [];
                  const slot = item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'trinket' ? item.kind : null;
                  const compare = slot && p.equipment[slot] !== item.id ? gearChanges(p, item.id) : null;
                  const usableOutside = item.kind === 'consumable' && item.usableOutsideBattle;
                  let usable = true;
                  if (item.kind === 'consumable') {
                    if (item.use.effect === 'heal' && p.hp >= d.maxHp) usable = false;
                    if (item.use.effect === 'resource' && p.resource >= d.maxResource) usable = false;
                  }
                  return (
                    <div key={row.id} className="inv-row">
                      <span className="inv-icon"><Icon name={item.icon} size={21} /></span>
                      <div className="inv-info">
                        <div className="inv-name-line">
                          <strong className={`rarity-${item.rarity}`}>{item.name}</strong>
                          {row.qty > 1 && <span className="inv-qty">×{row.qty}</span>}
                          <span className="inv-kind">{KIND_LABEL[item.kind]}</span>
                        </div>
                        <p>{item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'trinket' ? itemStatLine(item) : item.description}</p>
                        {item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'trinket' ? <p className="inv-flavor">{item.description}</p> : null}
                        {compare && (
                          <div className="gear-compare">
                            <span className="gear-compare-title">Compared with {compare.against ?? 'nothing equipped'}:</span>
                            {compare.lines.length > 0 ? (
                              compare.lines.map((line) => <span key={line.text} className={`gear-change ${line.delta > 0 ? 'up' : line.delta < 0 ? 'down' : ''}`}>{line.text}</span>)
                            ) : (
                              <span className="gear-compare-same">No change to AC, attack, or damage.</span>
                            )}
                          </div>
                        )}
                        {unmet.length > 0 && <span className="req-note">Requires {unmet.join(', ')} to equip</span>}
                      </div>
                      <div className="inv-actions">
                        {isEquip && <button className="btn btn-secondary btn-sm" disabled={unmet.length > 0} onClick={() => dispatch({ type: 'EQUIP_ITEM', itemId: row.id })}>Equip</button>}
                        {usableOutside && (
                          <button className="btn btn-primary btn-sm" disabled={!usable} onClick={() => dispatch({ type: 'USE_ITEM', itemId: row.id })} title={usable ? item.description : 'You are already at full strength for this.'}>
                            {item.use.effect === 'heal' ? <Heart size={14} /> : <Icon name={item.icon} size={14} />} Use
                          </button>
                        )}
                        {item.kind === 'consumable' && !item.usableOutsideBattle && (
                          <span className="inv-tag"><Icon name="sword" size={12} /> Use in battle</span>
                        )}
                        {item.kind === 'material' && <span className="inv-tag">Trophy</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          <p className="sheet-foot-note">Need coin? Sell spare gear, trophies and surplus cordials at any town market. Quest items cannot be sold.</p>
        </div>
      </div>
    </div>
  );
}
