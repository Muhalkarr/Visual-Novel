import { loadStudioModulePrefs, StudioModulePrefs } from '../types/studioGameSchema';

export type Retro8BitSfxId =
  | 'vn_hover'
  | 'vn_click'
  | 'vn_confirm'
  | 'vn_back'
  | 'vn_tab'
  | 'vn_choice_safe'
  | 'vn_choice_risky'
  | 'vn_unlock';

export type RetroSfxMoodId = 'standard' | 'horror' | 'romantic' | 'action';

export interface Retro8BitToneStep {
  freqHz: number;
  endFreqHz?: number;
  waveform: OscillatorType;
  delaySec: number;
  durationSec: number;
  gainPeak: number;
}

export interface Retro8BitSfxAsset {
  id: Retro8BitSfxId;
  label: string;
  chipPreset: string;
  steps: Retro8BitToneStep[];
}

export interface RetroSfxMoodPreset {
  id: RetroSfxMoodId;
  label: string;
  shortLabel: string;
  description: string;
  chipSignature: string;
  accentColor: string;
  assets: Record<Retro8BitSfxId, Retro8BitSfxAsset>;
}

const RETRO_SFX_MOOD_STORAGE_KEY = 'flame_studio_retro_sfx_mood_v1';
const RETRO_SFX_MOOD_EVENT = 'retro_sfx_mood_updated';

export const RETRO_8BIT_SFX_ASSETS: Record<Retro8BitSfxId, Retro8BitSfxAsset> = {
  vn_hover: {
    id: 'vn_hover',
    label: 'Hover',
    chipPreset: 'NES Pulse 25% Pip',
    steps: [
      { freqHz: 587.33, endFreqHz: 659.25, waveform: 'triangle', delaySec: 0, durationSec: 0.028, gainPeak: 0.036 },
    ],
  },
  vn_click: {
    id: 'vn_click',
    label: 'Click',
    chipPreset: '8-Bit Square Click',
    steps: [
      { freqHz: 783.99, waveform: 'square', delaySec: 0, durationSec: 0.032, gainPeak: 0.048 },
      { freqHz: 1046.5, waveform: 'square', delaySec: 0.026, durationSec: 0.045, gainPeak: 0.042 },
    ],
  },
  vn_confirm: {
    id: 'vn_confirm',
    label: 'Confirm',
    chipPreset: 'Famicom Select Chime',
    steps: [
      { freqHz: 659.25, waveform: 'square', delaySec: 0, durationSec: 0.048, gainPeak: 0.055 },
      { freqHz: 987.77, waveform: 'square', delaySec: 0.042, durationSec: 0.075, gainPeak: 0.055 },
    ],
  },
  vn_back: {
    id: 'vn_back',
    label: 'Back',
    chipPreset: 'Retro Low Square Drop',
    steps: [
      { freqHz: 440, waveform: 'square', delaySec: 0, durationSec: 0.05, gainPeak: 0.052 },
      { freqHz: 311.13, waveform: 'square', delaySec: 0.045, durationSec: 0.08, gainPeak: 0.046 },
    ],
  },
  vn_tab: {
    id: 'vn_tab',
    label: 'Tab',
    chipPreset: 'Chip Pulse Step',
    steps: [
      { freqHz: 739.99, waveform: 'square', delaySec: 0, durationSec: 0.036, gainPeak: 0.046 },
      { freqHz: 880, waveform: 'triangle', delaySec: 0.03, durationSec: 0.05, gainPeak: 0.042 },
    ],
  },
  vn_choice_safe: {
    id: 'vn_choice_safe',
    label: 'Safe Choice',
    chipPreset: 'Chiptune Triad Confirm',
    steps: [
      { freqHz: 587.33, waveform: 'square', delaySec: 0, durationSec: 0.055, gainPeak: 0.058 },
      { freqHz: 880, waveform: 'square', delaySec: 0.05, durationSec: 0.075, gainPeak: 0.058 },
      { freqHz: 1174.66, waveform: 'triangle', delaySec: 0.095, durationSec: 0.1, gainPeak: 0.048 },
    ],
  },
  vn_choice_risky: {
    id: 'vn_choice_risky',
    label: 'Risky Choice',
    chipPreset: '8-Bit Tension Buzz',
    steps: [
      { freqHz: 349.23, waveform: 'sawtooth', delaySec: 0, durationSec: 0.065, gainPeak: 0.052 },
      { freqHz: 246.94, waveform: 'sawtooth', delaySec: 0.058, durationSec: 0.095, gainPeak: 0.048 },
      { freqHz: 185, waveform: 'square', delaySec: 0.125, durationSec: 0.11, gainPeak: 0.04 },
    ],
  },
  vn_unlock: {
    id: 'vn_unlock',
    label: 'Unlock',
    chipPreset: 'Retro Discovery Fanfare',
    steps: [
      { freqHz: 523.25, waveform: 'square', delaySec: 0, durationSec: 0.06, gainPeak: 0.055 },
      { freqHz: 659.25, waveform: 'square', delaySec: 0.055, durationSec: 0.06, gainPeak: 0.055 },
      { freqHz: 783.99, waveform: 'square', delaySec: 0.11, durationSec: 0.06, gainPeak: 0.055 },
      { freqHz: 1046.5, waveform: 'square', delaySec: 0.165, durationSec: 0.13, gainPeak: 0.062 },
    ],
  },
};

export const RETRO_SFX_MOOD_PRESETS: Record<RetroSfxMoodId, RetroSfxMoodPreset> = {
  standard: {
    id: 'standard',
    label: 'Standard Campus',
    shortLabel: 'Standard',
    description: 'Set chiptune seimbang untuk dialog kampus dan navigasi VN harian.',
    chipSignature: 'Square + Triangle · Seimbang',
    accentColor: '#38bdf8',
    assets: RETRO_8BIT_SFX_ASSETS,
  },
  horror: {
    id: 'horror',
    label: 'Horror Stealth',
    shortLabel: 'Horror',
    description: 'Nada minor gelap, detune sawtooth rendah, dan ketegangan misteri malam.',
    chipSignature: 'Sawtooth Detune · Gelap',
    accentColor: '#f43f5e',
    assets: {
      vn_hover: {
        id: 'vn_hover',
        label: 'Hover',
        chipPreset: 'Ghostly Sub Pip',
        steps: [
          { freqHz: 233.08, endFreqHz: 220, waveform: 'triangle', delaySec: 0, durationSec: 0.045, gainPeak: 0.036 },
        ],
      },
      vn_click: {
        id: 'vn_click',
        label: 'Click',
        chipPreset: 'Creak Saw Pulse',
        steps: [
          { freqHz: 311.13, waveform: 'sawtooth', delaySec: 0, durationSec: 0.042, gainPeak: 0.044 },
          { freqHz: 293.66, waveform: 'triangle', delaySec: 0.036, durationSec: 0.06, gainPeak: 0.04 },
        ],
      },
      vn_confirm: {
        id: 'vn_confirm',
        label: 'Confirm',
        chipPreset: 'Dissonant Bell Step',
        steps: [
          { freqHz: 277.18, waveform: 'sawtooth', delaySec: 0, durationSec: 0.06, gainPeak: 0.048 },
          { freqHz: 261.63, waveform: 'triangle', delaySec: 0.055, durationSec: 0.11, gainPeak: 0.05 },
        ],
      },
      vn_back: {
        id: 'vn_back',
        label: 'Back',
        chipPreset: 'Crypt Low Drop',
        steps: [
          { freqHz: 196, endFreqHz: 146.83, waveform: 'sawtooth', delaySec: 0, durationSec: 0.11, gainPeak: 0.05 },
        ],
      },
      vn_tab: {
        id: 'vn_tab',
        label: 'Tab',
        chipPreset: 'Shutter Static Tick',
        steps: [
          { freqHz: 415.3, waveform: 'sawtooth', delaySec: 0, durationSec: 0.03, gainPeak: 0.042 },
          { freqHz: 392, waveform: 'square', delaySec: 0.03, durationSec: 0.048, gainPeak: 0.034 },
        ],
      },
      vn_choice_safe: {
        id: 'vn_choice_safe',
        label: 'Safe Choice',
        chipPreset: 'Relief Minor Chime',
        steps: [
          { freqHz: 392, waveform: 'triangle', delaySec: 0, durationSec: 0.07, gainPeak: 0.052 },
          { freqHz: 466.16, waveform: 'triangle', delaySec: 0.065, durationSec: 0.11, gainPeak: 0.05 },
        ],
      },
      vn_choice_risky: {
        id: 'vn_choice_risky',
        label: 'Risky Choice',
        chipPreset: 'Tritone Dread Siren',
        steps: [
          { freqHz: 246.94, waveform: 'sawtooth', delaySec: 0, durationSec: 0.08, gainPeak: 0.056 },
          { freqHz: 174.61, waveform: 'sawtooth', delaySec: 0.07, durationSec: 0.11, gainPeak: 0.055 },
          { freqHz: 130.81, waveform: 'square', delaySec: 0.15, durationSec: 0.14, gainPeak: 0.046 },
        ],
      },
      vn_unlock: {
        id: 'vn_unlock',
        label: 'Unlock',
        chipPreset: 'Cipher Reveal Chord',
        steps: [
          { freqHz: 293.66, waveform: 'triangle', delaySec: 0, durationSec: 0.07, gainPeak: 0.05 },
          { freqHz: 349.23, waveform: 'triangle', delaySec: 0.065, durationSec: 0.07, gainPeak: 0.05 },
          { freqHz: 440, waveform: 'square', delaySec: 0.13, durationSec: 0.14, gainPeak: 0.05 },
        ],
      },
    },
  },
  romantic: {
    id: 'romantic',
    label: 'Romantic Warmth',
    shortLabel: 'Romantic',
    description: 'Nada lonceng triangle lembut dengan akor mayor hangat untuk adegan kencan.',
    chipSignature: 'Triangle + Sine · Hangat',
    accentColor: '#fb7185',
    assets: {
      vn_hover: {
        id: 'vn_hover',
        label: 'Hover',
        chipPreset: 'Sakura Harp Pip',
        steps: [
          { freqHz: 783.99, endFreqHz: 880, waveform: 'sine', delaySec: 0, durationSec: 0.04, gainPeak: 0.038 },
        ],
      },
      vn_click: {
        id: 'vn_click',
        label: 'Click',
        chipPreset: 'Soft Bell Tap',
        steps: [
          { freqHz: 659.25, waveform: 'triangle', delaySec: 0, durationSec: 0.05, gainPeak: 0.048 },
          { freqHz: 987.77, waveform: 'sine', delaySec: 0.035, durationSec: 0.075, gainPeak: 0.044 },
        ],
      },
      vn_confirm: {
        id: 'vn_confirm',
        label: 'Confirm',
        chipPreset: 'Major 7th Chime',
        steps: [
          { freqHz: 523.25, waveform: 'triangle', delaySec: 0, durationSec: 0.065, gainPeak: 0.05 },
          { freqHz: 659.25, waveform: 'triangle', delaySec: 0.05, durationSec: 0.07, gainPeak: 0.05 },
          { freqHz: 987.77, waveform: 'sine', delaySec: 0.1, durationSec: 0.11, gainPeak: 0.052 },
        ],
      },
      vn_back: {
        id: 'vn_back',
        label: 'Back',
        chipPreset: 'Velvet Step Down',
        steps: [
          { freqHz: 523.25, waveform: 'triangle', delaySec: 0, durationSec: 0.055, gainPeak: 0.046 },
          { freqHz: 392, waveform: 'sine', delaySec: 0.05, durationSec: 0.09, gainPeak: 0.044 },
        ],
      },
      vn_tab: {
        id: 'vn_tab',
        label: 'Tab',
        chipPreset: 'Warm Harp Pluck',
        steps: [
          { freqHz: 659.25, waveform: 'triangle', delaySec: 0, durationSec: 0.045, gainPeak: 0.045 },
          { freqHz: 783.99, waveform: 'sine', delaySec: 0.035, durationSec: 0.07, gainPeak: 0.044 },
        ],
      },
      vn_choice_safe: {
        id: 'vn_choice_safe',
        label: 'Safe Choice',
        chipPreset: 'Heartbeat Bloom Arp',
        steps: [
          { freqHz: 523.25, waveform: 'triangle', delaySec: 0, durationSec: 0.06, gainPeak: 0.054 },
          { freqHz: 659.25, waveform: 'triangle', delaySec: 0.055, durationSec: 0.06, gainPeak: 0.054 },
          { freqHz: 783.99, waveform: 'sine', delaySec: 0.11, durationSec: 0.08, gainPeak: 0.054 },
          { freqHz: 1174.66, waveform: 'sine', delaySec: 0.165, durationSec: 0.14, gainPeak: 0.056 },
        ],
      },
      vn_choice_risky: {
        id: 'vn_choice_risky',
        label: 'Risky Choice',
        chipPreset: 'Flustered Pulse Tremor',
        steps: [
          { freqHz: 493.88, waveform: 'triangle', delaySec: 0, durationSec: 0.06, gainPeak: 0.05 },
          { freqHz: 440, waveform: 'square', delaySec: 0.055, durationSec: 0.075, gainPeak: 0.036 },
          { freqHz: 349.23, waveform: 'triangle', delaySec: 0.12, durationSec: 0.11, gainPeak: 0.046 },
        ],
      },
      vn_unlock: {
        id: 'vn_unlock',
        label: 'Unlock',
        chipPreset: 'Confession Starlight',
        steps: [
          { freqHz: 587.33, waveform: 'triangle', delaySec: 0, durationSec: 0.065, gainPeak: 0.052 },
          { freqHz: 739.99, waveform: 'triangle', delaySec: 0.055, durationSec: 0.065, gainPeak: 0.052 },
          { freqHz: 880, waveform: 'sine', delaySec: 0.11, durationSec: 0.08, gainPeak: 0.054 },
          { freqHz: 1174.66, waveform: 'sine', delaySec: 0.17, durationSec: 0.15, gainPeak: 0.058 },
        ],
      },
    },
  },
  action: {
    id: 'action',
    label: 'Action Arcade',
    shortLabel: 'Action',
    description: 'Ledakan pulsa 8-bit cepat berenergi tinggi untuk kejar-kejaran dan duel.',
    chipSignature: 'Fast Square Sweep · Cepat',
    accentColor: '#f59e0b',
    assets: {
      vn_hover: {
        id: 'vn_hover',
        label: 'Hover',
        chipPreset: 'Arcade Blip',
        steps: [
          { freqHz: 880, endFreqHz: 1174.66, waveform: 'square', delaySec: 0, durationSec: 0.022, gainPeak: 0.04 },
        ],
      },
      vn_click: {
        id: 'vn_click',
        label: 'Click',
        chipPreset: 'Laser Lock Snap',
        steps: [
          { freqHz: 1046.5, endFreqHz: 1567.98, waveform: 'square', delaySec: 0, durationSec: 0.04, gainPeak: 0.052 },
        ],
      },
      vn_confirm: {
        id: 'vn_confirm',
        label: 'Confirm',
        chipPreset: 'Turbo Power Confirm',
        steps: [
          { freqHz: 783.99, waveform: 'square', delaySec: 0, durationSec: 0.036, gainPeak: 0.058 },
          { freqHz: 1046.5, waveform: 'square', delaySec: 0.032, durationSec: 0.036, gainPeak: 0.058 },
          { freqHz: 1567.98, waveform: 'square', delaySec: 0.064, durationSec: 0.075, gainPeak: 0.06 },
        ],
      },
      vn_back: {
        id: 'vn_back',
        label: 'Back',
        chipPreset: 'Quick Eject Slide',
        steps: [
          { freqHz: 659.25, endFreqHz: 261.63, waveform: 'square', delaySec: 0, durationSec: 0.085, gainPeak: 0.054 },
        ],
      },
      vn_tab: {
        id: 'vn_tab',
        label: 'Tab',
        chipPreset: 'Dash Switch',
        steps: [
          { freqHz: 987.77, waveform: 'square', delaySec: 0, durationSec: 0.026, gainPeak: 0.048 },
          { freqHz: 1318.51, waveform: 'square', delaySec: 0.024, durationSec: 0.036, gainPeak: 0.048 },
        ],
      },
      vn_choice_safe: {
        id: 'vn_choice_safe',
        label: 'Safe Choice',
        chipPreset: 'Combo Boost Hit',
        steps: [
          { freqHz: 659.25, waveform: 'square', delaySec: 0, durationSec: 0.04, gainPeak: 0.058 },
          { freqHz: 987.77, waveform: 'square', delaySec: 0.036, durationSec: 0.045, gainPeak: 0.058 },
          { freqHz: 1318.51, waveform: 'square', delaySec: 0.072, durationSec: 0.09, gainPeak: 0.062 },
        ],
      },
      vn_choice_risky: {
        id: 'vn_choice_risky',
        label: 'Risky Choice',
        chipPreset: 'Alarm Siren Strike',
        steps: [
          { freqHz: 587.33, endFreqHz: 392, waveform: 'sawtooth', delaySec: 0, durationSec: 0.055, gainPeak: 0.056 },
          { freqHz: 440, endFreqHz: 220, waveform: 'square', delaySec: 0.052, durationSec: 0.095, gainPeak: 0.056 },
        ],
      },
      vn_unlock: {
        id: 'vn_unlock',
        label: 'Unlock',
        chipPreset: 'Stage Clear Burst',
        steps: [
          { freqHz: 659.25, waveform: 'square', delaySec: 0, durationSec: 0.045, gainPeak: 0.058 },
          { freqHz: 783.99, waveform: 'square', delaySec: 0.04, durationSec: 0.045, gainPeak: 0.058 },
          { freqHz: 1046.5, waveform: 'square', delaySec: 0.08, durationSec: 0.045, gainPeak: 0.058 },
          { freqHz: 1567.98, waveform: 'square', delaySec: 0.12, durationSec: 0.13, gainPeak: 0.064 },
        ],
      },
    },
  },
};

function loadInitialMoodId(): RetroSfxMoodId {
  if (typeof window === 'undefined') return 'standard';
  try {
    const raw = window.localStorage.getItem(RETRO_SFX_MOOD_STORAGE_KEY) as RetroSfxMoodId | null;
    if (raw && raw in RETRO_SFX_MOOD_PRESETS) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'standard';
}

class RetroUiSfxPlayer {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private muted = false;
  private masterVolume = 0.75;
  private sfxVolume = 0.8;
  private activeMood: RetroSfxMoodId = loadInitialMoodId();
  private prefsBound = false;
  private lastHoverAt = 0;
  private lastHoverTarget: WeakRef<HTMLElement> | null = null;

  private ensurePrefsSync(): void {
    if (this.prefsBound || typeof window === 'undefined') return;
    this.prefsBound = true;
    const prefs = loadStudioModulePrefs();
    this.applyPrefs(prefs);
    window.addEventListener('studio_prefs_updated', (e: Event) => {
      const detail = (e as CustomEvent<StudioModulePrefs>).detail;
      if (detail) this.applyPrefs(detail);
    });
  }

  public getMood(): RetroSfxMoodId {
    return this.activeMood;
  }

  public setMood(moodId: RetroSfxMoodId): void {
    if (!(moodId in RETRO_SFX_MOOD_PRESETS)) return;
    this.activeMood = moodId;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(RETRO_SFX_MOOD_STORAGE_KEY, moodId);
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new CustomEvent(RETRO_SFX_MOOD_EVENT, { detail: moodId }));
    }
  }

  public getAssetForId(id: Retro8BitSfxId): Retro8BitSfxAsset {
    const moodPreset = RETRO_SFX_MOOD_PRESETS[this.activeMood] ?? RETRO_SFX_MOOD_PRESETS.standard;
    return moodPreset.assets[id] ?? RETRO_8BIT_SFX_ASSETS[id];
  }

  public applyPrefs(prefs: Pick<StudioModulePrefs, 'muted' | 'masterVolume' | 'sfxVolume'>): void {
    this.muted = Boolean(prefs.muted);
    this.masterVolume = Math.max(0, Math.min(1, prefs.masterVolume));
    this.sfxVolume = Math.max(0, Math.min(1, prefs.sfxVolume));
    if (this.ctx && this.bus) {
      const gain = this.muted ? 0.0001 : Math.max(0.0001, this.masterVolume * this.sfxVolume);
      this.bus.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.012);
    }
  }

  private ensureAudio(): { ctx: AudioContext; bus: GainNode } | null {
    if (typeof window === 'undefined') return null;
    this.ensurePrefsSync();
    if (this.muted || this.masterVolume * this.sfxVolume <= 0.01) return null;

    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.bus = this.ctx.createGain();
      const gain = Math.max(0.0001, this.masterVolume * this.sfxVolume);
      this.bus.gain.setValueAtTime(gain, this.ctx.currentTime);
      this.bus.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx && this.bus ? { ctx: this.ctx, bus: this.bus } : null;
  }

  public play(id: Retro8BitSfxId, moodOverride?: RetroSfxMoodId): void {
    const audio = this.ensureAudio();
    if (!audio) return;
    const preset =
      RETRO_SFX_MOOD_PRESETS[moodOverride ?? this.activeMood] ?? RETRO_SFX_MOOD_PRESETS.standard;
    const asset = preset.assets[id] ?? RETRO_8BIT_SFX_ASSETS[id];
    if (!asset) return;

    const now = audio.ctx.currentTime;
    for (const step of asset.steps) {
      const osc = audio.ctx.createOscillator();
      const env = audio.ctx.createGain();
      const startAt = now + step.delaySec;
      osc.type = step.waveform;
      osc.frequency.setValueAtTime(step.freqHz, startAt);
      if (step.endFreqHz && step.endFreqHz > 0) {
        osc.frequency.linearRampToValueAtTime(step.endFreqHz, startAt + step.durationSec);
      }

      env.gain.setValueAtTime(0.0001, startAt);
      env.gain.linearRampToValueAtTime(step.gainPeak, startAt + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, startAt + step.durationSec);

      osc.connect(env);
      env.connect(audio.bus);
      osc.start(startAt);
      osc.stop(startAt + step.durationSec + 0.015);
    }
  }

  public handleDelegatedHover(target: EventTarget | null): void {
    const el = findInteractiveVnElement(target);
    if (!el || isDisabledElement(el)) return;
    const prevEl = this.lastHoverTarget?.deref() ?? null;
    const now = performance.now();
    if (prevEl === el || now - this.lastHoverAt < 75) return;
    this.lastHoverAt = now;
    this.lastHoverTarget = new WeakRef(el);
    this.play('vn_hover');
  }

  public handleDelegatedClick(target: EventTarget | null): void {
    const el = findInteractiveVnElement(target);
    if (!el || isDisabledElement(el)) return;
    if (el.dataset.sfxHandled === 'true') return;
    const explicitPreset = el.dataset.sfxPreset as Retro8BitSfxId | undefined;
    if (explicitPreset && RETRO_8BIT_SFX_ASSETS[explicitPreset]) {
      this.play(explicitPreset);
      return;
    }
    this.play(el.tagName === 'SELECT' ? 'vn_tab' : 'vn_click');
  }
}

function findInteractiveVnElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;
  return target.closest('button, [role="button"], select, summary');
}

function isDisabledElement(el: HTMLElement): boolean {
  if ('disabled' in el && Boolean((el as HTMLButtonElement | HTMLSelectElement).disabled)) {
    return true;
  }
  return el.getAttribute('aria-disabled') === 'true';
}

const sharedRetroUiSfx = new RetroUiSfxPlayer();

export function getRetroUiSfxMood(): RetroSfxMoodId {
  return sharedRetroUiSfx.getMood();
}

export function setRetroUiSfxMood(moodId: RetroSfxMoodId): void {
  sharedRetroUiSfx.setMood(moodId);
}

export function getRetroUiSfxAsset(id: Retro8BitSfxId): Retro8BitSfxAsset {
  return sharedRetroUiSfx.getAssetForId(id);
}

export function subscribeRetroUiSfxMood(cb: (moodId: RetroSfxMoodId) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<RetroSfxMoodId>).detail;
    if (detail) cb(detail);
  };
  window.addEventListener(RETRO_SFX_MOOD_EVENT, handler);
  return () => window.removeEventListener(RETRO_SFX_MOOD_EVENT, handler);
}

export function playRetroUiSfx(id: Retro8BitSfxId, moodOverride?: RetroSfxMoodId): void {
  sharedRetroUiSfx.play(id, moodOverride);
}

export function syncRetroUiSfxPrefs(
  prefs: Pick<StudioModulePrefs, 'muted' | 'masterVolume' | 'sfxVolume'>
): void {
  sharedRetroUiSfx.applyPrefs(prefs);
}

export function triggerVnHoverSfx(target: EventTarget | null): void {
  sharedRetroUiSfx.handleDelegatedHover(target);
}

export function triggerVnClickSfx(target: EventTarget | null): void {
  sharedRetroUiSfx.handleDelegatedClick(target);
}
