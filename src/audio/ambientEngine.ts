/**
 * Generative Web Audio ambient soundtrack + seamless custom audio file playback.
 * Runs 100% locally in the browser with no external media dependencies.
 */

export type AudioSourceMode = 'default' | 'ambient' | 'custom';

export const DEFAULT_TRACK_URL =
  '/assets/aistudio/Ja_tebia_liubliu__lyrics__-_adruano_celentane__yes_yes___I_love_you__D3qFriz_zyk__c0663312.mp3';
export const DEFAULT_TRACK_NAME = 'Ja tebia liubliu';

// Warm romantic progression: Fmaj7 -> Dm9 -> Bbmaj7 -> C6
const CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63, 392.0],
  [146.83, 220.0, 261.63, 329.63, 440.0],
  [116.54, 174.61, 220.0, 293.66, 349.23],
  [130.81, 196.0, 220.0, 261.63, 329.63],
];

const BELL_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 1046.5];

export class BouquetAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private defaultAudio: HTMLAudioElement | null = null;
  private customAudio: HTMLAudioElement | null = null;
  private customObjectUrl: string | null = null;
  private customTrackName: string | null = null;
  private chordTimer: number | null = null;
  private bellTimer: number | null = null;
  private chordIndex = 0;
  private mode: AudioSourceMode = 'default';
  private volume = 0.65;
  private muted = false;
  private started = false;
  private reverbNode: ConvolverNode | null = null;
  private padBus: BiquadFilterNode | null = null;

  private ensureDefaultAudio(): HTMLAudioElement | null {
    if (this.defaultAudio) return this.defaultAudio;
    try {
      const audio = new Audio(DEFAULT_TRACK_URL);
      const isCompact =
        Math.min(window.innerWidth || 800, window.innerHeight || 800) < 700 ||
        (window.matchMedia?.('(pointer: coarse)').matches ?? false);
      audio.loop = true;
      audio.preload = isCompact ? 'metadata' : 'auto';
      audio.volume = this.muted ? 0 : this.volume;
      audio.muted = this.muted;
      this.defaultAudio = audio;
      return audio;
    } catch {
      return null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const ambient = ctx.createGain();
      ambient.gain.value = 1;
      ambient.connect(master);

      // Warm low-pass filter keeping pads velvety & intimate
      const padBus = ctx.createBiquadFilter();
      padBus.type = 'lowpass';
      padBus.frequency.value = 680;
      padBus.Q.value = 0.6;
      padBus.connect(ambient);

      // Shorter reverb tail on mobile reduces main-thread setup jank when tapping Begin
      const isCompact =
        Math.min(window.innerWidth || 800, window.innerHeight || 800) < 700 ||
        (window.matchMedia?.('(pointer: coarse)').matches ?? false);
      const reverb = ctx.createConvolver();
      reverb.buffer = this.createImpulse(ctx, isCompact ? 2.0 : 4.2, isCompact ? 2.6 : 2.4);
      const reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.52;
      reverb.connect(reverbGain);
      reverbGain.connect(ambient);
      padBus.connect(reverb);

      this.ctx = ctx;
      this.masterGain = master;
      this.ambientGain = ambient;
      this.padBus = padBus;
      this.reverbNode = reverb;
      return ctx;
    } catch {
      return null;
    }
  }

  private createImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return impulse;
  }

  private scheduleChord() {
    if (!this.ctx || !this.padBus || !this.started) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const chord = CHORDS[this.chordIndex % CHORDS.length];
    this.chordIndex++;
    const duration = 9.2;

    chord.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const voiceGain = ctx.createGain();

      oscA.type = idx === 0 ? 'sine' : 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq, now);
      // Gentle chorus detune
      oscB.frequency.setValueAtTime(freq * 1.0028, now);

      const peak = idx === 0 ? 0.085 : 0.032 / Math.sqrt(idx);
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.exponentialRampToValueAtTime(peak, now + 2.8);
      voiceGain.gain.setValueAtTime(peak * 0.92, now + duration - 3.2);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.6);

      oscA.connect(voiceGain);
      oscB.connect(voiceGain);
      voiceGain.connect(this.padBus!);

      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + duration + 0.8);
      oscB.stop(now + duration + 0.8);
    });

    // Subtle filter breath
    this.padBus.frequency.cancelScheduledValues(now);
    this.padBus.frequency.setValueAtTime(580, now);
    this.padBus.frequency.linearRampToValueAtTime(860, now + 4.4);
    this.padBus.frequency.linearRampToValueAtTime(580, now + duration);
  }

  private scheduleBell() {
    if (!this.ctx || !this.reverbNode || !this.ambientGain || !this.started) return;
    if (this.mode !== 'ambient' || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = BELL_NOTES[Math.floor(Math.random() * BELL_NOTES.length)];

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.028, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 4.6);

    osc.connect(g);
    g.connect(this.reverbNode);
    g.connect(this.ambientGain);

    osc.start(now);
    osc.stop(now + 4.8);
  }

  private startAmbientLoops() {
    this.stopAmbientLoops();
    this.scheduleChord();
    this.chordTimer = window.setInterval(() => this.scheduleChord(), 7800);
    this.bellTimer = window.setInterval(() => {
      if (Math.random() > 0.25) this.scheduleBell();
    }, 3400);
  }

  private stopAmbientLoops() {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.bellTimer !== null) {
      window.clearInterval(this.bellTimer);
      this.bellTimer = null;
    }
  }

  private applyGain() {
    const target = this.muted ? 0 : this.volume;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.mode === 'ambient' ? target : 0, now, 0.22);
    }
    if (this.defaultAudio) {
      this.defaultAudio.muted = this.muted;
      this.defaultAudio.volume = Math.max(0, Math.min(1, target));
    }
    if (this.customAudio) {
      this.customAudio.muted = this.muted;
      this.customAudio.volume = Math.max(0, Math.min(1, target));
    }
  }

  start() {
    try {
      this.started = true;
      if (this.mode === 'default') {
        const audio = this.ensureDefaultAudio();
        if (audio) {
          audio.muted = this.muted;
          audio.volume = Math.max(0, Math.min(1, this.muted ? 0 : this.volume));
          audio.play().catch(() => {});
        }
      } else if (this.mode === 'ambient') {
        const ctx = this.ensureContext();
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        this.startAmbientLoops();
      } else if (this.customAudio) {
        this.customAudio.play().catch(() => {});
      }
      this.applyGain();
    } catch {
      // Audio playback blocked or unavailable on this device
    }
  }

  useDefault() {
    this.mode = 'default';
    this.stopAmbientLoops();
    if (this.customAudio) {
      this.customAudio.pause();
    }
    if (this.started) {
      const audio = this.ensureDefaultAudio();
      if (audio) {
        audio.play().catch(() => {});
      }
    }
    this.applyGain();
  }

  loadCustomFile(file: File): string {
    this.disposeCustom();
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = this.muted ? 0 : this.volume;
    audio.muted = this.muted;
    this.customAudio = audio;
    this.customObjectUrl = url;
    this.customTrackName = file.name.replace(/\.[^.]+$/, '');
    this.mode = 'custom';
    this.stopAmbientLoops();
    if (this.defaultAudio) {
      this.defaultAudio.pause();
    }
    if (this.started) {
      audio.play().catch(() => {});
    }
    this.applyGain();
    return this.customTrackName;
  }

  useAmbient() {
    this.mode = 'ambient';
    if (this.defaultAudio) {
      this.defaultAudio.pause();
    }
    if (this.customAudio) {
      this.customAudio.pause();
    }
    if (this.started) {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      this.startAmbientLoops();
    }
    this.applyGain();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyGain();
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    this.applyGain();
  }

  getState() {
    return {
      mode: this.mode,
      muted: this.muted,
      volume: this.volume,
      customTrackName: this.customTrackName,
    };
  }

  private disposeCustom() {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio.src = '';
      this.customAudio = null;
    }
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
      this.customObjectUrl = null;
    }
    this.customTrackName = null;
  }

  dispose() {
    this.started = false;
    this.stopAmbientLoops();
    if (this.defaultAudio) {
      this.defaultAudio.pause();
      this.defaultAudio.src = '';
      this.defaultAudio = null;
    }
    this.disposeCustom();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.ambientGain = null;
    this.padBus = null;
    this.reverbNode = null;
  }
}
