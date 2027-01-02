import { useEffect, useMemo, useState, type Dispatch } from 'react';
import { BedDouble, Coins, ScrollText, ShoppingBag, Sun, Users, X } from 'lucide-react';
import Icon from './Icon';
import { useDialogFocus } from './useDialogFocus';
import { CONSUMABLE_STOCK, ITEMS, RATION_PRICE, sellPrice } from '../game/items';
import { companionChanges, derivePlayer, gearChanges, itemStatLine, unmetRequirements } from '../game/rules';
import { getTownOffers, questLabel } from '../game/quests';
import { COMPANIONS, COMPANION_ERRAND_ROADS, COMPANION_GOLD_SHARE_PCT, companionById } from '../game/companions';
import { companionErrandQuest, companionErrandUnlocked, companionRoads, isCompanionUpgraded } from '../game/companionQuests';
import { innCost, templeCost, type GameAction } from '../game/engine';
import type { GameState, ItemDef } from '../game/types';

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  onClose: () => void;
}

type TownTab = 'market' | 'board' | 'inn' | 'temple' | 'companion';

function RarityName({ item }: { item: ItemDef }) {
  return <span className={`item-name rarity-${item.rarity}`}>{item.name}</span>;
}

export default function TownModal({ state, dispatch, onClose }: Props) {
  const tile = state.world.tiles[state.tileId];
  const site = tile.site;
  const town = site?.town;
  const [tab, setTab] = useState<TownTab>('market');
  const [marketMode, setMarketMode] = useState<'buy' | 'sell'>('buy');
  const [sellAllId, setSellAllId] = useState<string | null>(null);
  const player = state.player;
  const level = player.level;
  const gold = player.gold;
  const dialogRef = useDialogFocus<HTMLDivElement>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const offers = useMemo(() => getTownOffers(state, state.tileId), [state]);

  if (!site || site.type !== 'town' || !town) return null;

  const d = derivePlayer(player);
  const count = (id: string) => player.inventory.find((r) => r.id === id)?.qty ?? 0;
  const consumables = CONSUMABLE_STOCK.filter((c) => c.tier <= town.marketTier);
  const stock = tile.marketStock ?? [];
  const sellable = player.inventory.filter((r) => r.qty > 0 && ITEMS[r.id] && ITEMS[r.id].kind !== 'quest');

  const innPrice = innCost(level);
  const healCost = templeCost(level, 'heal');
  const restoreCost = templeCost(level, 'restore');
  const blessCost = templeCost(level, 'bless');

  const tabs: { id: TownTab; label: string; icon: typeof ShoppingBag }[] = [
    { id: 'market', label: 'Market', icon: ShoppingBag },
    { id: 'board', label: 'Rumor Board', icon: ScrollText },
    { id: 'inn', label: 'Inn', icon: BedDouble },
    { id: 'temple', label: 'Temple', icon: Sun },
    { id: 'companion', label: 'Companion', icon: Users },
  ];

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} className="modal town-modal" role="dialog" aria-modal="true" aria-label={`${site.name} services`}>
        <header className="modal-head town-head">
          <div className="town-crest"><Icon name="town" size={26} /></div>
          <div className="modal-title-block">
            <div className="modal-kicker">{town.subtitle} · Market tier {town.marketTier}</div>
            <h2>{site.name}</h2>
            <p>Steward {town.steward} · <em>{town.tavern}</em> — {town.tavernDesc}</p>
          </div>
          <div className="town-purse"><Coins size={17} /><div><span>Your purse</span><strong>{gold} <small>gold</small></strong></div></div>
          <button className="icon-btn modal-close" onClick={onClose} aria-label="Close town services"><X size={20} /></button>
        </header>

        <nav className="town-tabs" aria-label="Town services">
          {tabs.map((t) => {
            const TIcon = t.icon;
            return (
              <button key={t.id} className={`town-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                <TIcon size={16} /> {t.label}
                {t.id === 'board' && offers.length > 0 && <span className="tab-badge">{offers.length}</span>}
              </button>
            );
          })}
        </nav>

        <div className="town-body">
          {tab === 'market' && (
            <div className="market-pane">
              <div className="market-top">
                <div className="segmented">
                  <button className={marketMode === 'buy' ? 'active' : ''} onClick={() => { setMarketMode('buy'); setSellAllId(null); }}>Buy</button>
                  <button className={marketMode === 'sell' ? 'active' : ''} onClick={() => { setMarketMode('sell'); setSellAllId(null); }}>Sell</button>
                </div>
                <span className="market-note">{marketMode === 'buy' ? 'Towns restock equipment rarely. Consumables are always available.' : 'The market pays half an item’s listed value. Quest items cannot be sold.'}</span>
              </div>

              {marketMode === 'buy' ? (
                <>
                  <section className="shop-section">
                    <h3 className="shop-heading">Provisions &amp; Sundries</h3>
                    <div className="shop-list">
                      <div className="shop-row">
                        <span className="shop-icon"><Icon name="camp" size={20} /></span>
                        <div className="shop-info">
                          <div className="shop-name-line"><span className="item-name rarity-common">Trail Rations</span><span className="shop-qty">You carry {player.rations}</span></div>
                          <p>One day of food. Make camp to spend a ration and restore your health and reserve.</p>
                        </div>
                        <div className="shop-actions">
                          <span className="shop-price">{RATION_PRICE} g</span>
                          <button className="btn btn-secondary btn-sm" disabled={gold < RATION_PRICE} onClick={() => dispatch({ type: 'BUY_RATION', qty: 1 })}>Buy 1</button>
                          <button className="btn btn-ghost btn-sm" disabled={gold < RATION_PRICE * 5} onClick={() => dispatch({ type: 'BUY_RATION', qty: 5 })}>Buy 5</button>
                        </div>
                      </div>
                      {consumables.map(({ id }) => {
                        const item = ITEMS[id];
                        if (!item || item.kind !== 'consumable') return null;
                        return (
                          <div key={id} className="shop-row">
                            <span className="shop-icon"><Icon name={item.icon} size={20} /></span>
                            <div className="shop-info">
                              <div className="shop-name-line"><RarityName item={item} /><span className="shop-qty">Owned {count(id)}</span></div>
                              <p>{item.description}</p>
                            </div>
                            <div className="shop-actions">
                              <span className="shop-price">{item.value} g</span>
                              <button className="btn btn-secondary btn-sm" disabled={gold < item.value} onClick={() => dispatch({ type: 'BUY_ITEM', itemId: id })}>Buy</button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="shop-section">
                    <h3 className="shop-heading">Armoury &amp; Curios</h3>
                    {stock.length === 0 ? (
                      <div className="empty-note">The shelves are bare. The smith has sold everything worth carrying this season.</div>
                    ) : (
                      <div className="shop-list">
                        {stock.map((id) => {
                          const item = ITEMS[id];
                          if (!item) return null;
                          const owned = count(id);
                          const equipped = Object.values(player.equipment).includes(id) && owned === 0;
                          const unmet = item.kind === 'weapon' || item.kind === 'armor' ? unmetRequirements(d.stats, item) : [];
                          const slot = item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'trinket' ? item.kind : null;
                          const compare = slot && player.equipment[slot] !== id ? gearChanges(player, id) : null;
                          return (
                            <div key={id} className="shop-row">
                              <span className="shop-icon"><Icon name={item.icon} size={20} /></span>
                              <div className="shop-info">
                                <div className="shop-name-line"><RarityName item={item} /><span className="shop-kind">{itemStatLine(item)}</span></div>
                                <p>{item.description}</p>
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
                              <div className="shop-actions">
                                <span className="shop-price">{item.value} g</span>
                                {equipped ? (
                                  <span className="equipped-pill">Equipped</span>
                                ) : (
                                  <>
                                    <button className="btn btn-secondary btn-sm" disabled={gold < item.value} onClick={() => dispatch({ type: 'BUY_ITEM', itemId: id })}>Buy</button>
                                    {owned > 0 && <button className="btn btn-primary btn-sm" disabled={unmet.length > 0} onClick={() => dispatch({ type: 'EQUIP_ITEM', itemId: id })}>Equip</button>}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              ) : (
                <section className="shop-section">
                  <h3 className="shop-heading">Sell from Your Pack</h3>
                  {sellable.length === 0 ? (
                    <div className="empty-note">Your pack holds nothing the market wants. Equipment you have equipped cannot be sold until you swap it out.</div>
                  ) : (
                    <div className="shop-list">
                      {sellable.map((row) => {
                        const item = ITEMS[row.id];
                        const unit = sellPrice(row.id);
                        return (
                          <div key={row.id} className="shop-row">
                            <span className="shop-icon"><Icon name={item.icon} size={20} /></span>
                            <div className="shop-info">
                              <div className="shop-name-line"><RarityName item={item} /><span className="shop-qty">×{row.qty}</span></div>
                              <p>{item.kind === 'material' || item.kind === 'consumable' ? item.description : itemStatLine(item)}</p>
                            </div>
                            <div className="shop-actions">
                              <span className="shop-price">{unit} g each</span>
                              {row.qty > 1 && sellAllId === row.id ? (
                                <>
                                  <span className="sell-confirm-note">Sell all {row.qty} for {unit * row.qty} g?</span>
                                  <button className="btn btn-danger btn-sm" onClick={() => { setSellAllId(null); dispatch({ type: 'SELL_ITEM', itemId: row.id, qty: row.qty }); }}>Sell All</button>
                                  <button className="btn btn-ghost btn-sm" onClick={() => setSellAllId(null)}>Keep</button>
                                </>
                              ) : (
                                <>
                                  <button className="btn btn-secondary btn-sm" onClick={() => dispatch({ type: 'SELL_ITEM', itemId: row.id, qty: 1 })}>Sell 1</button>
                                  {row.qty > 1 && <button className="btn btn-ghost btn-sm" onClick={() => setSellAllId(row.id)}>Sell All</button>}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {tab === 'board' && (
            <div className="board-pane">
              <div className="board-intro">
                <div>
                  <h3>Notices &amp; Rumors</h3>
                  <p>Work posted by locals and travelers. New notices replace accepted ones every four days. Claim finished jobs from your Journal.</p>
                </div>
                <span className="board-count">{state.quests.filter((q) => !q.claimed).length} active job{state.quests.filter((q) => !q.claimed).length === 1 ? '' : 's'}</span>
              </div>
              {offers.length === 0 ? (
                <div className="empty-note">The board is picked clean for now. Come back after a few days, when fresh notices have been nailed up.</div>
              ) : (
                <div className="quest-offer-grid">
                  {offers.map((q) => (
                    <article key={q.offerId} className="quest-offer">
                      <div className="quest-offer-top">
                        <span className={`quest-kind kind-${q.epilogue ? 'main' : q.kind}`}>{questLabel(q)}</span>
                        <span className="quest-target-chip"><Icon name="compass" size={12} /> {q.targetName}</span>
                      </div>
                      <h4>{q.title}</h4>
                      <p>{q.description}</p>
                      <div className="quest-giver">Posted by {q.giver}</div>
                      <div className="quest-rewards">
                        <span><Coins size={13} /> {q.rewardGold} gold</span>
                        <span><Icon name="star" size={13} /> {q.rewardXp} XP</span>
                        {q.rewardItem && <span><Icon name={ITEMS[q.rewardItem].icon} size={13} /> {ITEMS[q.rewardItem].name}</span>}
                      </div>
                      <button className="btn btn-primary btn-block" onClick={() => dispatch({ type: 'ACCEPT_QUEST', offer: q })}>Accept Job</button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'inn' && (
            <div className="inn-pane">
              <div className="inn-card">
                <div className="inn-art"><Icon name="moon" size={34} /></div>
                <div className="inn-copy">
                  <div className="modal-kicker">A ROOM FOR THE NIGHT</div>
                  <h3>{town.tavern}</h3>
                  <p className="inn-quote">“{town.tavernDesc}”</p>
                  <p>Sleep until morning to restore all HP and all {d.resourceLabel}. You keep your rations. Time passes into the next day, and the weather may turn.</p>
                  <div className="inn-stats">
                    <span>HP <strong>{player.hp} / {d.maxHp}</strong></span>
                    <span>{d.resourceLabel} <strong>{player.resource} / {d.maxResource}</strong></span>
                    <span>Day <strong>{state.day}</strong></span>
                  </div>
                  <div className="inn-actions">
                    <span className="inn-price"><Coins size={16} /> {innPrice} gold</span>
                    <button className="btn btn-primary btn-lg" disabled={gold < innPrice} onClick={() => dispatch({ type: 'REST_INN' })}>
                      <BedDouble size={18} /> {gold < innPrice ? `Need ${innPrice} gold` : 'Rest Until Morning'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'temple' && (
            <div className="temple-pane">
              <div className="temple-intro">
                <h3>The Quiet Light</h3>
                <p>Incense, cold stone, and a silence that feels attentive. The priests do not ask what you have done. They only ask for coin.</p>
              </div>
              <div className="temple-grid">
                <article className="temple-card">
                  <span className="temple-icon"><Icon name="heart" size={24} /></span>
                  <h4>Healing Light</h4>
                  <p>Restores 70% of your maximum HP. Gentle enough for the road, not for the grave.</p>
                  <div className="temple-foot">
                    <span className="temple-price">{healCost} gold</span>
                    <button className="btn btn-secondary btn-sm" disabled={gold < healCost || player.hp >= d.maxHp} onClick={() => dispatch({ type: 'TEMPLE', service: 'heal' })}>{player.hp >= d.maxHp ? 'Already Whole' : 'Receive Healing'}</button>
                  </div>
                </article>
                <article className="temple-card">
                  <span className="temple-icon"><Icon name="sun" size={24} /></span>
                  <h4>Full Restoration</h4>
                  <p>Closes every wound and refills your {d.resourceLabel.toLowerCase()} to its fullest. For when the road has taken too much.</p>
                  <div className="temple-foot">
                    <span className="temple-price">{restoreCost} gold</span>
                    <button className="btn btn-secondary btn-sm" disabled={gold < restoreCost || (player.hp >= d.maxHp && player.resource >= d.maxResource)} onClick={() => dispatch({ type: 'TEMPLE', service: 'restore' })}>Be Restored</button>
                  </div>
                </article>
                <article className="temple-card">
                  <span className="temple-icon"><Icon name="sparkles" size={24} /></span>
                  <h4>Blessing of the Road</h4>
                  <p>Your next battle begins with Blessed: +2 to attack rolls and saving throws for its first three turns.</p>
                  <div className="temple-foot">
                    <span className="temple-price">{blessCost} gold</span>
                    <div className="temple-bless">
                      {player.blessings > 0 && <span className="bless-count">{player.blessings} held</span>}
                      <button className="btn btn-secondary btn-sm" disabled={gold < blessCost} onClick={() => dispatch({ type: 'TEMPLE', service: 'bless' })}>Receive Blessing</button>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          )}

          {tab === 'companion' && (
            <div className="companion-pane">
              <p className="companion-note">
                Hired companions stay on your list. Call one back in any town for free. While a companion travels with you, they take {COMPANION_GOLD_SHARE_PCT}% of the gold you earn from battles, events, and jobs. Share {COMPANION_ERRAND_ROADS} roads, camps or won fights together to unlock a personal request. Finish it for a unique keepsake and a stronger support action.
              </p>
              {(() => {
                const current = companionById(player.companionId);
                if (current) {
                  const roads = companionRoads(state, current.id);
                  const upgraded = isCompanionUpgraded(state, current.id);
                  const errand = companionErrandQuest(state, current.id);
                  const ready = companionErrandUnlocked(state, current.id);
                  const keepsake = ITEMS[current.keepsake];
                  return (
                    <div className="companion-card">
                      <div className="companion-head">
                        <span className="companion-icon"><Icon name={current.icon} size={26} /></span>
                        <div>
                          <h3>{current.name}</h3>
                          <p>{current.description}</p>
                        </div>
                      </div>
                      <p className="companion-line">“{current.line}”</p>
                      <p className="companion-bonus">Grants: {Object.entries(current.statBonuses).map(([k, v]) => `+${v} ${k.charAt(0).toUpperCase() + k.slice(1)}`).join(', ')}.</p>
                      <p className="companion-bonus">Perk: {current.perk}</p>
                      <p className="companion-bonus">Support: {current.support.name} — {upgraded ? current.upgrade.supportDescription : current.support.description}</p>
                      {upgraded ? (
                        <p className="companion-bonus companion-upgraded"><Icon name="sparkles" size={14} /> Upgraded · {current.upgrade.name}: {current.upgrade.text}</p>
                      ) : (
                        <p className="companion-roads">Roads shared: {Math.min(roads, COMPANION_ERRAND_ROADS)} / {COMPANION_ERRAND_ROADS}{ready ? ' · request unlocked' : ''}</p>
                      )}
                      {!upgraded && errand && (
                        <div className="companion-errand">
                          <div className="companion-errand-head">
                            <span className="quest-kind kind-main">Personal Request</span>
                            <strong>{errand.title}</strong>
                          </div>
                          <p>{errand.description}</p>
                          <span className="companion-errand-target"><Icon name="compass" size={13} /> {errand.objectiveMet ? 'Done. Claim it in your Journal.' : `Target: ${errand.targetName}`}</span>
                        </div>
                      )}
                      {!upgraded && !errand && ready && (
                        <div className="companion-errand">
                          <div className="companion-errand-head">
                            <span className="quest-kind kind-main">Personal Request</span>
                            <strong>{current.errand.title}</strong>
                          </div>
                          <p>{current.errand.ask}</p>
                          <p className="companion-errand-reward">Reward: {keepsake?.name ?? 'a keepsake'} and {current.upgrade.name} — {current.upgrade.text}</p>
                          <button className="btn btn-primary btn-sm" onClick={() => dispatch({ type: 'ACCEPT_COMPANION_ERRAND' })}>Accept Request</button>
                        </div>
                      )}
                      {!upgraded && !errand && !ready && (
                        <p className="companion-roads-hint">Share {COMPANION_ERRAND_ROADS} roads together to unlock a personal request.</p>
                      )}
                      <button className="btn btn-secondary" onClick={() => dispatch({ type: 'DISMISS_COMPANION' })}>Part Ways</button>
                    </div>
                  );
                }
                const hired = new Set(player.hiredCompanions ?? []);
                return (
                  <div className="companion-grid">
                    {COMPANIONS.map((c) => {
                      const known = hired.has(c.id);
                      const changes = companionChanges(player, c.id);
                      return (
                        <article key={c.id} className="companion-offer">
                          <span className="companion-icon"><Icon name={c.icon} size={22} /></span>
                          <h4>{c.name}</h4>
                          <p>{c.description}</p>
                          <p className="companion-bonus">Grants: {Object.entries(c.statBonuses).map(([k, v]) => `+${v} ${k.charAt(0).toUpperCase() + k.slice(1)}`).join(', ')}.</p>
                          <p className="companion-bonus">Perk: {c.perk}</p>
                          <p className="companion-bonus">Upgrade: {c.upgrade.name} — {c.upgrade.text}</p>
                          <p className="companion-road-line">{player.upgradedCompanions?.includes(c.id) ? `Request complete · keepsake: ${ITEMS[c.keepsake]?.name}` : `Personal request after ${COMPANION_ERRAND_ROADS} roads together · keepsake: ${ITEMS[c.keepsake]?.name}`}</p>
                          {changes.length > 0 ? (
                            <div className="companion-changes">
                              <span className="companion-changes-title">On your sheet:</span>
                              {changes.map((line) => <span key={line} className="companion-change">{line}</span>)}
                            </div>
                          ) : (
                            <p className="companion-changes-empty">No change to your current rolls or numbers.</p>
                          )}
                          <div className="companion-foot">
                            {known ? (
                              <>
                                <span className="shop-price">Hired · free</span>
                                <button className="btn btn-primary btn-sm" onClick={() => dispatch({ type: 'RECRUIT_COMPANION', companionId: c.id })}>
                                  Call Back
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="shop-price">{c.cost} gold</span>
                                <button className="btn btn-primary btn-sm" disabled={gold < c.cost} onClick={() => dispatch({ type: 'RECRUIT_COMPANION', companionId: c.id })}>
                                  {gold < c.cost ? `Need ${c.cost} gold` : 'Recruit'}
                                </button>
                              </>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
