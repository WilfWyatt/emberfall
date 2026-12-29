import { useEffect, useState } from 'react';
import { ChevronRight, ClipboardPaste, Dices, Footprints, Map, RotateCcw, Shield, Sparkles, Swords, Volume2, VolumeX, X } from 'lucide-react';
import RestoreForm from './RestoreForm';
import { useDialogFocus } from './useDialogFocus';
import hero from '../assets/hero.png';
import { useAudioSettings } from '../game/audio';
import type { GameState } from '../game/types';

export interface SaveSummary {
  name: string;
  className: string;
  ancestry: string;
  level: number;
  day: number;
  location: string;
}

interface Props {
  hasSave: boolean;
  summary: SaveSummary | null;
  onContinue: () => void;
  onNew: () => void;
  onRestore: (state: GameState) => void;
}

export default function TitleScreen({ hasSave, summary, onContinue, onNew, onRestore }: Props) {
  const [confirmNew, setConfirmNew] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const restoreRef = useDialogFocus<HTMLDivElement>(restoreOpen);
  const { settings: audioSettings, setMuted } = useAudioSettings();

  useEffect(() => {
    if (!restoreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setRestoreOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [restoreOpen]);

  return (
    <div className="title-screen">
      <div className="title-bg" style={{ backgroundImage: `url(${hero})` }} aria-hidden="true" />
      <div className="title-vignette" aria-hidden="true" />
      <div className="title-grain" aria-hidden="true" />

      <header className="title-top">
        <div className="brand-mark">
          <span className="brand-sigil"><Sparkles size={14} /></span>
          <span>A text RPG of the Sundered Realm</span>
        </div>
        <div className="title-top-right">
          <div className="title-top-note">Single player · Autosaves as you play</div>
          <button
            type="button"
            className="title-sound-btn"
            onClick={() => setMuted(!audioSettings.muted)}
            aria-label={audioSettings.muted ? 'Unmute sound' : 'Mute sound'}
            aria-pressed={audioSettings.muted}
            title={audioSettings.muted ? 'Unmute sound' : 'Mute sound'}
          >
            {audioSettings.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      <main className="title-content">
        <div className="title-kicker">CHRONICLES OF THE SUNDERED REALM</div>
        <h1 className="title-logo" aria-label="Emberfall">
          <span className="logo-ember">EMBER</span><span className="logo-fall">FALL</span>
        </h1>
        <p className="title-tagline">
          A thousand roads. One crown, broken into a thousand pieces.
          <br />
          Every choice rolls the dice.
        </p>

        <div className="title-actions">
          {hasSave && summary ? (
            <>
              <button className="btn btn-primary btn-xl" onClick={onContinue}>
                <span className="btn-stack">
                  <span className="btn-eyebrow">Continue Journey</span>
                  <span className="btn-detail">
                    {summary.name} · Level {summary.level} {summary.ancestry} {summary.className} · Day {summary.day} · {summary.location}
                  </span>
                </span>
                <ChevronRight size={22} />
              </button>
              {!confirmNew ? (
                <button className="btn btn-ghost btn-lg" onClick={() => setConfirmNew(true)}>
                  <RotateCcw size={17} /> Begin a New Journey
                </button>
              ) : (
                <div className="title-confirm" role="alertdialog" aria-label="Overwrite save">
                  <p>A new journey replaces your saved game. This cannot be undone.</p>
                  <div className="title-confirm-actions">
                    <button className="btn btn-danger btn-sm" onClick={() => { setConfirmNew(false); onNew(); }}>Replace Save &amp; Begin</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setConfirmNew(false)}>Keep My Save</button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <button className="btn btn-primary btn-xl" onClick={onNew}>
                <span className="btn-stack">
                  <span className="btn-eyebrow">Begin a New Journey</span>
                  <span className="btn-detail">Forge a hero, step onto the map, and see where the road takes you.</span>
                </span>
                <ChevronRight size={22} />
              </button>
              <div className="title-actions-note"><Dices size={15} /> A fresh world is generated for every new journey.</div>
            </>
          )}
          <button className="btn btn-ghost title-restore" onClick={() => setRestoreOpen(true)}>
            <ClipboardPaste size={15} /> Restore from backup code
          </button>
        </div>

        <section className="title-features" aria-label="Game features">
          <article className="title-feature">
            <span className="feature-icon"><Swords size={20} /></span>
            <div>
              <h2>D20 Battles</h2>
              <p>Attack rolls, saving throws, critical hits, status conditions, bonus actions and telegraphed enemy intents.</p>
            </div>
          </article>
          <article className="title-feature">
            <span className="feature-icon"><Map size={20} /></span>
            <div>
              <h2>A Living Map</h2>
              <p>Click any land tile to travel. Discover towns, shrines, ruins and lairs across a freshly generated continent.</p>
            </div>
          </article>
          <article className="title-feature">
            <span className="feature-icon"><Footprints size={20} /></span>
            <div>
              <h2>Your Own Tale</h2>
              <p>Take jobs from rumor boards, bargain with strangers, and meet encounters assembled fresh for every road.</p>
            </div>
          </article>
        </section>
      </main>

      <footer className="title-footer">
        <span><Shield size={13} /> Five callings · Five ancestries · Twelve levels</span>
        <span>Best with headphones and a long evening.</span>
      </footer>

      {restoreOpen && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setRestoreOpen(false); }}>
          <div ref={restoreRef} tabIndex={-1} className="modal restore-modal" role="dialog" aria-modal="true" aria-label="Restore journey from backup code">
            <header className="modal-head sheet-head">
              <div className="sheet-crest menu"><ClipboardPaste size={26} /></div>
              <div className="modal-title-block">
                <div className="modal-kicker">FROM A SAVED CODE</div>
                <h2>Restore Journey</h2>
                <p>Paste a save code you made with “Create Save Code” in the game menu.</p>
              </div>
              <button className="icon-btn modal-close" onClick={() => setRestoreOpen(false)} aria-label="Close restore"><X size={20} /></button>
            </header>
            <div className="sheet-body">
              <RestoreForm onRestored={onRestore} onCancel={() => setRestoreOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
