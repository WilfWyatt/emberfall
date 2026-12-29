import { useSyncExternalStore } from 'react';

/** Music states. 'none' stops both tracks. */
export type MusicMode = 'ambient' | 'battle' | 'none';

export type SfxName = 'click' | 'hit' | 'hurt' | 'crit' | 'miss' | 'heal' | 'coin' | 'deny' | 'victory' | 'defeat';

export interface AudioSettings {
  music: boolean;
  sfx: boolean;
  /** Master volume, 0 to 100. */
  volume: number;
  muted: boolean;
}

const STORAGE_KEY = 'emberfall_audio_v1';
const DEFAULT_SETTINGS: AudioSettings = { music: true, sfx: true, volume: 70, muted: false };

// Relative to the page, so the game finds its sounds on any sub-path (for example GitHub Pages).
const audioSrc = (file: string): string => `${import.meta.env.BASE_URL}audio/${file}`;

const MUSIC_TRACKS: Record<'ambient' | 'battle', { src: string; gain: number }> = {
  ambient: { src: audioSrc('ambient.mp3'), gain: 0.6 },
  battle: { src: audioSrc('battle.mp3'), gain: 0.78 },
};

const SFX: Record<SfxName, { src: string; gain: number }> = {
  click: { src: audioSrc('click.mp3'), gain: 0.55 },
  hit: { src: audioSrc('hit.mp3'), gain: 0.8 },
  hurt: { src: audioSrc('hurt.mp3'), gain: 0.85 },
  crit: { src: audioSrc('crit.mp3'), gain: 0.9 },
  miss: { src: audioSrc('miss.mp3'), gain: 0.6 },
  heal: { src: audioSrc('heal.mp3'), gain: 0.7 },
  coin: { src: audioSrc('coin.mp3'), gain: 0.65 },
  deny: { src: audioSrc('deny.mp3'), gain: 0.55 },
  victory: { src: audioSrc('victory.mp3'), gain: 0.8 },
  defeat: { src: audioSrc('defeat.mp3'), gain: 0.8 },
};

const TICK_MS = 40;
const FADE_STEP = 0.07;

interface MusicTrack {
  el: HTMLAudioElement;
  level: number;
  target: number;
  blocked: boolean;
  pendingPlay: boolean;
}

function loadSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return { ...DEFAULT_SETTINGS };
    const saved = data as Partial<AudioSettings>;
    return {
      music: typeof saved.music === 'boolean' ? saved.music : DEFAULT_SETTINGS.music,
      sfx: typeof saved.sfx === 'boolean' ? saved.sfx : DEFAULT_SETTINGS.sfx,
      volume:
        typeof saved.volume === 'number' && Number.isFinite(saved.volume)
          ? Math.max(0, Math.min(100, Math.round(saved.volume)))
          : DEFAULT_SETTINGS.volume,
      muted: typeof saved.muted === 'boolean' ? saved.muted : DEFAULT_SETTINGS.muted,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Maps 0–100 to a gain that sounds even across the slider. */
function volumeCurve(volume: number): number {
  return (Math.max(0, Math.min(100, volume)) / 100) ** 1.6;
}

class AudioManager {
  private settings: AudioSettings = loadSettings();
  private snapshot: AudioSettings = { ...this.settings };
  private listeners = new Set<() => void>();
  private mode: MusicMode = 'none';
  private tracks: Partial<Record<'ambient' | 'battle', MusicTrack>> = {};
  private sfxEls: Partial<Record<SfxName, HTMLAudioElement>> = {};
  private timer: number | null = null;
  private gestureArmed = false;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AudioSettings => this.snapshot;

  setMusic(mode: MusicMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode === 'battle') {
      const track = this.tracks.battle;
      if (track) {
        try {
          track.el.currentTime = 0;
        } catch {
          // The track is not loaded yet; it will start from the beginning.
        }
      }
    }
    this.update();
  }

  playSfx(name: SfxName): void {
    if (typeof window === 'undefined') return;
    if (!this.settings.sfx || this.settings.muted || this.settings.volume <= 0) return;
    const def = SFX[name];
    let el = this.sfxEls[name];
    if (!el) {
      el = new Audio(def.src);
      el.preload = 'auto';
      this.sfxEls[name] = el;
    }
    try {
      el.volume = Math.min(1, volumeCurve(this.settings.volume) * def.gain);
      el.currentTime = 0;
      el.play().catch(() => {
        // Blocked until the player interacts with the page; the next click will play it.
      });
    } catch {
      // Ignore audio errors so the game keeps working.
    }
  }

  setMusicEnabled(value: boolean): void {
    this.commit({ ...this.settings, music: value });
  }

  setSfxEnabled(value: boolean): void {
    this.commit({ ...this.settings, sfx: value });
  }

  setVolume(value: number): void {
    const volume = Math.max(0, Math.min(100, Math.round(value)));
    this.commit({ ...this.settings, volume, muted: volume > 0 ? false : this.settings.muted });
  }

  setMuted(value: boolean): void {
    this.commit({ ...this.settings, muted: value });
  }

  private commit(next: AudioSettings): void {
    this.settings = next;
    this.snapshot = { ...next };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The choice still applies for this session when storage is blocked.
    }
    this.listeners.forEach((listener) => listener());
    this.update();
  }

  private ensureTrack(name: 'ambient' | 'battle'): MusicTrack {
    const existing = this.tracks[name];
    if (existing) return existing;
    const el = new Audio(MUSIC_TRACKS[name].src);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    const track: MusicTrack = { el, level: 0, target: 0, blocked: false, pendingPlay: false };
    el.addEventListener('error', () => {
      track.blocked = true;
    });
    this.tracks[name] = track;
    return track;
  }

  private update(): void {
    const master =
      this.settings.muted || !this.settings.music ? 0 : volumeCurve(this.settings.volume);
    for (const name of ['ambient', 'battle'] as const) {
      const want = this.mode === name ? master * MUSIC_TRACKS[name].gain : 0;
      if (want > 0) {
        this.ensureTrack(name).target = want;
      } else if (this.tracks[name]) {
        this.tracks[name]!.target = 0;
      }
    }
    const busy = (['ambient', 'battle'] as const).some((name) => {
      const t = this.tracks[name];
      if (!t) return false;
      if (Math.abs(t.target - t.level) > 0.001) return true;
      if (t.target > 0) return !t.blocked && (t.el.paused || t.pendingPlay);
      return t.level > 0.001 || !t.el.paused;
    });
    if (busy) this.startTicker();
    else this.stopTicker();
  }

  private startTicker(): void {
    if (this.timer !== null || typeof window === 'undefined') return;
    this.timer = window.setInterval(this.tick, TICK_MS);
  }

  private stopTicker(): void {
    if (this.timer === null) return;
    window.clearInterval(this.timer);
    this.timer = null;
  }

  private tick = (): void => {
    let busy = false;
    for (const name of ['ambient', 'battle'] as const) {
      const t = this.tracks[name];
      if (!t) continue;
      const diff = t.target - t.level;
      if (Math.abs(diff) > 0.001) {
        t.level = Math.max(0, Math.min(1, t.level + Math.max(-FADE_STEP, Math.min(FADE_STEP, diff))));
        t.el.volume = t.level;
        busy = true;
      }
      if (t.target > 0) {
        if (t.el.paused && !t.blocked && !t.pendingPlay) {
          t.pendingPlay = true;
          try {
            t.el.play().then(
              () => {
                t.pendingPlay = false;
              },
              () => {
                t.pendingPlay = false;
                t.blocked = true;
                this.armGesture();
              },
            );
          } catch {
            t.pendingPlay = false;
            t.blocked = true;
            this.armGesture();
          }
        }
        if (!t.el.paused || t.pendingPlay) busy = true;
      } else if (t.level <= 0.001 && !t.el.paused) {
        t.el.pause();
      }
    }
    if (!busy) this.stopTicker();
  };

  /** Browsers block sound before the first click or key press. Retry then. */
  private armGesture(): void {
    if (this.gestureArmed || typeof window === 'undefined') return;
    this.gestureArmed = true;
    const unlock = () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
      this.gestureArmed = false;
      for (const name of ['ambient', 'battle'] as const) {
        const t = this.tracks[name];
        if (t) {
          t.blocked = false;
          t.pendingPlay = false;
        }
      }
      this.update();
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
  }
}

export const audio = new AudioManager();

/** Switch the looping music track. */
export function setMusicMode(mode: MusicMode): void {
  audio.setMusic(mode);
}

/** Play a one-shot sound effect when sound effects are on. */
export function playSfx(name: SfxName): void {
  audio.playSfx(name);
}

export interface AudioControls {
  settings: AudioSettings;
  setMusicEnabled: (value: boolean) => void;
  setSfxEnabled: (value: boolean) => void;
  setVolume: (value: number) => void;
  setMuted: (value: boolean) => void;
}

export function useAudioSettings(): AudioControls {
  const settings = useSyncExternalStore(audio.subscribe, audio.getSnapshot, audio.getSnapshot);
  return {
    settings,
    setMusicEnabled: (value) => audio.setMusicEnabled(value),
    setSfxEnabled: (value) => audio.setSfxEnabled(value),
    setVolume: (value) => audio.setVolume(value),
    setMuted: (value) => audio.setMuted(value),
  };
}
