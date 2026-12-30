export type MusicMood =
  | 'menu'
  | 'explore'
  | 'mystery'
  | 'emotional'
  | 'action'
  | 'multiplayer'
  | 'cinematic'
  | 'celebration';

/**
 * Studio-grade procedural Web Audio engine with spatial stereo delay reverb,
 * warm lowpass filtering, lush detuned synth pads, deep sub-bass, and crisp SFX.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private currentMood: MusicMood = 'menu';
  private step = 0;
  private musicVolume = 0.72;
  private sfxVolume = 0.85;
  private unlocked = false;

  unlock() {
    if (this.unlocked && this.ctx?.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicBus = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        // Warm cinematic low-pass filter on music bus
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2400;
        lp.Q.value = 0.7;

        // Lush feedback echo/reverb bus for heavenly depth!
        const delay = this.ctx.createDelay(1.0);
        delay.delayTime.value = 0.34;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.36;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.35;
        this.reverbBus = this.ctx.createGain();
        this.reverbBus.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(wet);
        wet.connect(this.masterGain);

        this.musicBus.gain.value = this.musicVolume * 0.48;
        this.sfxGain.gain.value = this.sfxVolume * 0.7;

        this.musicBus.connect(lp);
        lp.connect(this.masterGain);
        lp.connect(this.reverbBus);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.unlocked = true;
      this.startLoop();
    } catch {
      // ignore restricted audio contexts
    }
  }

  setVolumes(music: number, sfx: number) {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.musicBus && this.ctx) this.musicBus.gain.setTargetAtTime(this.musicVolume * 0.48, this.ctx.currentTime, 0.1);
    if (this.sfxGain && this.ctx) this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.7, this.ctx.currentTime, 0.1);
  }

  setMood(mood: MusicMood) {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    this.step = 0;
    if (this.unlocked) this.startLoop();
  }

  private startLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    const tempo: Record<MusicMood, number> = {
      menu: 1800,
      explore: 1450,
      mystery: 1950,
      emotional: 2250,
      action: 480,
      multiplayer: 840,
      cinematic: 2050,
      celebration: 230,
    };
    const tick = () => {
      if (!this.ctx || !this.musicBus || this.ctx.state !== 'running' || this.musicVolume <= 0.01) return;
      this.playBeat(this.currentMood, this.step++);
    };
    tick();
    this.musicTimer = window.setInterval(tick, tempo[this.currentMood]);
  }

  private tone(freq: number, dur: number, type: OscillatorType, peak: number, dest: AudioNode, atk = 0.04, detune = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detune) osc.detune.setValueAtTime(detune, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  private playBeat(mood: MusicMood, step: number) {
    if (!this.ctx || !this.musicBus) return;
    const chords: Record<MusicMood, number[][]> = {
      menu: [[146.83, 220, 261.63, 329.63, 440], [130.81, 196, 246.94, 329.63, 392], [110, 164.81, 220, 261.63, 329.63], [116.54, 174.61, 220, 293.66, 349.23]],
      explore: [[130.81, 196, 261.63, 329.63], [146.83, 220, 293.66, 349.23], [110, 164.81, 220, 261.63], [98, 146.83, 196, 293.66]],
      mystery: [[110, 155.56, 220, 246.94], [103.83, 155.56, 196, 246.94], [92.5, 138.59, 185, 220], [110, 164.81, 207.65, 261.63]],
      emotional: [[174.61, 220, 261.63, 329.63], [146.83, 220, 261.63, 349.23], [130.81, 196, 246.94, 329.63], [110, 164.81, 220, 329.63]],
      cinematic: [[73.42, 110, 146.83, 220, 329.63], [87.31, 130.81, 174.61, 261.63, 349.23], [65.41, 98, 130.81, 196, 293.66], [82.41, 123.47, 164.81, 246.94, 329.63]],
      action: [[110, 164.81, 220], [130.81, 196, 261.63], [146.83, 220, 293.66], [98, 146.83, 196]],
      multiplayer: [[130.81, 196, 261.63, 392], [164.81, 246.94, 329.63, 493.88], [146.83, 220, 293.66, 440], [110, 164.81, 220, 329.63]],
      celebration: [[261.63, 329.63, 392, 523.25], [293.66, 369.99, 440, 587.33], [329.63, 392, 493.88, 659.25], [392, 493.88, 587.33, 783.99]],
    };
    const chord = chords[mood][Math.floor(step / (mood === 'celebration' ? 4 : mood === 'action' ? 2 : 1)) % chords[mood].length];

    if (mood === 'celebration') {
      const note = chord[step % chord.length];
      this.tone(note, 0.34, 'triangle', 0.24, this.musicBus, 0.01);
      this.tone(note * 2, 0.28, 'sine', 0.09, this.musicBus, 0.01);
      if (step % 2 === 0) this.tone(note * 0.5, 0.24, 'sine', 0.22, this.musicBus, 0.01);
      return;
    }

    // Lush stereo-feeling detuned choir/pad + warm sub-bass + celestial shimmer bell
    this.tone(chord[0] * 0.5, 3.4, 'sine', 0.22, this.musicBus, 0.55); // deep sub bass
    for (let i = 0; i < chord.length; i++) {
      this.tone(chord[i], 3.2, 'triangle', 0.052, this.musicBus, 0.6, -7);
      this.tone(chord[i], 3.2, 'sine', 0.048, this.musicBus, 0.65, 7);
    }
    const bell = chord[(step + 2) % chord.length] * 2;
    this.tone(bell, 2.1, 'sine', 0.06, this.musicBus, 0.08);
    window.setTimeout(() => {
      if (this.musicBus) this.tone(chord[(step + 1) % chord.length] * 2, 1.5, 'triangle', 0.036, this.musicBus, 0.05);
    }, 520);
  }

  playFootstep(sprint = false) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const f = (sprint ? 102 : 80) + Math.random() * 24;
    this.tone(f, 0.075, 'triangle', sprint ? 0.12 : 0.075, this.sfxGain, 0.004);
  }

  playJump() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.18);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playAbility(kind: 'pulse' | 'dash' | 'aura' | 'sense' = 'pulse') {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const target = this.reverbBus ?? this.sfxGain;
    if (kind === 'pulse') {
      this.tone(146.83, 0.75, 'sine', 0.28, target, 0.01);
      this.tone(293.66, 0.85, 'triangle', 0.18, target, 0.02);
      this.tone(587.33, 1.0, 'sine', 0.14, target, 0.04);
    } else if (kind === 'dash') {
      this.tone(220, 0.24, 'sawtooth', 0.08, this.sfxGain, 0.01);
      this.tone(520, 0.34, 'sine', 0.16, target, 0.02);
    } else if (kind === 'aura') {
      this.tone(261.63, 1.1, 'sine', 0.18, target, 0.12);
      this.tone(392, 1.2, 'triangle', 0.14, target, 0.14);
    } else {
      this.tone(659.25, 0.9, 'sine', 0.16, target, 0.06);
      this.tone(987.77, 1.1, 'sine', 0.11, target, 0.1);
    }
  }

  playUiClick() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(660, 0.065, 'sine', 0.08, this.sfxGain, 0.004);
    this.tone(990, 0.08, 'triangle', 0.04, this.sfxGain, 0.008);
  }

  playDiscover() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const target = this.reverbBus ?? this.sfxGain;
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      window.setTimeout(() => this.tone(f, 0.75, 'triangle', 0.16, target, 0.02), i * 95);
    });
  }

  playMissionComplete() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const target = this.reverbBus ?? this.sfxGain;
    [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      window.setTimeout(() => {
        this.tone(f, i === 6 ? 1.8 : 0.55, 'triangle', 0.24, target, 0.01);
        this.tone(f * 0.5, 0.7, 'sine', 0.16, this.sfxGain!, 0.01);
      }, i * 85);
    });
    const prev = this.currentMood;
    this.setMood('celebration');
    window.setTimeout(() => { if (this.currentMood === 'celebration') this.setMood(prev); }, 4800);
  }

  playCollision(severity = 0.5) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const s = Math.max(0.25, Math.min(1, severity));
    this.tone(82 - s * 28, 0.3, 'sawtooth', 0.3 * s, this.sfxGain, 0.004);
    this.tone(48, 0.42, 'sine', 0.32 * s, this.sfxGain, 0.004);
    this.tone(240 + Math.random() * 140, 0.16, 'triangle', 0.16 * s, this.sfxGain, 0.005);
  }

  playEngineTick(speedRatio = 0.3) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const r = Math.min(1, Math.max(0, speedRatio));
    this.tone(54 + r * 92, 0.12, 'sawtooth', 0.036, this.sfxGain, 0.01);
    this.tone(108 + r * 184, 0.12, 'sine', 0.02, this.sfxGain, 0.01);
  }

  playHurt() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(140, 0.22, 'sawtooth', 0.2, this.sfxGain, 0.006);
    this.tone(76, 0.32, 'sine', 0.26, this.sfxGain, 0.008);
  }

  playWasted() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const target = this.reverbBus ?? this.sfxGain;
    this.tone(98, 2.2, 'sawtooth', 0.24, target, 0.03);
    this.tone(49, 2.8, 'sine', 0.36, this.sfxGain, 0.04);
    window.setTimeout(() => this.tone(73.42, 2.4, 'triangle', 0.2, target, 0.1), 400);
  }

  playPoliceSiren() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.3);
    osc.frequency.linearRampToValueAtTime(640, now + 0.6);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.64);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.66);
  }

  playCash() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(987.77, 0.16, 'triangle', 0.16, this.sfxGain, 0.005);
    window.setTimeout(() => this.tone(1318.5, 0.34, 'sine', 0.18, this.reverbBus ?? this.sfxGain!, 0.005), 75);
  }

  playBuildPlace() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(360, 0.1, 'triangle', 0.16, this.sfxGain, 0.005);
    window.setTimeout(() => this.tone(540, 0.16, 'sine', 0.13, this.sfxGain!, 0.005), 55);
  }

  playDoor() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(190, 0.18, 'triangle', 0.13, this.sfxGain, 0.01);
  }

  playArrest() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(196, 0.5, 'sawtooth', 0.16, this.sfxGain, 0.02);
    this.tone(146.83, 0.9, 'sine', 0.24, this.sfxGain, 0.04);
  }

  playElevator() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(240, 0.7, 'sine', 0.12, this.reverbBus ?? this.sfxGain, 0.06);
  }

  dispose() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    if (this.ctx) void this.ctx.close();
  }
}

export const audioEngine = new AudioEngine();
