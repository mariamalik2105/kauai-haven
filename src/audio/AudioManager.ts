/**
 * Audio for Kauaʻi Haven.
 *
 * The audio team's choices are YouTube / Macaulay Library links whose licences do not permit
 * redistribution in a public game (docs/AUDIO_MANIFEST.md). Everything here is therefore
 * synthesized at runtime with the Web Audio API — original sound, no files required.
 * If the team later obtains licensed files, drop them into public/assets/music|sounds with the
 * names in FILE_OVERRIDES and they will be preferred automatically.
 *
 * Buses: master → { music, ambient, sfx }. Audio starts only after a user gesture.
 */
import { useSettings } from '../store/settingsStore';
import type { FactionId } from '../engine/types';

export type Sfx =
  | 'click'
  | 'select'
  | 'fly'
  | 'step'
  | 'nest'
  | 'egg'
  | 'hatch'
  | 'collect'
  | 'repel'
  | 'restore'
  | 'spray'
  | 'factory'
  | 'destroy'
  | 'visit'
  | 'vermin'
  | 'coin'
  | 'dice'
  | 'error'
  | 'victory'
  | 'turn';

const BASE = import.meta.env.BASE_URL;
/** Optional licensed replacements (intended usages from the team's file names). */
const FILE_OVERRIDES = {
  opening: `${BASE}assets/music/opening.mp3`, // "USE FIRST 20 SECONDS FOR OPENING MUSIC"
  loop: `${BASE}assets/music/default_loop.mp3`, // "USE FULL LOOP FOR DEFAULT MUSIC"
  jungle: `${BASE}assets/music/jungle.mp3`, // "EXCERPT FOR JUNGLE NOISE"
  hatch: `${BASE}assets/sounds/egg_hatch.mp3`, // "egg hatch sound fx"
};

class AudioManagerImpl {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private ambient!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private musicTimer: number | null = null;
  private ambientTimer: number | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private files = new Map<string, AudioBuffer>();
  private lastSfx = new Map<string, number>();
  private musicStep = 0;
  private started = false;

  /** Call from a user-gesture handler. Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.ambient = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.music.connect(this.master);
      this.ambient.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(comp).connect(this.ctx.destination);
      this.noise = this.makeNoise();
      this.applyVolumes();
      useSettings.subscribe(() => this.applyVolumes());
      void this.loadOverrides();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (!this.started) {
      this.started = true;
      this.startMusic();
      this.startAmbience();
    }
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = useSettings.getState();
    const t = this.ctx.currentTime;
    const set = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, t, 0.15);
    set(this.master, s.muted ? 0 : s.master);
    set(this.music, s.music * 0.5);
    set(this.ambient, s.ambient * 0.6);
    set(this.sfxBus, s.sfx);
  }

  private async loadOverrides() {
    for (const [key, url] of Object.entries(FILE_OVERRIDES)) {
      try {
        const res = await fetch(url);
        if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('audio')) continue;
        const buf = await this.ctx!.decodeAudioData(await res.arrayBuffer());
        this.files.set(key, buf);
      } catch {
        /* optional file absent: keep synthesized audio */
      }
    }
    if (this.files.has('loop')) {
      this.stopSynthMusic();
      this.playBuffer(this.files.get('loop')!, this.music, true);
    }
  }

  private playBuffer(buf: AudioBuffer, bus: GainNode, loop = false) {
    const src = this.ctx!.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.connect(bus);
    src.start();
    return src;
  }

  private makeNoise() {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish
      d[i] = white * 0.5 + last * 3;
    }
    return buf;
  }

  /* --------------------------------------------------------------- music */

  /** Gentle generative pads and plucks (C major pentatonic, slow). */
  private startMusic() {
    if (!this.ctx || this.files.has('loop')) return;
    const chords = [
      [48, 55, 64, 67],
      [45, 52, 60, 64],
      [41, 48, 57, 64],
      [43, 50, 59, 62],
    ];
    const scale = [60, 62, 64, 67, 69, 72, 74, 76];
    const bar = 4.8;
    const tick = () => {
      const ctx = this.ctx!;
      const now = ctx.currentTime + 0.05;
      const chord = chords[this.musicStep % chords.length];
      chord.forEach((n, i) => this.pad(n, now + i * 0.04, bar * 1.1));
      const notes = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        const t = now + 0.6 + i * (bar / notes) + Math.random() * 0.2;
        this.pluck(scale[Math.floor(Math.random() * scale.length)], t);
      }
      this.musicStep++;
    };
    tick();
    this.musicTimer = window.setInterval(tick, bar * 1000);
  }

  private stopSynthMusic() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private freq(midi: number) {
    return 440 * 2 ** ((midi - 69) / 12);
  }

  private pad(midi: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 1.4);
    g.gain.linearRampToValueAtTime(0, t + dur);
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = this.freq(midi);
      o.detune.value = det;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
    f.connect(g).connect(this.music);
  }

  private pluck(midi: number, t: number, bus?: GainNode, vol = 0.07) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = this.freq(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = this.freq(midi) * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o2.connect(g2).connect(g);
    o.connect(g).connect(bus ?? this.music);
    o.start(t);
    o2.start(t);
    o.stop(t + 1.7);
    o2.stop(t + 1.7);
  }

  /* ------------------------------------------------------------ ambience */

  /** Forest bed: wind/rain-like filtered noise plus occasional synthesized bird phrases. */
  private startAmbience() {
    if (!this.ctx) return;
    if (this.files.has('jungle')) {
      this.playBuffer(this.files.get('jungle')!, this.ambient, true);
      return;
    }
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 0.03;
    lfo.connect(lg).connect(g.gain);
    src.connect(bp).connect(g).connect(this.ambient);
    src.start();
    lfo.start();
    this.windSrc = src;
    const birds = () => {
      if (Math.random() < 0.7) this.chirp(this.ambient, 0.035 + Math.random() * 0.03);
      this.ambientTimer = window.setTimeout(birds, 2500 + Math.random() * 6000);
    };
    birds();
  }

  private chirp(bus: GainNode, vol = 0.12, base = 2600 + Math.random() * 1400) {
    const ctx = this.ctx!;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * (0.11 + Math.random() * 0.05);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      const f0 = base * (0.9 + Math.random() * 0.25);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * (Math.random() < 0.5 ? 1.35 : 0.75), t + 0.08);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.1);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + 0.12);
    }
  }

  private noiseBurst(t: number, dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
    return f;
  }

  private tone(t: number, freq: number, dur: number, vol: number, type: OscillatorType = 'sine', glideTo?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /* ---------------------------------------------------------------- sfx */

  sfx(name: Sfx) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // prevent stacking of identical cues
    const last = this.lastSfx.get(name) ?? 0;
    if (now - last < 0.08) return;
    this.lastSfx.set(name, now);
    const t = now + 0.01;
    switch (name) {
      case 'click':
        this.tone(t, 880, 0.06, 0.05, 'triangle');
        break;
      case 'select':
        this.tone(t, 660, 0.1, 0.06, 'triangle', 990);
        break;
      case 'fly':
        this.noiseBurst(t, 0.5, 900, 0.7, 0.12);
        this.chirp(this.sfxBus, 0.06);
        break;
      case 'step':
        this.noiseBurst(t, 0.08, 300, 1, 0.12, 'lowpass');
        this.noiseBurst(t + 0.18, 0.08, 280, 1, 0.1, 'lowpass');
        break;
      case 'nest':
        for (let i = 0; i < 5; i++) this.noiseBurst(t + i * 0.07, 0.09, 2500 + Math.random() * 1500, 2, 0.07);
        break;
      case 'egg':
        this.tone(t, 520, 0.18, 0.12, 'sine', 780);
        break;
      case 'hatch':
        if (this.files.has('hatch')) {
          this.playBuffer(this.files.get('hatch')!, this.sfxBus);
          break;
        }
        for (let i = 0; i < 3; i++) this.noiseBurst(t + i * 0.09, 0.05, 3500, 3, 0.18);
        [72, 76, 79, 84].forEach((n, i) => this.pluck(n, t + 0.35 + i * 0.09, this.sfxBus, 0.12));
        this.chirp(this.sfxBus, 0.08, 3800);
        break;
      case 'collect':
        [67, 72].forEach((n, i) => this.pluck(n, t + i * 0.1, this.sfxBus, 0.12));
        break;
      case 'repel':
        this.noiseBurst(t, 0.7, 2200, 0.6, 0.12, 'highpass');
        this.tone(t, 700, 0.5, 0.04, 'sine', 1100);
        break;
      case 'restore':
        [60, 64, 67, 72].forEach((n, i) => this.pluck(n, t + i * 0.07, this.sfxBus, 0.1));
        break;
      case 'spray':
        this.noiseBurst(t, 0.9, 5000, 0.5, 0.18, 'highpass');
        break;
      case 'factory':
        this.tone(t, 70, 0.9, 0.3, 'sawtooth', 55);
        this.noiseBurst(t, 0.4, 180, 1, 0.25, 'lowpass');
        for (let i = 0; i < 3; i++) this.noiseBurst(t + 0.3 + i * 0.22, 0.06, 1800, 6, 0.12);
        break;
      case 'destroy':
        this.noiseBurst(t, 0.8, 120, 0.8, 0.35, 'lowpass');
        this.tone(t, 110, 0.6, 0.12, 'square', 60);
        break;
      case 'visit':
        [64, 67, 71].forEach((n, i) => this.pluck(n, t + i * 0.08, this.sfxBus, 0.11));
        break;
      case 'vermin':
        for (let i = 0; i < 9; i++) this.noiseBurst(t + i * 0.045, 0.03, 4200 + Math.random() * 2000, 8, 0.06);
        this.tone(t, 620, 0.9, 0.015, 'sawtooth', 640); // mosquito whine
        break;
      case 'coin':
        this.tone(t, 1320, 0.12, 0.08, 'square');
        this.tone(t + 0.07, 1760, 0.2, 0.07, 'square');
        break;
      case 'dice':
        for (let i = 0; i < 7; i++) this.noiseBurst(t + i * 0.06 + Math.random() * 0.03, 0.04, 1500, 3, 0.2);
        break;
      case 'error':
        this.tone(t, 220, 0.18, 0.08, 'triangle', 180);
        break;
      case 'victory':
        [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.pluck(n, t + i * 0.12, this.sfxBus, 0.14));
        break;
      case 'turn':
        this.tone(t, 523, 0.3, 0.05, 'sine');
        break;
    }
  }

  /** Turn cue by faction (DEC1L Coding Systems: bird-calls, crowd-murmur, machinery, fire). */
  turnCue(f: FactionId | 'vermin') {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.02;
    switch (f) {
      case 'birds':
        this.chirp(this.sfxBus, 0.1);
        this.chirp(this.sfxBus, 0.07, 3300);
        break;
      case 'locals':
        [57, 60, 64].forEach((n, i) => this.pluck(n, t + i * 0.14, this.sfxBus, 0.1));
        break;
      case 'tourists': {
        // crowd murmur: several formant-filtered noise voices
        for (let i = 0; i < 6; i++) this.noiseBurst(t + i * 0.12, 0.5, 400 + Math.random() * 700, 5, 0.06);
        break;
      }
      case 'corpteva':
        // machinery: low hum with rhythmic clank
        this.tone(t, 55, 1.2, 0.18, 'sawtooth');
        for (let i = 0; i < 4; i++) this.noiseBurst(t + i * 0.28, 0.05, 2200, 8, 0.12);
        break;
      case 'vermin':
        // fire crackle
        for (let i = 0; i < 14; i++) this.noiseBurst(t + Math.random() * 0.9, 0.03, 2500 + Math.random() * 3000, 1, 0.1);
        this.noiseBurst(t, 1, 300, 0.5, 0.06, 'lowpass');
        break;
    }
  }

  /** Opening sting for the title screen. */
  opening() {
    if (!this.ctx) return;
    if (this.files.has('opening')) {
      const src = this.playBuffer(this.files.get('opening')!, this.music);
      src.stop(this.ctx.currentTime + 20); // "USE FIRST 20 SECONDS"
      return;
    }
    const t = this.ctx.currentTime + 0.1;
    [48, 55, 60, 64].forEach((n, i) => this.pad(n, t + i * 0.2, 6));
    [72, 74, 76, 79, 81].forEach((n, i) => this.pluck(n, t + 0.8 + i * 0.35, this.music, 0.08));
  }

  dispose() {
    this.stopSynthMusic();
    if (this.ambientTimer) window.clearTimeout(this.ambientTimer);
    this.windSrc?.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }
}

export const audio = new AudioManagerImpl();
