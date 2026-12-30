import { useEffect } from 'react';
import { SkipForward } from 'lucide-react';
import { KaelLogo } from './KaelLogo';
import { voiceEngine } from '../audio/VoiceEngine';

interface CinematicOverlayProps {
  shotIndex: number;
  subtitlesEnabled: boolean;
  voiceEnabled: boolean;
  onSkip: () => void;
}

const SHOT_TEXT: Array<{ kicker?: string; title?: string; subtitle: string; color?: string }> = [
  { kicker: 'YEAR 2026', subtitle: 'Meridian City remembers the night the lights went quiet.' },
  { kicker: 'THE VALLEY', subtitle: 'Beyond the river and the pines, seven years of silence wait to break.' },
  { kicker: 'KAEL VARETH • 19', title: 'KAEL', subtitle: 'His father disappeared in 2019. Tonight, the watch woke up.', color: '#38bdf8' },
  { kicker: 'LYRA ELWYN • 18', title: 'LYRA', subtitle: 'She heard the sky split over Whisper Forest.', color: '#34d399' },
  { kicker: 'DARIUS THORNE • 24', title: 'DARIUS', subtitle: 'A former officer bound by a promise of silence.', color: '#f59e0b' },
  { kicker: 'NOX VALERIAN • 22', title: 'NOX', subtitle: 'He knows which locked doors were meant to stay open.', color: '#a855f7' },
  { kicker: 'RAGNAR VOSS • 48', title: 'RAGNAR', subtitle: 'Some truths stay buried to keep the people we love alive.', color: '#94a3b8' },
  { kicker: 'TITLE', title: 'ECHO I', subtitle: 'Some secrets never disappear.', color: '#38bdf8' },
];

export function CinematicOverlay({ shotIndex, subtitlesEnabled, voiceEnabled, onSkip }: CinematicOverlayProps) {
  const shot = SHOT_TEXT[Math.max(0, Math.min(SHOT_TEXT.length - 1, shotIndex))];
  const isTitle = shotIndex >= 7;

  useEffect(() => {
    if (!voiceEnabled) return;
    voiceEngine.speak(shot.subtitle, 'narrator', isTitle ? 'mysterious' : 'neutral');
    return () => voiceEngine.stop();
  }, [shotIndex, voiceEnabled, shot.subtitle, isTitle]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {/* Top cinematic letterbox bar */}
      <div
        style={{
          height: 'calc(54px + var(--safe-top))',
          background: 'linear-gradient(to bottom, rgba(2,4,10,0.96), rgba(2,4,10,0.65) 72%, transparent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: 'calc(8px + var(--safe-top)) calc(16px + var(--safe-right)) 0',
          pointerEvents: 'auto',
        }}
      >
        <button
          onClick={onSkip}
          className="glass-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 99,
            fontSize: '0.78rem',
            fontWeight: 600,
            letterSpacing: '0.08em',
            color: '#e2e8f0',
          }}
        >
          SKIP INTRO
          <SkipForward size={14} />
        </button>
      </div>

      {/* Center Title Reveal on final shot */}
      {isTitle && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            textAlign: 'center',
            padding: '0 24px',
            animation: 'fadeIn 0.8s ease',
          }}
        >
          <KaelLogo size={86} glow />
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(3.2rem, 11vw, 5.6rem)',
              fontWeight: 800,
              lineHeight: 1,
              background: 'linear-gradient(135deg, #f8fafc 0%, #7dd3fc 52%, #a855f7 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 0 42px rgba(56, 189, 248, 0.35)',
              animation: 'titleReveal 1.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          >
            ECHO I
          </h1>
          <p
            style={{
              fontSize: 'clamp(0.95rem, 2.8vw, 1.2rem)',
              color: '#cbd5e1',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
            }}
          >
            Some secrets never disappear.
          </p>
        </div>
      )}

      {/* Bottom letterbox bar + character intro caption */}
      <div
        style={{
          minHeight: 'calc(112px + var(--safe-bottom))',
          background: 'linear-gradient(to top, rgba(2,4,10,0.96), rgba(2,4,10,0.72) 68%, transparent)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '12px 22px calc(18px + var(--safe-bottom))',
          textAlign: 'center',
          gap: 6,
        }}
      >
        {!isTitle && subtitlesEnabled && (
          <>
            {shot.kicker && (
              <span
                className="font-display"
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  letterSpacing: '0.24em',
                  color: shot.color || '#38bdf8',
                  textTransform: 'uppercase',
                }}
              >
                {shot.kicker}
              </span>
            )}
            <p
              style={{
                fontSize: 'clamp(1.1rem, 3.4vw, 1.48rem)',
                fontWeight: 600,
                color: '#ffffff',
                maxWidth: 740,
                lineHeight: 1.42,
                padding: '6px 16px',
                borderRadius: 10,
                background: 'rgba(2, 6, 16, 0.65)',
                textShadow: '0 2px 12px rgba(0,0,0,0.95)',
              }}
            >
              {shot.subtitle}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
