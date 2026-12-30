import { Clock, ShieldAlert } from 'lucide-react';

interface ArrestOverlayProps {
  fine: number;
  jailSeconds: number;
  wantedStars: number;
  onPayBail: () => void;
  onReleased: () => void;
}

export function ArrestOverlay({ fine, jailSeconds, wantedStars, onPayBail, onReleased }: ArrestOverlayProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'repeating-linear-gradient(90deg, rgba(2,6,18,0.88) 0px, rgba(2,6,18,0.88) 46px, rgba(30,41,59,0.95) 46px, rgba(30,41,59,0.95) 56px)',
        backdropFilter: 'grayscale(0.75) blur(3px)',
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
      <ShieldAlert size={54} color="#60a5fa" />
      <h2
        className="font-display"
        style={{
          fontSize: 'clamp(2.8rem, 12vw, 5.2rem)',
          fontWeight: 900,
          letterSpacing: '0.22em',
          color: '#ffffff',
          textShadow: '0 0 38px rgba(59,130,246,0.85)',
        }}
      >
        BUSTED
      </h2>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} style={{ fontSize: '1.3rem', color: n <= Math.max(1, wantedStars) ? '#ef4444' : '#334155' }}>★</span>
        ))}
      </div>
      <div className="glass-panel" style={{ padding: '14px 24px', borderRadius: 16, display: 'grid', gap: 6 }}>
        <div className="font-display" style={{ fontSize: '0.88rem', color: '#93c5fd', letterSpacing: '0.12em' }}>
          MERIDIAN JAIL CELL
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: '1.3rem', fontWeight: 800, color: '#fbbf24' }}>
          <Clock size={18} /> {jailSeconds > 0 ? `${jailSeconds}s` : 'RELEASED'}
        </div>
        <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Fine: ${fine}</div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        {jailSeconds > 0 ? (
          <button className="btn-primary" onClick={onPayBail} style={{ padding: '12px 24px' }}>
            Pay Bail (${fine}) &amp; Exit
          </button>
        ) : (
          <button className="btn-primary" onClick={onReleased} style={{ padding: '12px 28px' }}>
            Walk Free → Home
          </button>
        )}
      </div>
    </div>
  );
}
