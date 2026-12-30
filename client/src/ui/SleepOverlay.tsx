import { Moon, Sun } from 'lucide-react';

interface SleepOverlayProps {
  phase: 'sleeping' | 'waking';
}

export function SleepOverlay({ phase }: SleepOverlayProps) {
  const waking = phase === 'waking';
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 88,
        background: waking
          ? 'radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.32) 0%, rgba(12, 24, 52, 0.92) 72%)'
          : 'radial-gradient(circle at 50% 42%, rgba(30, 58, 138, 0.38) 0%, rgba(2, 4, 12, 0.97) 75%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 24,
        textAlign: 'center',
        animation: 'fadeIn 0.5s ease',
      }}
    >
      {waking ? <Sun size={54} color="#fde68a" /> : <Moon size={54} color="#bae6fd" />}
      <h2
        className="font-display"
        style={{
          fontSize: 'clamp(2.1rem, 8vw, 3.8rem)',
          fontWeight: 800,
          letterSpacing: '0.18em',
          color: '#ffffff',
          textShadow: waking ? '0 0 32px rgba(251,191,36,0.65)' : '0 0 32px rgba(56,189,248,0.65)',
        }}
      >
        {waking ? 'GOOD MORNING' : 'RESTING...'}
      </h2>
      <p style={{ color: '#cbd5e1', fontSize: 'clamp(0.95rem, 2.8vw, 1.2rem)', letterSpacing: '0.08em' }}>
        {waking ? '07:30 AM • Health & Energy Restored' : 'Saving progress at Kael’s Villa...'}
      </p>
    </div>
  );
}
