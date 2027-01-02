import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Copy, Keyboard, Map, RotateCcw, Save, Swords, Trash2, Type, Upload, Volume2, VolumeX, X } from 'lucide-react';
import Icon from './Icon';
import RestoreForm from './RestoreForm';
import { useDialogFocus } from './useDialogFocus';
import { useAudioSettings } from '../game/audio';
import { encodeSaveCode } from '../game/backup';
import { WAYSTONE_TRAVEL_HOURS } from '../game/engine';
import { COMPANION_GOLD_SHARE_PCT } from '../game/companions';
import { dayCount, difficultyOf } from '../game/difficulty';
import { TEXT_SIZE_OPTIONS, applyTextSize, loadTextSize, saveTextSize, type TextSize } from '../game/prefs';
import type { GameState } from '../game/types';

interface Props {
  state: GameState;
  onClose: () => void;
  onExit: () => void;
  onDelete: () => void;
  onRestored: (state: GameState) => void;
}

export default function MenuModal({ state, onClose, onExit, onDelete, onRestored }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [backup, setBackup] = useState<{ code: string | null; copied: boolean; msg: string | null; err: string | null }>({ code: null, copied: false, msg: null, err: null });
  const [textSize, setTextSize] = useState<TextSize>(loadTextSize);
  const [seedCopy, setSeedCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const seedTimer = useRef<number | null>(null);
  const { settings: audio, setMusicEnabled, setSfxEnabled, setVolume, setMuted } = useAudioSettings();
  const dialogRef = useDialogFocus<HTMLDivElement>();
  const diff = difficultyOf(state);
  const defeatDaysText = diff.defeatDaysLost === 0 ? 'no days' : dayCount(diff.defeatDaysLost);

  useEffect(() => () => {
    if (seedTimer.current !== null) window.clearTimeout(seedTimer.current);
  }, []);

  const copySeed = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(state.world.seed));
        ok = true;
      }
    } catch {
      ok = false;
    }
    setSeedCopy(ok ? 'copied' : 'failed');
    if (seedTimer.current !== null) window.clearTimeout(seedTimer.current);
    seedTimer.current = window.setTimeout(() => setSeedCopy('idle'), 2600);
  };

  const chooseTextSize = (size: TextSize) => {
    setTextSize(size);
    applyTextSize(size);
    saveTextSize(size);
  };

  const createCode = async () => {
    setBackup({ code: null, copied: false, msg: null, err: null });
    try {
      const code = await encodeSaveCode(state);
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(code);
          copied = true;
        }
      } catch {
        copied = false;
      }
      setBackup({
        code,
        copied,
        msg: copied ? 'Save code copied to your clipboard. Keep it somewhere safe, like a note to yourself.' : 'Your save code is ready below. Select all of it and copy it somewhere safe.',
        err: null,
      });
    } catch {
      setBackup({ code: null, copied: false, msg: null, err: 'This browser could not create a save code.' });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} className="modal sheet-modal menu-modal" role="dialog" aria-modal="true" aria-label="Menu">
        <header className="modal-head sheet-head">
          <div className="sheet-crest menu"><Icon name="compass" size={28} /></div>
          <div className="modal-title-block">
            <div className="modal-kicker">EMBERS ON THE ROAD</div>
            <h2>Menu</h2>
            <p>{state.player.name} · Level {state.player.level} · Day {state.day} · {diff.name}</p>
          </div>
          <button className="icon-btn modal-close" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </header>

        <div className="sheet-body">
          <section className="sheet-section">
            <h3 className="sheet-heading">Journey So Far</h3>
            <div className="stat-tile-grid menu-stats">
              <div><span>Battles Won</span><strong>{state.stats.battlesWon}</strong></div>
              <div><span>Enemies Slain</span><strong>{state.stats.enemiesSlain}</strong></div>
              <div><span>Steps Walked</span><strong>{state.stats.stepsWalked}</strong></div>
              <div><span>Tiles Explored</span><strong>{state.stats.tilesVisited}</strong></div>
              <div><span>Sites Cleared</span><strong>{state.stats.sitesCleared}</strong></div>
              <div><span>Events Seen</span><strong>{state.stats.eventsSeen}</strong></div>
              <div><span>Jobs Completed</span><strong>{state.stats.questsCompleted}</strong></div>
              <div><span>Gold Earned</span><strong>{state.stats.goldEarned}</strong></div>
              <div><span>Critical Hits</span><strong>{state.stats.crits}</strong></div>
              <div><span>Times Fallen</span><strong>{state.stats.deaths}</strong></div>
            </div>
          </section>

          <section className="sheet-section">
            <h3 className="sheet-heading"><Map size={16} /> World Seed</h3>
            <div className="seed-share">
              <code className="seed-share-value">{state.world.seed}</code>
              <button type="button" className="btn btn-secondary btn-sm" onClick={copySeed}>
                {seedCopy === 'copied' ? <Check size={15} /> : <Copy size={15} />} {seedCopy === 'copied' ? 'Copied' : 'Copy Seed'}
              </button>
            </div>
            <p className="save-note">Share this seed with a friend. Paste it in the World Seed box when you begin a new journey to get the same map.</p>
            {seedCopy === 'copied' && <p className="backup-msg" role="status">World seed copied to your clipboard.</p>}
            {seedCopy === 'failed' && <p className="restore-error" role="alert">This browser could not copy the seed. Select the number and copy it yourself.</p>}
          </section>

          <section className="sheet-section">
            <h3 className="sheet-heading"><BookOpen size={16} /> How to Play</h3>
            <div className="howto-grid">
              <div><span><Map size={15} /> Travel</span><p>Click any land tile on the map, then press Travel Here. Each step costs 2 hours. Water is impassable. Roads can bring random encounters. Attune to a waystone to bind it. At a bound waystone you can fast travel to any other bound waystone in {WAYSTONE_TRAVEL_HOURS} hours, with no road encounters.</p></div>
              <div><span><Icon name="eye" size={15} /> Search</span><p>Search your current area for events, loot, or a site to explore. Unexplored lairs, ruins and shrines are entered the same way.</p></div>
              <div><span><Icon name="camp" size={15} /> Camp</span><p>Spend 1 ration and 8 hours to restore all HP and reserve. Sometimes the night has other plans.</p></div>
              <div><span><Swords size={15} /> Battles</span><p>You get one action and one bonus action each turn. Read each foe's “Next” intent, pick a target, and watch status effects. Guard forces disadvantage on attacks against you.</p></div>
              <div><span><Icon name="town" size={15} /> Towns</span><p>Rest at the inn, buy and sell at the market, pray or seek healing at the temple, and take jobs from the rumor board. Arriving makes a town your new sanctuary. Hire companions from the Companion tab. A hired companion can be called back in any town for free, and takes {COMPANION_GOLD_SHARE_PCT}% of the gold you earn from battles, events, and jobs while traveling with you.</p></div>
              <div><span><Icon name="crown" size={15} /> Main Quest</span><p>Ask Steward Marda Thorne in Hearthglen about the Sundered Crown. Follow the crown mark on your map, defeat the Ashen Hierophant at The Ashen Spire, then face the Hollow King at The Hollow Throne. Win the final fight to reforge the crown. After that, the epilogue begins: silence the echoes at both story sites and take Marda Thorne's three Crown's Hunts from the Hearthglen board to earn the Reforged Crown.</p></div>
              <div><span><Icon name="heart" size={15} /> Falling</span><p>Defeat is not the end. You wake at your sanctuary, losing {Math.round(diff.defeatGoldPct * 100)}% of your gold and {defeatDaysText} of time ({diff.name}). You never lose items or levels.</p></div>
              <div><span><Keyboard size={15} /> Keys</span><p>Press <kbd>C</kbd> for your character sheet, <kbd>I</kbd> for your pack, or <kbd>J</kbd> for your journal. Press the same key again, or Esc, to close it.</p></div>
            </div>
          </section>

          <section className="sheet-section">
            <h3 className="sheet-heading"><Type size={16} /> Display</h3>
            <div className="pref-row">
              <div>
                <strong>Text Size</strong>
                <p>Make the words larger across the whole game. Your choice is kept on this device.</p>
              </div>
              <div className="pref-options" role="group" aria-label="Text size">
                {TEXT_SIZE_OPTIONS.map((o) => (
                  <button
                    key={o.id}
                    className={`btn btn-sm ${textSize === o.id ? 'btn-primary' : 'btn-secondary'}`}
                    aria-pressed={textSize === o.id}
                    onClick={() => chooseTextSize(o.id)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="sheet-section">
            <h3 className="sheet-heading"><Volume2 size={16} /> Sound</h3>
            <div className="sound-prefs">
              <div className="pref-row">
                <div>
                  <strong>Music</strong>
                  <p>Quiet road music while you travel, and drums when blades are drawn.</p>
                </div>
                <div className="pref-options" role="group" aria-label="Music">
                  <button type="button" className={`btn btn-sm ${audio.music ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={audio.music} onClick={() => setMusicEnabled(true)}>On</button>
                  <button type="button" className={`btn btn-sm ${!audio.music ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={!audio.music} onClick={() => setMusicEnabled(false)}>Off</button>
                </div>
              </div>
              <div className="pref-row">
                <div>
                  <strong>Sound Effects</strong>
                  <p>Hits, critical hits, heals, coins and menu clicks.</p>
                </div>
                <div className="pref-options" role="group" aria-label="Sound effects">
                  <button type="button" className={`btn btn-sm ${audio.sfx ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={audio.sfx} onClick={() => setSfxEnabled(true)}>On</button>
                  <button type="button" className={`btn btn-sm ${!audio.sfx ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={!audio.sfx} onClick={() => setSfxEnabled(false)}>Off</button>
                </div>
              </div>
              <div className="pref-row">
                <div>
                  <strong>Volume</strong>
                  <p>Turn all music and sounds up or down. Your choice is kept on this device.</p>
                </div>
                <div className="volume-control">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={audio.volume}
                    aria-label="Volume"
                    onChange={(e) => setVolume(Number(e.target.value))}
                  />
                  <span className="volume-value">{audio.volume}%</span>
                </div>
              </div>
              <div className="pref-row">
                <div>
                  <strong>{audio.muted ? 'Sound is muted' : 'Mute everything'}</strong>
                  <p>{audio.muted ? 'No music or sound effects will play until you unmute.' : 'Silence all music and sound effects in one click.'}</p>
                </div>
                <button type="button" className={`btn btn-sm ${audio.muted ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={audio.muted} onClick={() => setMuted(!audio.muted)}>
                  {audio.muted ? <Volume2 size={15} /> : <VolumeX size={15} />} {audio.muted ? 'Unmute' : 'Mute'}
                </button>
              </div>
            </div>
          </section>

          <section className="sheet-section menu-actions">
            <h3 className="sheet-heading">Save &amp; Options</h3>
            <p className="save-note"><Save size={14} /> Your journey saves to this browser after every action. There is no manual save needed.</p>
            <div className="menu-button-row">
              <button className="btn btn-primary" onClick={onClose}>Resume Journey</button>
              <button className="btn btn-secondary" onClick={onExit}><RotateCcw size={16} /> Return to Title</button>
              {!confirmDelete ? (
                <button className="btn btn-ghost danger-text" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete Save</button>
              ) : null}
            </div>
            {confirmDelete && (
              <div className="delete-confirm" role="alertdialog" aria-label="Confirm delete save">
                <p><strong>Delete this journey for good?</strong> Your hero, world, gear and jobs will be erased from this browser. This cannot be undone.</p>
                <div className="menu-button-row">
                  <button className="btn btn-danger" onClick={onDelete}><Trash2 size={16} /> Yes, Delete Forever</button>
                  <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Keep My Journey</button>
                </div>
              </div>
            )}
            <div className="backup-block">
              <h4 className="backup-title">Backup &amp; Restore</h4>
              <p className="backup-intro">Create a save code and keep it in a note or message. Paste that code later to bring your journey back here, or on another device.</p>
              <div className="menu-button-row">
                <button className="btn btn-secondary" onClick={createCode}><Copy size={16} /> Create Save Code</button>
                {!restoring && (
                  <button className="btn btn-ghost" onClick={() => { setRestoring(true); setBackup({ code: null, copied: false, msg: null, err: null }); }}>
                    <Upload size={16} /> Restore from Code
                  </button>
                )}
              </div>
              {backup.msg && <p className="backup-msg" role="status">{backup.msg}</p>}
              {backup.err && <p className="restore-error" role="alert">{backup.err}</p>}
              {backup.code && !backup.copied && (
                <div className="backup-code">
                  <label className="restore-label" htmlFor="backup-code">Your save code</label>
                  <textarea id="backup-code" className="restore-input" readOnly value={backup.code} rows={3} onFocus={(e) => e.currentTarget.select()} />
                </div>
              )}
              {restoring && <RestoreForm onRestored={onRestored} onCancel={() => setRestoring(false)} />}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
