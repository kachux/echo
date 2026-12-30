import { useState } from 'react';
import { X, LogOut, ShieldCheck } from 'lucide-react';
import { api, setToken } from '../api';
import type { AuthUser } from '../types';
import { KaelLogo } from './KaelLogo';

interface AuthModalProps {
  user: AuthUser | null;
  onAuthenticated: (user: AuthUser, token: string) => void;
  onLoggedOut: () => void;
  onClose: () => void;
}

export function AuthModal({ user, onAuthenticated, onLoggedOut, onClose }: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (tab === 'login') {
        const res = await api.login(username || email, password);
        setToken(res.token);
        onAuthenticated(res.user, res.token);
        onClose();
      } else {
        const res = await api.register({ email, username, displayName: displayName || username, password });
        setToken(res.token);
        onAuthenticated(res.user, res.token);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to ECHO server.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    onLoggedOut();
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KaelLogo size={30} glow={false} />
            <h2 className="font-display" style={{ fontSize: '1.05rem', letterSpacing: '0.1em' }}>
              {user ? 'PLAYER PROFILE' : 'ECHO ACCOUNT'}
            </h2>
          </div>
          <button className="btn-secondary" style={{ padding: 7 }} onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-scroll">
          {user ? (
            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, background: 'rgba(14,24,48,0.75)', border: '1px solid rgba(56,189,248,0.3)' }}>
                <KaelLogo size={54} glow />
                <div>
                  <div className="font-display" style={{ fontSize: '1.15rem', fontWeight: 700 }}>{user.profile.displayName}</div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>@{user.username} • {user.email}</div>
                  <div style={{ fontSize: '0.75rem', color: '#38bdf8', marginTop: 4 }}>
                    Level {user.profile.level} • {user.profile.xp} XP • {user.profile.echoShards} Shards
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#34d399', display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} /> Connected to live PostgreSQL database
              </div>
              <button className="btn-secondary" onClick={handleLogout}>
                <LogOut size={16} /> Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 11 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button type="button" onClick={() => setTab('login')} className={tab === 'login' ? 'btn-primary' : 'btn-secondary'} style={{ padding: '9px' }}>
                  Sign In
                </button>
                <button type="button" onClick={() => setTab('register')} className={tab === 'register' ? 'btn-primary' : 'btn-secondary'} style={{ padding: '9px' }}>
                  Create Account
                </button>
              </div>

              {tab === 'register' && (
                <>
                  <input className="echo-input" type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <input className="echo-input" type="text" placeholder="Display Name (optional)" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                </>
              )}
              <input
                className="echo-input"
                type="text"
                required
                placeholder={tab === 'login' ? 'Username or email' : 'Username (letters, numbers, _)'}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <input
                className="echo-input"
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              {error && <div style={{ color: '#f87171', fontSize: '0.8rem', padding: '8px 10px', borderRadius: 10, background: 'rgba(248,113,113,0.12)' }}>{error}</div>}

              <button type="submit" disabled={busy} className="btn-primary" style={{ marginTop: 4 }}>
                {busy ? 'Please wait...' : tab === 'login' ? 'Sign In & Sync' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
