import { useEffect } from 'react';
import { SkipForward } from 'lucide-react';
import { voiceEngine } from '../audio/VoiceEngine';

export interface CutsceneMoment {
  kicker: string;
  caption: string;
  color?: string;
}

interface CutsceneBannerProps {
  moment: CutsceneMoment;
  subtitlesEnabled: boolean;
  voiceEnabled: boolean;
  onDone: () => void;
}

export function CutsceneBanner({ moment, subtitlesEnabled, voiceEnabled, onDone }: CutsceneBannerProps) {
  useEffect(() => {
    if (voiceEnabled) {
      voiceEngine.speak(moment.caption, 'narrator', 'mysterious');
    }
    const timer = window.setTimeout(onDone, 4800);
    return () => {
      window.clearTimeout(timer);
      voiceEngine.stop();
    };
  }, [moment.caption, voiceEnabled, onDone]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 68,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        pointerEvents: 'none',
      }}
    >
      {/* Top letterbox bar */}
      <div
        style={{
          height: 'calc(66px + var(--safe-top))',
          background: 'linear-gradient(to bottom, rgba(2,4,12,0.96), rgba(2,4,12,0.55) 75%, transparent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: 'calc(8px + var(--safe-top)) calc(18px + var(--safe-right)) 0',
          pointerEvents: 'auto',
        }}
      >
        <button
          onClick={onDone}
          className="glass-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 13px',
            borderRadius: 99,
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            color: '#f8fafc',
          }}
        >
          SKIP <SkipForward size={13} />
        </button>
      </div>

      {/* Bottom letterbox bar with HUGE crisp captions */}
      <div
        style={{
          minHeight: 'calc(146px + var(--safe-bottom))',
          background: 'linear-gradient(to top, rgba(2,4,12,0.96), rgba(2,4,12,0.72) 70%, transparent)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px 24px calc(22px + var(--safe-bottom))',
          textAlign: 'center',
          gap: 8,
          animation: 'fadeIn 0.35s ease',
        }}
      >
        <span
          className="font-display"
          style={{
            fontSize: 'clamp(0.82rem, 2.5vw, 1.05rem)',
            fontWeight: 800,
            letterSpacing: '0.28em',
            color: moment.color || '#38bdf8',
            textTransform: 'uppercase',
          }}
        >
          {moment.kicker}
        </span>
        {subtitlesEnabled && (
          <p
            style={{
              fontSize: 'clamp(1.22rem, 4vw, 1.9rem)',
              fontWeight: 700,
              color: '#ffffff',
              maxWidth: 840,
              lineHeight: 1.32,
              textShadow: '0 4px 20px rgba(0,0,0,0.95)',
            }}
          >
            {moment.caption}
          </p>
        )}
      </div>
    </div>
  );
}
