import { ShieldAlert } from 'lucide-react';

interface ArrestOverlayProps {
  fine: number;
  onContinue: () => void;
}

export function ArrestOverlay({ fine, onContinue }: ArrestOverlayProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 84,
        background: 'radial-gradient(circle, rgba(12, 24, 58, 0.82) 0%, rgba(2, 6, 18, 0.95) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        padding: 24,
        textAlign: 'center',
        animation: 'fadeIn 0.45s ease',
      }}
    >
      <ShieldAlert size={52} color="#60a5fa" />
      <h2
        className="font-display"
        style={{
          fontSize: 'clamp(2.6rem, 11vw, 4.6rem)',
          fontWeight: 800,
          letterSpacing: '0.2em',
          color: '#f8fafc',
          textShadow: '0 0 32px rgba(59,130,246,0.65)',
        }}
      >
        DETAINED
      </h2>
      <p style={{ color: '#cbd5e1', fontSize: '0.95rem', maxWidth: 420 }}>
        Meridian Patrol brought you back to the station. A small fine of <strong style={{ color: '#fbbf24' }}>${fine}</strong> cleared your wanted level.
      </p>
      <button className="btn-primary" onClick={onContinue} style={{ padding: '12px 28px' }}>
        Return to Meridian Plaza
      </button>
    </div>
  );
}
