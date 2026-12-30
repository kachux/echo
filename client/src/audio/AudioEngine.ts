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
 * High-energy FIRE synthwave & spatial cinematic Web Audio engine.
 * Features punchy kick drum, crisp snare/hi-hat groove, driving bassline,
 * stereo echo/reverb bus, lush pads, and zero external MP3 dependencies.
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
  private musicVolume = 0.78;
  private sfxVolume = 0.88;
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

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3400;
        lp.Q.value = 0.6;

        const delay = this.ctx.createDelay(1.0);
        delay.delayTime.value = 0.28;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.34;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.32;
        this.reverbBus = this.ctx.createGain();
        this.reverbBus.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(wet);
        wet.connect(this.masterGain);

        this.musicBus.gain.value = this.musicVolume * 0.54;
        this.sfxGain.gain.value = this.sfxVolume * 0.74;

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
      // ignore
    }
  }

  setVolumes(music: number, sfx: number) {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.musicBus && this.ctx) this.musicBus.gain.setTargetAtTime(this.musicVolume * 0.54, this.ctx.currentTime, 0.08);
    if (this.sfxGain && this.ctx) this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.74, this.ctx.currentTime, 0.08);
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
      menu: 1650,
      explore: 240,      // Pumping synthwave beat (125 BPM 8th notes!)
      mystery: 1900,
      emotional: 2150,
      action: 210,       // High-octane pursuit beat!
      multiplayer: 230,  // Driving upbeat co-op synthwave!
      cinematic: 1950,
      celebration: 210,
    };
    const tick = () => {
      if (!this.ctx || !this.musicBus || this.ctx.state !== 'running' || this.musicVolume <= 0.01) return;
      this.playBeat(this.currentMood, this.step++);
    };
    tick();
    this.musicTimer = window.setInterval(tick, tempo[this.currentMood]);
  }

  private tone(freq: number, dur: number, type: OscillatorType, peak: number, dest: AudioNode, atk = 0.01, detune = 0) {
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
    osc.stop(now + dur + 0.04);
  }

  private kick(peak = 0.34) {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private hihat(peak = 0.05) {
    if (!this.ctx || !this.musicBus) return;
    this.tone(6200 + Math.random() * 1800, 0.045, 'square', peak, this.musicBus, 0.002);
  }

  private snare(peak = 0.12) {
    if (!this.ctx || !this.musicBus) return;
    this.tone(195, 0.12, 'triangle', peak, this.musicBus, 0.003);
    this.tone(2400, 0.075, 'sawtooth', peak * 0.35, this.musicBus, 0.002);
  }

  private playBeat(mood: MusicMood, step: number) {
    if (!this.ctx || !this.musicBus) return;

    // FIRE Synthwave groove for Exploration / Multiplayer / Action!
    if (mood === 'explore' || mood === 'multiplayer' || mood === 'action') {
      const bar = Math.floor(step / 8) % 4;
      const roots = [55, 65.41, 73.42, 49]; // Am - C - D - G driving progression
      const arpSets = [
        [220, 261.63, 329.63, 440],
        [261.63, 329.63, 392, 523.25],
        [293.66, 349.23, 440, 587.33],
        [196, 246.94, 293.66, 392],
      ];
      const lead = [440, 0, 523.25, 0, 587.33, 523.25, 392, 0];

      // 4-on-the-floor punchy kick & crisp backbeat snare
      if (step % 2 === 0) this.kick(mood === 'action' ? 0.38 : 0.3);
      if (step % 4 === 2) this.snare(mood === 'action' ? 0.14 : 0.1);
      if (step % 2 === 1) this.hihat(0.032);

      // Driving 8th-note synthwave bassline
      this.tone(roots[bar] * (step % 2 === 1 ? 2 : 1), 0.18, 'sawtooth', 0.11, this.musicBus, 0.008);

      // Sparkling arpeggio
      const arp = arpSets[bar][step % 4];
      this.tone(arp, 0.2, 'triangle', 0.068, this.reverbBus ?? this.musicBus, 0.008);

      // Soaring synth lead hook
      const lNote = lead[step % 8];
      if (lNote > 0 && Math.floor(step / 16) % 2 === 0) {
        this.tone(lNote, 0.32, 'triangle', 0.095, this.reverbBus ?? this.musicBus, 0.015, 5);
      }
      return;
    }

    if (mood === 'celebration') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      if (step % 2 === 0) this.kick(0.32);
      if (step % 4 === 2) this.snare(0.11);
      this.tone(notes[step % 4], 0.28, 'triangle', 0.2, this.reverbBus ?? this.musicBus, 0.01);
      return;
    }

    // Lush atmospheric chords for Menu / Cinematic / Mystery / Emotional
    const chords: Record<string, number[][]> = {
      menu: [[146.83, 220, 261.63, 329.63], [130.81, 196, 246.94, 329.63], [110, 164.81, 220, 261.63], [116.54, 174.61, 220, 293.66]],
      mystery: [[110, 155.56, 220, 246.94], [103.83, 155.56, 196, 246.94], [92.5, 138.59, 185, 220], [110, 164.81, 207.65, 261.63]],
      emotional: [[174.61, 220, 261.63, 329.63], [146.83, 220, 261.63, 349.23], [130.81, 196, 246.94, 329.63], [110, 164.81, 220, 329.63]],
      cinematic: [[73.42, 110, 146.83, 220], [87.31, 130.81, 174.61, 261.63], [65.41, 98, 130.81, 196], [82.41, 123.47, 164.81, 246.94]],
    };
    const list = chords[mood] ?? chords.menu;
    const chord = list[step % list.length];
    this.tone(chord[0] * 0.5, 3.2, 'sine', 0.24, this.musicBus, 0.5);
    chord.forEach((f) => {
      this.tone(f, 3.0, 'triangle', 0.055, this.musicBus!, 0.55, -7);
      this.tone(f, 3.0, 'sine', 0.048, this.musicBus!, 0.6, 7);
    });
    this.tone(chord[(step + 2) % chord.length] * 2, 1.9, 'sine', 0.06, this.reverbBus ?? this.musicBus, 0.08);
  }

  playFootstep(sprint = false) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone((sprint ? 102 : 80) + Math.random() * 24, 0.07, 'triangle', sprint ? 0.12 : 0.07, this.sfxGain, 0.004);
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

  playFightHit(kind: 'slap' | 'kick' | 'blaster' = 'slap') {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    if (kind === 'slap') {
      this.tone(420, 0.08, 'sawtooth', 0.22, this.sfxGain, 0.003);
      this.tone(180, 0.12, 'triangle', 0.2, this.sfxGain, 0.004);
    } else if (kind === 'kick') {
      this.tone(125, 0.2, 'sawtooth', 0.3, this.sfxGain, 0.003);
      this.tone(68, 0.25, 'sine', 0.28, this.sfxGain, 0.004);
    } else {
      this.tone(880, 0.18, 'sawtooth', 0.16, this.reverbBus ?? this.sfxGain, 0.005);
      this.tone(320, 0.22, 'sine', 0.14, this.sfxGain, 0.005);
    }
  }

  playSplash() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(240, 0.22, 'sine', 0.14, this.reverbBus ?? this.sfxGain, 0.02);
    this.tone(520, 0.16, 'triangle', 0.08, this.reverbBus ?? this.sfxGain, 0.01);
  }

  playAbility(kind: 'pulse' | 'dash' | 'aura' | 'sense' = 'pulse') {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const t = this.reverbBus ?? this.sfxGain;
    if (kind === 'pulse') {
      this.tone(146.83, 0.7, 'sine', 0.28, t, 0.01);
      this.tone(293.66, 0.8, 'triangle', 0.18, t, 0.02);
      this.tone(587.33, 0.95, 'sine', 0.14, t, 0.04);
    } else if (kind === 'dash') {
      this.tone(220, 0.24, 'sawtooth', 0.08, this.sfxGain, 0.01);
      this.tone(520, 0.34, 'sine', 0.16, t, 0.02);
    } else if (kind === 'aura') {
      this.tone(261.63, 1.0, 'sine', 0.18, t, 0.12);
      this.tone(392, 1.1, 'triangle', 0.14, t, 0.14);
    } else {
      this.tone(659.25, 0.85, 'sine', 0.16, t, 0.06);
      this.tone(987.77, 1.0, 'sine', 0.11, t, 0.1);
    }
  }

  playUiClick() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(660, 0.06, 'sine', 0.08, this.sfxGain, 0.004);
  }

  playDiscover() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const t = this.reverbBus ?? this.sfxGain;
    [392, 493.88, 587.33, 783.99].forEach((f, i) => window.setTimeout(() => this.tone(f, 0.7, 'triangle', 0.16, t, 0.02), i * 95));
  }

  playMissionComplete() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const t = this.reverbBus ?? this.sfxGain;
    [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      window.setTimeout(() => {
        this.tone(f, i === 6 ? 1.8 : 0.5, 'triangle', 0.24, t, 0.01);
        this.tone(f * 0.5, 0.6, 'sine', 0.16, this.sfxGain!, 0.01);
      }, i * 85);
    });
    const prev = this.currentMood;
    this.setMood('celebration');
    window.setTimeout(() => { if (this.currentMood === 'celebration') this.setMood(prev); }, 4800);
  }

  playCollision(severity = 0.5) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const s = Math.max(0.25, Math.min(1, severity));
    this.tone(82 - s * 28, 0.28, 'sawtooth', 0.3 * s, this.sfxGain, 0.004);
    this.tone(48, 0.4, 'sine', 0.32 * s, this.sfxGain, 0.004);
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
    this.tone(76, 0.3, 'sine', 0.26, this.sfxGain, 0.008);
  }

  playWasted() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const t = this.reverbBus ?? this.sfxGain;
    this.tone(98, 2.2, 'sawtooth', 0.24, t, 0.03);
    this.tone(49, 2.8, 'sine', 0.36, this.sfxGain, 0.04);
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

  playHorn() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.tone(330, 0.28, 'sawtooth', 0.11, this.sfxGain, 0.01);
    this.tone(415.3, 0.28, 'triangle', 0.11, this.sfxGain, 0.01);
  }

  dispose() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    if (this.ctx) void this.ctx.close();
  }
}

export const audioEngine = new AudioEngine();
