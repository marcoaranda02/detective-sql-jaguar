import type { MusicTrackId } from '../game/types';

export interface MusicTrackMeta {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  url: string;
}

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  {
    id: 'rain',
    title: '🌧️ Lluvia en Puerto Bruma',
    subtitle: 'Rhodes noir (Dm9) + contrabajo + lluvia en la ventana',
    url: '/audio/noir_rain_loop.mp3',
  },
  {
    id: 'midnight',
    title: '🎷 Saxofón de Medianoche',
    subtitle: 'Jazz ahumado (Cm9) + escobillas + lluvia nocturna',
    url: '/audio/noir_sax_midnight.mp3',
  },
  {
    id: 'vault',
    title: '🕵️ Sospecha en la Bóveda',
    subtitle: 'Tensión detectivesca (Am) + pulso grave + reloj de bolsillo',
    url: '/audio/noir_tension_vault.mp3',
  },
];

/**
 * Multi-track noir soundtrack + rain loop (synthesized by compositor-musical)
 * plus Web Audio mechanical key clicks, dot-matrix printer, thunder, and success chimes.
 */
export class NoirAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgAudio: HTMLAudioElement | null = null;
  private started = false;
  private muted: boolean;
  private currentTrack: MusicTrackId;
  private volume: number;

  constructor(initialMuted = false, initialTrack: MusicTrackId = 'rain', initialVolume = 0.36) {
    this.muted = initialMuted;
    this.currentTrack = initialTrack;
    this.volume = Math.max(0, Math.min(1, initialVolume));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.22;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getTrackUrl(id: MusicTrackId): string {
    return MUSIC_TRACKS.find((t) => t.id === id)?.url ?? MUSIC_TRACKS[0].url;
  }

  public startRainOnGesture(): void {
    if (this.started || this.muted || typeof window === 'undefined') return;
    this.started = true;
    this.loadAndPlayTrack(this.currentTrack);
  }

  private loadAndPlayTrack(trackId: MusicTrackId): void {
    if (typeof window === 'undefined') return;
    if (this.bgAudio) {
      this.bgAudio.pause();
      this.bgAudio.src = '';
    }
    const audio = new Audio(this.getTrackUrl(trackId));
    audio.loop = true;
    audio.volume = this.volume;
    audio.muted = this.muted;
    this.bgAudio = audio;

    if (!this.muted) {
      audio.play().catch(() => {
        this.startFallbackWebAudioRain();
      });
    }
  }

  public setTrack(trackId: MusicTrackId): void {
    this.currentTrack = trackId;
    this.started = true;
    this.loadAndPlayTrack(trackId);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.bgAudio) {
      this.bgAudio.volume = this.volume;
    }
  }

  private startFallbackWebAudioRain(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 0.65;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.3;

    noise.connect(filter);
    filter.connect(rainGain);
    rainGain.connect(this.masterGain);
    noise.start();
  }

  /** Subtle mechanical keycap click synced with typing in the SQL editor. */
  public playKeyClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 + Math.random() * 65, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.025);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /** Retro dot-matrix printer burst when printing a SQL copy. */
  public playPrinterSound(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    for (let i = 0; i < 12; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620 + (i % 3) * 140, t);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.04);
    }
  }

  /** Deep noir thunder rumble synced to lightning flashes outside the window. */
  public playThunder(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const duration = 2.4;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      const env = Math.sin(Math.min(1, t * 5) * (Math.PI / 2)) * Math.pow(1 - t, 1.9);
      data[i] = last * 5.2 * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 160;

    const gain = ctx.createGain();
    gain.gain.value = 0.75;

    src.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  public playSuccessChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.3);
    });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.bgAudio) {
      this.bgAudio.muted = muted;
      if (!muted && this.bgAudio.paused) {
        void this.bgAudio.play().catch(() => {});
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.05);
    }
    if (!muted && !this.started) {
      this.startRainOnGesture();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }
}
