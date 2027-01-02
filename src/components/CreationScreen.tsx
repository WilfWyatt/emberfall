import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Dices, Heart, Minus, Plus, RotateCcw, Shield, Sparkles, Swords } from 'lucide-react';
import { ANCESTRIES, ANCESTRY_MAP, CLASSES, CLASS_MAP, ORIGINS, ORIGIN_MAP, statMod, modStr } from '../game/data';
import { ITEMS } from '../game/items';
import { DEFAULT_DIFFICULTY, DIFFICULTIES, DIFFICULTY_MAP } from '../game/difficulty';
import { derivePlayer, newPlayer, randomName } from '../game/rules';
import { parseSeedInput, randomWorldSeed } from '../game/world';
import { STAT_KEYS, STAT_NAMES } from '../game/types';
import type { AncestryId, ClassId, DifficultyId, Player, StatKey, Stats } from '../game/types';
import Icon from './Icon';

interface Props {
  onBack: () => void;
  onStart: (player: Player, seed: number | null, difficulty: DifficultyId) => void;
}

const ZERO_ALLOC: Stats = { might: 0, agility: 0, vitality: 0, intellect: 0, wisdom: 0, presence: 0 };
const POINT_BUDGET = 8;
const MAX_PER_STAT = 6;

const SUGGESTED: Record<ClassId, Stats> = {
  warrior: { might: 4, agility: 1, vitality: 3, intellect: 0, wisdom: 0, presence: 0 },
  rogue: { might: 0, agility: 4, vitality: 3, intellect: 1, wisdom: 0, presence: 0 },
  mage: { might: 0, agility: 2, vitality: 2, intellect: 4, wisdom: 0, presence: 0 },
  ranger: { might: 0, agility: 4, vitality: 2, intellect: 1, wisdom: 1, presence: 0 },
  cleric: { might: 1, agility: 0, vitality: 3, intellect: 0, wisdom: 4, presence: 0 },
};

const STAT_HINTS: Record<StatKey, string> = {
  might: 'Melee weapons, shields, forcing doors',
  agility: 'Finesse weapons, bows, AC, initiative',
  vitality: 'Health, saves against poison and death',
  intellect: 'Spell attacks, lore, wards and runes',
  wisdom: 'Divine magic, insight, reading people',
  presence: 'Negotiation, nerve, force of will',
};

export default function CreationScreen({ onBack, onStart }: Props) {
  const [name, setName] = useState(() => randomName('human'));
  const [ancestryId, setAncestryId] = useState<AncestryId>('human');
  const [classId, setClassId] = useState<ClassId>('warrior');
  const [originId, setOriginId] = useState('soldier');
  const [originTouched, setOriginTouched] = useState(false);
  const [allocTouched, setAllocTouched] = useState(false);
  const [alloc, setAlloc] = useState<Stats>({ ...ZERO_ALLOC, ...SUGGESTED.warrior });
  const [difficulty, setDifficulty] = useState<DifficultyId>(DEFAULT_DIFFICULTY);
  const [seedText, setSeedText] = useState('');
  const seedCheck = useMemo(() => parseSeedInput(seedText), [seedText]);
  const seedValue = seedCheck.ok ? seedCheck.seed : null;

  const spent = STAT_KEYS.reduce((s, k) => s + alloc[k], 0);
  const pointsLeft = POINT_BUDGET - spent;
  const anc = ANCESTRY_MAP[ancestryId];
  const cls = CLASS_MAP[classId];
  const origin = ORIGIN_MAP[originId];
  const diff = DIFFICULTY_MAP[difficulty];

  const stats: Stats = useMemo(() => {
    const out = { ...ZERO_ALLOC };
    for (const k of STAT_KEYS) out[k] = 10 + alloc[k] + (anc.bonuses[k] ?? 0) + (origin?.stat === k ? 1 : 0);
    return out;
  }, [alloc, anc, origin]);

  const preview: Player = useMemo(
    () => newPlayer({ name: name.trim() || 'Wayfarer', ancestryId, classId, originId, allocated: alloc }),
    [name, ancestryId, classId, originId, alloc],
  );
  const d = derivePlayer(preview);
  const weapon = ITEMS[preview.equipment.weapon];
  const armor = ITEMS[preview.equipment.armor];

  const pickClass = (id: ClassId) => {
    setClassId(id);
    if (!originTouched) {
      const originFor: Record<ClassId, string> = { warrior: 'soldier', rogue: 'urchin', mage: 'scholar', ranger: 'pilgrim', cleric: 'pilgrim' };
      setOriginId(originFor[id]);
    }
    if (!allocTouched) setAlloc({ ...SUGGESTED[id] });
  };

  const changeStat = (k: StatKey, delta: number) => {
    setAllocTouched(true);
    setAlloc((prev) => {
      const next = prev[k] + delta;
      if (next < 0 || next > MAX_PER_STAT) return prev;
      if (delta > 0 && pointsLeft <= 0) return prev;
      return { ...prev, [k]: next };
    });
  };

  const useSuggested = () => {
    setAllocTouched(false);
    setAlloc({ ...SUGGESTED[classId] });
  };
  const resetAlloc = () => {
    // Keep the cleared spread when the class changes; "Use Suggested" restores an automatic spread.
    setAllocTouched(true);
    setAlloc({ ...ZERO_ALLOC });
  };
  const canStart = pointsLeft === 0 && name.trim().length > 0 && seedCheck.ok;

  return (
    <div className="creation-screen">
      <header className="creation-top">
        <button className="btn btn-ghost btn-sm" onClick={onBack}><ArrowLeft size={16} /> Back to Title</button>
        <div className="creation-step"><span>Emberfall</span> · Forge Your Wayfarer</div>
        <div className="creation-top-note">Everything autosaves once you begin</div>
      </header>

      <main className="creation-layout">
        <div className="creation-main">
          <section className="creation-hero">
            <div className="title-kicker">THE ROAD BEGINS WITH A NAME</div>
            <h1>Who walks into the wild?</h1>
            <p>Choose a people, a calling and a past. Spread your eight attribute points with care — they shape every dice roll you will make.</p>
          </section>

          {/* I. Name */}
          <section className="creation-section">
            <div className="creation-section-head"><span className="section-num">I</span><div><h2>Your Name</h2><p>What the bards will argue about spelling.</p></div></div>
            <div className="name-row">
              <input className="text-input name-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={28} placeholder="Enter a name" aria-label="Character name" />
              <button className="btn btn-secondary" onClick={() => setName(randomName(ancestryId))}><Dices size={17} /> Random Name</button>
            </div>
          </section>

          {/* II. Ancestry */}
          <section className="creation-section">
            <div className="creation-section-head"><span className="section-num">II</span><div><h2>Your People</h2><p>Blood remembers what the road forgets.</p></div></div>
            <div className="choice-grid ancestry-grid">
              {ANCESTRIES.map((a) => {
                const active = a.id === ancestryId;
                const bonusText = Object.entries(a.bonuses).map(([k, v]) => `${STAT_NAMES[k as StatKey]} +${v}`).join(' · ');
                return (
                  <button key={a.id} type="button" className={`choice-card ancestry-card ${active ? 'selected' : ''}`} aria-pressed={active} onClick={() => setAncestryId(a.id)}>
                    <div className="choice-card-top">
                      <span className="choice-icon"><Icon name={a.icon} size={22} /></span>
                      <div><h3>{a.name}</h3><span className="choice-epithet">{a.epithet}</span></div>
                      {active && <span className="choice-check"><Check size={14} /></span>}
                    </div>
                    <p>{a.description}</p>
                    <div className="choice-bonus">{bonusText}</div>
                    <ul className="trait-list">
                      {a.traits.map((t) => <li key={t.name}><strong>{t.name}:</strong> {t.desc}</li>)}
                    </ul>
                  </button>
                );
              })}
            </div>
          </section>

          {/* III. Calling */}
          <section className="creation-section">
            <div className="creation-section-head"><span className="section-num">III</span><div><h2>Your Calling</h2><p>How you solve the problem when talking fails.</p></div></div>
            <div className="choice-grid class-grid">
              {CLASSES.map((c) => {
                const active = c.id === classId;
                return (
                  <button key={c.id} type="button" className={`choice-card class-card ${active ? 'selected' : ''}`} aria-pressed={active} onClick={() => pickClass(c.id)} style={{ ['--class-color' as string]: c.color }}>
                    <div className="choice-card-top">
                      <span className="choice-icon class-icon"><Icon name={c.icon} size={24} /></span>
                      <div><h3>{c.name}</h3><span className="choice-epithet">{c.title}</span></div>
                      {active && <span className="choice-check"><Check size={14} /></span>}
                    </div>
                    <p>{c.description}</p>
                    <div className="choice-bonus">{c.primary.map((k) => STAT_NAMES[k]).join(' · ')} · {c.hpBase} HP base</div>
                    <ul className="trait-list">
                      <li><strong>{c.resource.label}:</strong> {c.resource.desc}</li>
                      <li><strong>Gear:</strong> {ITEMS[c.startingWeapon].name}, {ITEMS[c.startingArmor].name}</li>
                    </ul>
                  </button>
                );
              })}
            </div>
          </section>

          {/* IV. Origin */}
          <section className="creation-section">
            <div className="creation-section-head"><span className="section-num">IV</span><div><h2>Your Past</h2><p>What you were before the road called.</p></div></div>
            <div className="choice-grid origin-grid">
              {ORIGINS.map((o) => {
                const active = o.id === originId;
                return (
                  <button key={o.id} type="button" className={`choice-card origin-card ${active ? 'selected' : ''}`} aria-pressed={active} onClick={() => { setOriginId(o.id); setOriginTouched(true); }}>
                    <div className="choice-card-top">
                      <div><h3>{o.name}</h3><span className="choice-epithet">+1 {STAT_NAMES[o.stat]}</span></div>
                      {active && <span className="choice-check"><Check size={14} /></span>}
                    </div>
                    <p>{o.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* V. Attributes */}
          <section className="creation-section">
            <div className="creation-section-head">
              <span className="section-num">V</span>
              <div><h2>Your Attributes</h2><p>Every attribute starts at 10. Each point above 10 is yours to place.</p></div>
              <div className="points-left"><span>{pointsLeft}</span> point{pointsLeft === 1 ? '' : 's'} left</div>
            </div>
            <div className="alloc-toolbar">
              <button className="btn btn-secondary btn-sm" onClick={useSuggested}><Sparkles size={15} /> Use Suggested Spread</button>
              <button className="btn btn-ghost btn-sm" onClick={resetAlloc}><RotateCcw size={15} /> Clear</button>
            </div>
            <div className="alloc-grid">
              {STAT_KEYS.map((k) => {
                const total = stats[k];
                const mod = statMod(total);
                const isPrimary = cls.primary.includes(k);
                return (
                  <div key={k} className={`alloc-row ${isPrimary ? 'primary' : ''}`}>
                    <div className="alloc-label">
                      <span className="alloc-name">{STAT_NAMES[k]}{isPrimary && <em>calling</em>}</span>
                      <span className="alloc-hint">{STAT_HINTS[k]}</span>
                    </div>
                    <div className="alloc-controls">
                      <button type="button" className="step-btn" onClick={() => changeStat(k, -1)} disabled={alloc[k] <= 0} aria-label={`Lower ${STAT_NAMES[k]}`}><Minus size={15} /></button>
                      <span className="alloc-base">10</span>
                      <span className="alloc-plus">+{alloc[k]}</span>
                      <button type="button" className="step-btn" onClick={() => changeStat(k, 1)} disabled={alloc[k] >= MAX_PER_STAT || pointsLeft <= 0} aria-label={`Raise ${STAT_NAMES[k]}`}><Plus size={15} /></button>
                    </div>
                    <div className="alloc-total">
                      <strong>{total}</strong>
                      <span>{modStr(mod)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="alloc-footnote">Ancestry and past already add their bonuses above. Higher attributes raise your modifiers: 12–13 is +1, 14–15 is +2, 16–17 is +3, 18–19 is +4.</p>
          </section>

          {/* VI. Difficulty */}
          <section className="creation-section">
            <div className="creation-section-head"><span className="section-num">VI</span><div><h2>Your Difficulty</h2><p>How hard the road fights back. This choice is fixed for the journey.</p></div></div>
            <div className="choice-grid origin-grid" role="group" aria-label="Difficulty">
              {DIFFICULTIES.map((d) => {
                const active = d.id === difficulty;
                return (
                  <button key={d.id} type="button" className={`choice-card ${active ? 'selected' : ''}`} aria-pressed={active} onClick={() => setDifficulty(d.id)}>
                    <div className="choice-card-top">
                      <div><h3>{d.name}</h3><span className="choice-epithet">{d.tagline}</span></div>
                      {active && <span className="choice-check"><Check size={14} /></span>}
                    </div>
                    <p>{d.description}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="creation-summary">
          <div className="summary-card">
            <div className="summary-kicker">YOUR WAYFARER</div>
            <div className="summary-identity">
              <span className="summary-crest" style={{ ['--class-color' as string]: cls.color }}><Icon name={cls.icon} size={26} /></span>
              <div>
                <h2>{name.trim() || 'Unnamed Wayfarer'}</h2>
                <p>{anc.name} {cls.title} · {origin?.name ?? 'Wanderer'}</p>
              </div>
            </div>

            <div className="summary-stats">
              <div><span>HP</span><strong><Heart size={14} /> {d.maxHp}</strong></div>
              <div><span>AC</span><strong><Shield size={14} /> {d.ac}</strong></div>
              <div><span>{d.resourceLabel}</span><strong><Sparkles size={14} /> {d.maxResource}</strong></div>
              <div><span>Initiative</span><strong>{modStr(d.initiative)}</strong></div>
              <div><span>Weapon Attack</span><strong><Swords size={14} /> {modStr(d.weaponAttackMod)}</strong></div>
              <div><span>Spell Attack</span><strong>{modStr(d.prof + d.spellMod + d.passives.spellBonus)}</strong></div>
            </div>

            <div className="summary-block">
              <h3>Attributes</h3>
              <div className="summary-attr-grid">
                {STAT_KEYS.map((k) => (
                  <div key={k} className={cls.primary.includes(k) ? 'primary' : ''}>
                    <span>{STAT_NAMES[k].slice(0, 3).toUpperCase()}</span>
                    <strong>{stats[k]}</strong>
                    <em>{modStr(statMod(stats[k]))}</em>
                  </div>
                ))}
              </div>
              <p className="summary-note">Checks add your modifier plus any ancestry bonus. The d20 decides the rest.</p>
            </div>

            <div className="summary-block">
              <h3>Starting Gear</h3>
              <ul className="summary-list">
                <li><Icon name={weapon?.icon ?? 'sword'} size={15} /> {weapon?.name}</li>
                <li><Icon name={armor?.icon ?? 'armor'} size={15} /> {armor?.name}</li>
                {preview.inventory.map((it) => <li key={it.id}><Icon name={ITEMS[it.id]?.icon ?? 'pouch'} size={15} /> {ITEMS[it.id]?.name} ×{it.qty}</li>)}
                <li><Icon name="coin" size={15} /> {preview.gold} gold · {preview.rations} rations</li>
              </ul>
            </div>

            <div className="summary-block">
              <h3>Difficulty</h3>
              <p className="summary-note"><strong>{diff.name}.</strong> {diff.description}</p>
            </div>

            <div className="summary-block seed-block">
              <h3>World Seed</h3>
              <div className="seed-row">
                <input
                  className="text-input seed-input"
                  value={seedText}
                  onChange={(e) => setSeedText(e.target.value)}
                  maxLength={40}
                  placeholder="Empty for a new world"
                  aria-label="World seed"
                  spellCheck={false}
                  autoComplete="off"
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSeedText(String(randomWorldSeed()))}>
                  <Dices size={15} /> Random
                </button>
              </div>
              {seedCheck.ok ? (
                <p className="seed-hint">
                  {seedValue === null
                    ? 'A new random world will be made when you begin.'
                    : `Your journey will use world seed ${seedValue}. Paste a seed from another player to share their map.`}
                </p>
              ) : (
                <p className="seed-error" role="alert">{seedCheck.error}</p>
              )}
            </div>

            <div className="summary-block">
              <h3>People &amp; Past</h3>
              <ul className="summary-traits">
                {anc.traits.map((t) => <li key={t.name}><strong>{t.name}.</strong> {t.desc}</li>)}
                <li><strong>{origin?.name}.</strong> +1 {origin ? STAT_NAMES[origin.stat] : 'attribute'}.</li>
              </ul>
            </div>

            <button className="btn btn-primary btn-lg summary-begin" disabled={!canStart} onClick={() => onStart(newPlayer({ name: name.trim(), ancestryId, classId, originId, allocated: alloc }), seedValue, difficulty)}>
              {!seedCheck.ok ? 'Fix the Seed' : pointsLeft > 0 ? `Spend ${pointsLeft} more point${pointsLeft === 1 ? '' : 's'}` : !name.trim() ? 'Enter a Name' : 'Begin Your Journey'} <ChevronRight size={19} />
            </button>
            <p className="summary-footnote">Your world is generated when you begin. It is saved in this browser after every action. Your world seed is shown in the game menu.</p>
          </div>
        </aside>
      </main>
    </div>
  );
}
