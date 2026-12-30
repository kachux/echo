import type { CharacterMood } from '../types';

interface VoiceProfile {
  pitch: number;
  rate: number;
  genderHint: 'male' | 'female' | 'deep' | 'neutral';
}

const PROFILES: Record<string, VoiceProfile> = {
  kael: { pitch: 1.0, rate: 0.94, genderHint: 'male' },
  lyra: { pitch: 1.24, rate: 0.92, genderHint: 'female' },
  darius: { pitch: 0.78, rate: 0.88, genderHint: 'deep' },
  nox: { pitch: 0.92, rate: 0.96, genderHint: 'male' },
  ragnar: { pitch: 0.68, rate: 0.82, genderHint: 'deep' },
  arin: { pitch: 0.76, rate: 0.8, genderHint: 'deep' },
  narrator: { pitch: 0.86, rate: 0.86, genderHint: 'neutral' },
  police: { pitch: 0.82, rate: 1.02, genderHint: 'male' },
};

/**
 * Distinct, emotion-modulated character voice & narration synthesizer
 * powered by the browser Web Speech API (zero external downloads, works offline).
 */
export class VoiceEngine {
  private enabled = true;
  private voices: SpeechSynthesisVoice[] = [];
  private speakingListener?: (speaking: boolean, speakerKey?: string) => void;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const load = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
      };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  onSpeakingChange(cb: (speaking: boolean, speakerKey?: string) => void) {
    this.speakingListener = cb;
  }

  stop() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    this.speakingListener?.(false);
  }

  private pickVoice(hint: VoiceProfile['genderHint'], speakerKey: string): SpeechSynthesisVoice | undefined {
    const en = this.voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    if (en.length === 0) return this.voices[0];

    const femaleMatch = en.find((v) => /zira|samantha|victoria|karen|hazel|aria|jenny|sonia|female/i.test(v.name));
    const maleMatch = en.find((v) => /david|mark|george|daniel|guy|ryan|andrew|male/i.test(v.name));

    if (hint === 'female' && femaleMatch) return femaleMatch;
    if ((hint === 'male' || hint === 'deep') && maleMatch) return maleMatch;

    // Deterministic spread across available voices so characters sound distinct
    const idx = Math.abs(speakerKey.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % en.length;
    return en[idx];
  }

  speak(text: string, speakerKey = 'narrator', mood: CharacterMood = 'neutral') {
    this.stop();
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const clean = text.replace(/[“”"]/g, '').trim();
    if (!clean) return;

    try {
      const prof = PROFILES[speakerKey] ?? PROFILES.narrator;
      const utt = new SpeechSynthesisUtterance(clean);
      const v = this.pickVoice(prof.genderHint, speakerKey);
      if (v) utt.voice = v;

      let pitch = prof.pitch;
      let rate = prof.rate;
      if (mood === 'sad') {
        pitch *= 0.92;
        rate *= 0.88;
      } else if (mood === 'happy') {
        pitch *= 1.07;
        rate *= 1.04;
      } else if (mood === 'angry') {
        pitch *= 0.96;
        rate *= 1.08;
      } else if (mood === 'surprised') {
        pitch *= 1.12;
        rate *= 1.05;
      } else if (mood === 'mysterious') {
        pitch *= 0.9;
        rate *= 0.86;
      }

      utt.pitch = Math.max(0.5, Math.min(1.6, pitch));
      utt.rate = Math.max(0.68, Math.min(1.25, rate));
      utt.volume = 0.95;

      utt.onstart = () => this.speakingListener?.(true, speakerKey);
      utt.onend = () => this.speakingListener?.(false, speakerKey);
      utt.onerror = () => this.speakingListener?.(false, speakerKey);

      window.speechSynthesis.speak(utt);
    } catch {
      this.speakingListener?.(false);
    }
  }
}

export const voiceEngine = new VoiceEngine();
