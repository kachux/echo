import { RotateCcw, MapPin } from 'lucide-react';

interface WastedOverlayProps {
  onRestart: () => void;
  onCheckpoint: () => void;
}

export function WastedOverlay({ onRestart, onCheckpoint }: WastedOverlayProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'radial-gradient(circle, rgba(20, 4, 8, 0.72) 0%, rgba(4, 4, 8, 0.94) 100%)',
        backdropFilter: 'grayscale(0.95) blur(4px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        padding: 24,
        textAlign: 'center',
        animation: 'fadeIn 0.7s ease forwards',
      }}
    >
      <h1
        className="font-display"
        style={{
          fontSize: 'clamp(3.6rem, 15vw, 7.2rem)',
          fontWeight: 900,
          letterSpacing: '0.24em',
          color: '#ffffff',
          textShadow: '0 0 42px rgba(248, 113, 113, 0.72), 0 8px 30px rgba(0, 0, 0, 0.9)',
          animation: 'titleReveal 1.1s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
      >
        WASTED
      </h1>
      <p style={{ color: '#cbd5e1', fontSize: '0.96rem', maxWidth: 420, letterSpacing: '0.06em' }}>
        Your journey paused here. Catch your breath and jump back in.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        <button className="btn-primary" onClick={onCheckpoint} style={{ padding: '13px 26px' }}>
          <MapPin size={17} /> Return to Checkpoint
        </button>
        <button className="btn-secondary" onClick={onRestart} style={{ padding: '13px 26px' }}>
          <RotateCcw size={17} /> Restart at Plaza
        </button>
      </div>
    </div>
  );
}
