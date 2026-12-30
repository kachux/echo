import {
  Play,
  Globe,
  WifiOff,
  Users,
  Settings,
  Film,
  Maximize,
  Minimize,
  UserCircle2,
  BookOpen,
} from 'lucide-react';
import { KaelLogo } from './KaelLogo';
import type { AuthUser, GameMode } from '../types';

interface MainMenuProps {
  hasContinue: boolean;
  isFullscreen: boolean;
  user: AuthUser | null;
  online: boolean;
  onContinue: () => void;
  onStartMode: (mode: GameMode) => void;
  onOpenCharacters: () => void;
  onOpenSettings: () => void;
  onReplayIntro: () => void;
  onOpenAuth: () => void;
  onToggleFullscreen: () => void;
}

export function MainMenu({
  hasContinue,
  isFullscreen,
  user,
  online,
  onContinue,
  onStartMode,
  onOpenCharacters,
  onOpenSettings,
  onReplayIntro,
  onOpenAuth,
  onToggleFullscreen,
}: MainMenuProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 35,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 'calc(14px + var(--safe-top)) calc(18px + var(--safe-right)) calc(18px + var(--safe-bottom)) calc(18px + var(--safe-left))',
        background: 'linear-gradient(95deg, rgba(4, 7, 18, 0.88) 0%, rgba(4, 7, 18, 0.42) 55%, rgba(4, 7, 18, 0.16) 100%)',
        pointerEvents: 'none',
      }}
    >
      {/* Top Status Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, pointerEvents: 'auto' }}>
        <div className="glass-pill" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 99 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 99,
              background: online ? '#34d399' : '#f59e0b',
              boxShadow: online ? '0 0 10px #34d399' : '0 0 10px #f59e0b',
            }}
          />
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1' }}>
            {online ? 'ONLINE • 2026' : 'OFFLINE READY'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={onOpenAuth}
            className="glass-pill"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 99,
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            {user ? <KaelLogo size={22} glow={false} /> : <UserCircle2 size={18} color="#38bdf8" />}
            <span>{user ? user.profile.displayName : 'Account'}</span>
          </button>

          <button
            onClick={onReplayIntro}
            className="glass-pill"
            title="Replay Intro"
            style={{ width: 38, height: 38, borderRadius: 99, display: 'grid', placeItems: 'center' }}
          >
            <Film size={16} color="#94a3b8" />
          </button>

          <button
            onClick={onToggleFullscreen}
            className="glass-pill"
            title="Toggle Fullscreen"
            style={{ width: 38, height: 38, borderRadius: 99, display: 'grid', placeItems: 'center' }}
          >
            {isFullscreen ? <Minimize size={16} color="#38bdf8" /> : <Maximize size={16} color="#38bdf8" />}
          </button>
        </div>
      </div>

      {/* Main Title & Vertical Navigation */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          maxWidth: 380,
          width: '100%',
          marginTop: 'auto',
          marginBottom: 'auto',
          pointerEvents: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <KaelLogo size={64} glow />
          <div>
            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(2.6rem, 8vw, 3.9rem)',
                fontWeight: 800,
                lineHeight: 0.95,
                letterSpacing: '0.16em',
                background: 'linear-gradient(135deg, #f8fafc 0%, #38bdf8 60%, #a855f7 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              ECHO
            </h1>
            <p style={{ fontSize: '0.84rem', color: '#cbd5e1', letterSpacing: '0.08em', marginTop: 4 }}>
              Some secrets never disappear.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 9 }}>
          {hasContinue && (
            <button onClick={onContinue} className="btn-primary" style={{ justifyContent: 'space-between', padding: '14px 20px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <Play size={18} fill="currentColor" /> Continue
              </span>
              <span style={{ fontSize: '0.7rem', opacity: 0.78 }}>RESUME</span>
            </button>
          )}

          <button
            onClick={() => onStartMode('STORY')}
            className={hasContinue ? 'btn-secondary' : 'btn-primary'}
            style={{ justifyContent: 'space-between', padding: '13px 18px' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <BookOpen size={17} /> Story Mode
            </span>
            <span style={{ fontSize: '0.68rem', opacity: 0.72 }}>OPEN WORLD</span>
          </button>

          <button
            onClick={() => onStartMode('MULTIPLAYER')}
            className="btn-secondary"
            style={{ justifyContent: 'space-between', padding: '13px 18px' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <Globe size={17} color="#a855f7" /> Multiplayer
            </span>
            <span style={{ fontSize: '0.68rem', color: '#c084fc' }}>ONLINE CO-OP</span>
          </button>

          <button
            onClick={() => onStartMode('OFFLINE')}
            className="btn-secondary"
            style={{ justifyContent: 'space-between', padding: '13px 18px' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <WifiOff size={17} color="#34d399" /> Offline Mode
            </span>
            <span style={{ fontSize: '0.68rem', color: '#6ee7b7' }}>NO INTERNET</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginTop: 2 }}>
            <button onClick={onOpenCharacters} className="btn-secondary" style={{ padding: '11px 14px' }}>
              <Users size={16} color="#38bdf8" /> Characters
            </button>
            <button onClick={onOpenSettings} className="btn-secondary" style={{ padding: '11px 14px' }}>
              <Settings size={16} color="#94a3b8" /> Settings
            </button>
          </div>
        </div>
      </div>

      {/* Footer note */}
      <div style={{ fontSize: '0.72rem', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
        <span>KAEL VARETH • 2026</span>
        <span>v1.0 • Mobile-First 3D</span>
      </div>
    </div>
  );
}
