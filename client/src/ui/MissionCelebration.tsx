import { Sparkles, Trophy, Gift } from 'lucide-react';
import type { CelebrationData } from '../types';

interface MissionCelebrationProps {
  data: CelebrationData;
  onDismiss: () => void;
}

export function MissionCelebration({ data, onDismiss }: MissionCelebrationProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      {/* Expanding luminous ring burst */}
      <div
        style={{
          position: 'absolute',
          width: 240,
          height: 240,
          borderRadius: '50%',
          border: '4px solid #38bdf8',
          boxShadow: '0 0 40px #38bdf8',
          animation: 'ringBurst 1.1s ease-out forwards',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 240,
          height: 240,
          borderRadius: '50%',
          border: '3px solid #fbbf24',
          animation: 'ringBurst 1.4s ease-out 0.15s forwards',
        }}
      />

      {/* Giant Animated Seal Stamp */}
      <div
        style={{
          padding: '22px 34px',
          borderRadius: 22,
          border: '3px solid #fbbf24',
          background: 'radial-gradient(circle, rgba(14,24,48,0.92) 0%, rgba(5,10,24,0.88) 100%)',
          boxShadow: '0 0 55px rgba(251,191,36,0.45), 0 0 28px rgba(56,189,248,0.4), inset 0 0 24px rgba(251,191,36,0.18)',
          textAlign: 'center',
          maxWidth: 440,
          width: '100%',
          animation: 'sealStamp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards',
          pointerEvents: 'auto',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fbbf24', marginBottom: 6 }}>
          <Sparkles size={18} />
          <Trophy size={22} />
          <Sparkles size={18} />
        </div>

        <h2
          className="font-display"
          style={{
            fontSize: 'clamp(1.7rem, 6vw, 2.5rem)',
            fontWeight: 800,
            letterSpacing: '0.1em',
            lineHeight: 1.05,
            background: 'linear-gradient(135deg, #fef08a 0%, #fbbf24 50%, #38bdf8 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          MISSION COMPLETED
        </h2>

        <p className="font-display" style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc', marginTop: 10 }}>
          {data.title}
        </p>

        {data.completedBy && (
          <p style={{ fontSize: '0.75rem', color: '#c084fc', marginTop: 3 }}>
            Completed with squad • Triggered by {data.completedBy}
          </p>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          <span className="glass-pill" style={{ padding: '5px 12px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 700, color: '#38bdf8' }}>
            +{data.rewardXp} XP
          </span>
          <span className="glass-pill" style={{ padding: '5px 12px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 700, color: '#fbbf24' }}>
            +{data.rewardShards} Echo Shards
          </span>
          {data.rewardItem && (
            <span className="glass-pill" style={{ padding: '5px 12px', borderRadius: 99, fontSize: '0.78rem', fontWeight: 600, color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Gift size={13} /> {data.rewardItem}
            </span>
          )}
        </div>

        <button onClick={onDismiss} className="btn-primary" style={{ marginTop: 16, padding: '8px 20px', fontSize: '0.78rem' }}>
          Continue Adventure
        </button>
      </div>
    </div>
  );
}
