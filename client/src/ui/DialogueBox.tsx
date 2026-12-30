import { useEffect, useState } from 'react';
import { ChevronRight, Volume2 } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { voiceEngine } from '../audio/VoiceEngine';
import type { CharacterKey, DialogueChoice, DialogueScene } from '../types';
import { KaelLogo } from './KaelLogo';

interface DialogueBoxProps {
  scene: DialogueScene;
  subtitlesEnabled: boolean;
  voiceEnabled: boolean;
  onFinish: (choiceValue?: string) => void;
}

export function DialogueBox({ scene, subtitlesEnabled, voiceEnabled, onFinish }: DialogueBoxProps) {
  const [lineIdx, setLineIdx] = useState(0);
  const [activeLines, setActiveLines] = useState(scene.lines);
  const [pickedChoice, setPickedChoice] = useState<string | undefined>(undefined);
  const [showChoices, setShowChoices] = useState(false);

  useEffect(() => {
    setLineIdx(0);
    setActiveLines(scene.lines);
    setPickedChoice(undefined);
    setShowChoices(false);
  }, [scene.id]);

  const current = activeLines[lineIdx];

  // Synchronized character voice delivery with emotion
  useEffect(() => {
    if (!current || !voiceEnabled) {
      voiceEngine.stop();
      return;
    }
    voiceEngine.speak(current.text, current.speakerKey || 'narrator', current.mood || 'neutral');
    return () => {
      voiceEngine.stop();
    };
  }, [current, voiceEnabled]);

  if (!current) return null;

  const chInfo =
    current.speakerKey && current.speakerKey !== 'arin' && current.speakerKey !== 'narrator'
      ? CHARACTERS[current.speakerKey as CharacterKey]
      : null;

  const accent = chInfo?.colorHex || (current.speakerKey === 'arin' ? '#7dd3fc' : '#94a3b8');

  const advance = () => {
    if (lineIdx + 1 < activeLines.length) {
      setLineIdx(lineIdx + 1);
      return;
    }
    if (!pickedChoice && scene.choices?.length) {
      setShowChoices(true);
      return;
    }
    onFinish(pickedChoice);
  };

  const handleChoice = (choice: DialogueChoice) => {
    setPickedChoice(choice.value);
    setShowChoices(false);
    setActiveLines(choice.replyLines);
    setLineIdx(0);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '16px calc(16px + var(--safe-right)) calc(20px + var(--safe-bottom)) calc(16px + var(--safe-left))',
        background: 'linear-gradient(to top, rgba(2,5,14,0.88) 0%, rgba(2,5,14,0.32) 48%, transparent 100%)',
      }}
      onClick={!showChoices ? advance : undefined}
    >
      <div
        className="glass-panel"
        style={{
          maxWidth: 720,
          width: '100%',
          margin: '0 auto',
          borderRadius: 18,
          padding: 18,
          borderColor: `${accent}66`,
          animation: 'slideUp 0.22s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
          {current.speakerKey === 'kael' ? (
            <KaelLogo size={44} glow />
          ) : (
            <div
              className="font-display"
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: `${accent}26`,
                border: `1.5px solid ${accent}`,
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: '1.1rem',
                color: accent,
                flexShrink: 0,
              }}
            >
              {current.speaker.charAt(0)}
            </div>
          )}
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="font-display" style={{ fontSize: '0.96rem', fontWeight: 700, color: accent }}>
                {current.speaker}
              </span>
              {current.mood && (
                <span
                  style={{
                    fontSize: '0.62rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    padding: '2px 7px',
                    borderRadius: 99,
                    background: 'rgba(148,163,184,0.16)',
                    color: '#cbd5e1',
                  }}
                >
                  {current.mood}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{scene.title}</div>
          </div>
        </div>

        {subtitlesEnabled && (
          <p style={{ fontSize: 'clamp(1.06rem, 3.1vw, 1.32rem)', fontWeight: 600, lineHeight: 1.5, color: '#ffffff', minHeight: 52, textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}>
            “{current.text}”
          </p>
        )}
        {!subtitlesEnabled && (
          <p style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Volume2 size={15} /> Voice speaking (subtitles turned off in Settings)
          </p>
        )}

        {showChoices && scene.choices ? (
          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            {scene.choices.map((c) => (
              <button
                key={c.value}
                onClick={() => handleChoice(c)}
                className="btn-secondary"
                style={{ justifyContent: 'flex-start', textAlign: 'left', borderColor: 'rgba(56,189,248,0.4)' }}
              >
                <ChevronRight size={16} color="#38bdf8" /> {c.label}
              </button>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
            <button onClick={advance} className="btn-primary" style={{ padding: '9px 18px', fontSize: '0.8rem' }}>
              {lineIdx + 1 < activeLines.length ? 'Next' : scene.choices?.length && !pickedChoice ? 'Choose' : 'Continue'}
              <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
