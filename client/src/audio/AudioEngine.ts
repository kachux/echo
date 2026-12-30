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
 * Original procedural Web Audio API sound & music engine for ECHO.
 * Respects autoplay restrictions, needs zero external MP3 downloads, works 100% offline.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private currentMood: MusicMood = 'menu';
  private step = 0;
  private musicVolume = 0.65;
  private sfxVolume = 0.8;
  private unlocked = false;

  unlock() {
    if (this.unlocked && this.ctx?.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume * 0.42;
        this.sfxGain.gain.value = this.sfxVolume * 0.65;
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
      this.startLoop();
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  setVolumes(music: number, sfx: number) {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.42, this.ctx.currentTime, 0.08);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.65, this.ctx.currentTime, 0.08);
    }
  }

  setMood(mood: MusicMood) {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    this.step = 0;
    if (this.unlocked) {
      this.startLoop();
    }
  }

  private startLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    const moodTempo: Record<MusicMood, number> = {
      menu: 1650,
      explore: 1400,
      mystery: 1850,
      emotional: 2100,
      action: 520,
      multiplayer: 880,
      cinematic: 1950,
      celebration: 240,
    };

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.musicVolume <= 0.01) return;
      this.playMusicBeat(this.currentMood, this.step++);
    };

    tick();
    this.musicTimer = window.setInterval(tick, moodTempo[this.currentMood]);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    dest: AudioNode,
    attack = 0.04,
    detune = 0
  ) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detune) osc.detune.setValueAtTime(detune, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private playMusicBeat(mood: MusicMood, step: number) {
    if (!this.ctx || !this.musicGain) return;

    // Harmonic scales in Hz
    const chords: Record<MusicMood, number[][]> = {
      menu: [
        [146.83, 220, 261.63, 329.63], // Dm7/A
        [130.81, 196, 246.94, 329.63], // Cmaj7
        [110.0, 164.81, 220, 261.63],  // Am7
        [116.54, 174.61, 220, 293.66], // Bbmaj7
      ],
      explore: [
        [130.81, 196, 261.63, 329.63],
        [146.83, 220, 293.66, 349.23],
        [110.0, 164.81, 220, 261.63],
        [98.0, 146.83, 196, 293.66],
      ],
      mystery: [
        [110.0, 155.56, 220, 246.94],
        [103.83, 155.56, 196, 246.94],
        [92.5, 138.59, 185, 220],
        [110.0, 164.81, 207.65, 261.63],
      ],
      emotional: [
        [174.61, 220, 261.63, 329.63],
        [146.83, 220, 261.63, 349.23],
        [130.81, 196, 246.94, 329.63],
        [110.0, 164.81, 220, 329.63],
      ],
      cinematic: [
        [73.42, 110, 146.83, 220],
        [87.31, 130.81, 174.61, 261.63],
        [65.41, 98, 130.81, 196],
        [82.41, 123.47, 164.81, 246.94],
      ],
      action: [
        [110, 164.81, 220],
        [130.81, 196, 261.63],
        [146.83, 220, 293.66],
        [98, 146.83, 196],
      ],
      multiplayer: [
        [130.81, 196, 261.63, 392],
        [164.81, 246.94, 329.63, 493.88],
        [146.83, 220, 293.66, 440],
        [110, 164.81, 220, 329.63],
      ],
      celebration: [
        [261.63, 329.63, 392, 523.25],
        [293.66, 369.99, 440, 587.33],
        [329.63, 392, 493.88, 659.25],
        [392, 493.88, 587.33, 783.99],
      ],
    };

    const set = chords[mood];
    const chord = set[Math.floor(step / (mood === 'celebration' ? 4 : mood === 'action' ? 2 : 1)) % set.length];

    if (mood === 'celebration') {
      const note = chord[step % chord.length];
      this.playTone(note, 0.28, 'triangle', 0.22, this.musicGain, 0.01);
      if (step % 2 === 0) {
        this.playTone(note * 0.5, 0.22, 'sine', 0.2, this.musicGain, 0.01);
      }
      return;
    }

    if (mood === 'action') {
      this.playTone(chord[0] * 0.5, 0.35, 'sawtooth', 0.06, this.musicGain, 0.02);
      this.playTone(chord[step % chord.length] * 2, 0.24, 'triangle', 0.07, this.musicGain, 0.01);
      return;
    }

    if (mood === 'multiplayer') {
      const arp = chord[step % chord.length] * 2;
      this.playTone(chord[0], 0.9, 'sine', 0.14, this.musicGain, 0.08);
      this.playTone(arp, 0.45, 'triangle', 0.1, this.musicGain, 0.02);
      return;
    }

    // Lush atmospheric pad + delicate high bell note
    for (let i = 0; i < chord.length; i++) {
      this.playTone(chord[i], 2.9, i === 0 ? 'sine' : 'triangle', i === 0 ? 0.16 : 0.055, this.musicGain, 0.45, i % 2 === 0 ? -4 : 4);
    }
    const bell = chord[(step + 2) % chord.length] * 2;
    this.playTone(bell, 1.8, 'sine', 0.045, this.musicGain, 0.12);
  }

  playFootstep(sprint = false) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const freq = (sprint ? 110 : 88) + Math.random() * 26;
    this.playTone(freq, 0.065, 'triangle', sprint ? 0.11 : 0.07, this.sfxGain, 0.005);
  }

  playJump() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.16);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playAbility(kind: 'pulse' | 'dash' | 'aura' | 'sense' = 'pulse') {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    if (kind === 'pulse') {
      this.playTone(196, 0.55, 'sine', 0.26, this.sfxGain, 0.01);
      this.playTone(392, 0.65, 'triangle', 0.16, this.sfxGain, 0.02);
      this.playTone(587.33, 0.8, 'sine', 0.11, this.sfxGain, 0.04);
    } else if (kind === 'dash') {
      this.playTone(280, 0.22, 'sawtooth', 0.09, this.sfxGain, 0.01);
      this.playTone(560, 0.28, 'sine', 0.14, this.sfxGain, 0.02);
    } else if (kind === 'aura') {
      this.playTone(261.63, 0.9, 'sine', 0.16, this.sfxGain, 0.1);
      this.playTone(392, 0.95, 'triangle', 0.12, this.sfxGain, 0.12);
    } else {
      this.playTone(659.25, 0.7, 'sine', 0.14, this.sfxGain, 0.05);
      this.playTone(880, 0.9, 'sine', 0.1, this.sfxGain, 0.09);
    }
  }

  playUiClick() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(520, 0.07, 'sine', 0.09, this.sfxGain, 0.005);
  }

  playDiscover() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    [392, 493.88, 587.33].forEach((f, i) => {
      window.setTimeout(() => {
        if (this.sfxGain) this.playTone(f, 0.55, 'triangle', 0.14, this.sfxGain, 0.02);
      }, i * 95);
    });
  }

  playMissionComplete() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      window.setTimeout(() => {
        if (!this.sfxGain) return;
        this.playTone(f, i === notes.length - 1 ? 1.3 : 0.45, 'triangle', 0.24, this.sfxGain, 0.01);
        this.playTone(f * 0.5, 0.55, 'sine', 0.16, this.sfxGain, 0.01);
      }, i * 85);
    });
    const prevMood = this.currentMood;
    this.setMood('celebration');
    window.setTimeout(() => {
      if (this.currentMood === 'celebration') this.setMood(prevMood);
    }, 4400);
  }

  playCollision(severity = 0.5) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const s = Math.max(0.2, Math.min(1, severity));
    this.playTone(95 - s * 30, 0.24, 'sawtooth', 0.28 * s, this.sfxGain, 0.005);
    this.playTone(58, 0.34, 'square', 0.18 * s, this.sfxGain, 0.005);
    this.playTone(220 + Math.random() * 90, 0.14, 'triangle', 0.14 * s, this.sfxGain, 0.005);
  }

  playEngineTick(speedRatio = 0.3) {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const f = 48 + Math.min(1, Math.max(0, speedRatio)) * 88;
    this.playTone(f, 0.11, 'sawtooth', 0.032, this.sfxGain, 0.01);
  }

  playHurt() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(150, 0.18, 'sawtooth', 0.18, this.sfxGain, 0.008);
    this.playTone(90, 0.26, 'sine', 0.22, this.sfxGain, 0.01);
  }

  playWasted() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(110, 1.9, 'sawtooth', 0.22, this.sfxGain, 0.02);
    this.playTone(55, 2.3, 'sine', 0.32, this.sfxGain, 0.03);
    window.setTimeout(() => {
      if (this.sfxGain) this.playTone(82.41, 2.0, 'triangle', 0.18, this.sfxGain, 0.08);
    }, 360);
  }

  playPoliceSiren() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(920, now + 0.28);
    osc.frequency.linearRampToValueAtTime(620, now + 0.56);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playCash() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(880, 0.16, 'triangle', 0.16, this.sfxGain, 0.005);
    window.setTimeout(() => {
      if (this.sfxGain) this.playTone(1174.66, 0.28, 'sine', 0.18, this.sfxGain, 0.005);
    }, 75);
  }

  playBuildPlace() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(320, 0.09, 'triangle', 0.16, this.sfxGain, 0.005);
    window.setTimeout(() => {
      if (this.sfxGain) this.playTone(480, 0.14, 'sine', 0.12, this.sfxGain, 0.005);
    }, 55);
  }

  playDoor() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(180, 0.18, 'triangle', 0.12, this.sfxGain, 0.01);
  }

  playArrest() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(196, 0.5, 'sawtooth', 0.16, this.sfxGain, 0.02);
    this.playTone(146.83, 0.9, 'sine', 0.22, this.sfxGain, 0.04);
  }

  playElevator() {
    if (!this.ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    this.playTone(220, 0.65, 'sine', 0.12, this.sfxGain, 0.05);
    this.playTone(440, 0.5, 'triangle', 0.08, this.sfxGain, 0.08);
  }

  dispose() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    if (this.ctx) void this.ctx.close();
  }
}

export const audioEngine = new AudioEngine();
