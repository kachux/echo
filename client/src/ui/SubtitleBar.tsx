import type { SubtitleData } from '../types';

interface SubtitleBarProps {
  subtitle: SubtitleData | null;
  enabled: boolean;
}

export function SubtitleBar({ subtitle, enabled }: SubtitleBarProps) {
  if (!enabled || !subtitle) return null;

  return (
    <div
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 'calc(24px + var(--safe-bottom))',
        transform: 'translateX(-50%)',
        zIndex: 66,
        maxWidth: 'min(820px, 92vw)',
        width: 'max-content',
        padding: '10px 20px',
        borderRadius: 12,
        background: 'rgba(2, 6, 16, 0.78)',
        backdropFilter: 'blur(6px)',
        textAlign: 'center',
        pointerEvents: 'none',
        animation: 'fadeIn 0.28s ease',
      }}
    >
      <span
        className="font-display"
        style={{
          fontSize: 'clamp(0.85rem, 2.5vw, 1.05rem)',
          fontWeight: 800,
          letterSpacing: '0.1em',
          color: subtitle.color || '#7dd3fc',
          marginRight: 8,
        }}
      >
        {subtitle.speaker.toUpperCase()}:
      </span>
      <span
        style={{
          fontSize: 'clamp(1.05rem, 3.3vw, 1.38rem)',
          fontWeight: 600,
          color: '#ffffff',
          lineHeight: 1.4,
          textShadow: '0 2px 10px rgba(0,0,0,0.95)',
        }}
      >
        “{subtitle.text}”
      </span>
    </div>
  );
}
