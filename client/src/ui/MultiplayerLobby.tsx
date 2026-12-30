import { useEffect, useState } from 'react';
import { X, Plus, Copy, Check, Users, UserPlus, LogOut, Send, Globe, Lock } from 'lucide-react';
import { api } from '../api';
import type { AuthUser, CharacterKey, RemotePlayer, RoomSummary } from '../types';

interface MultiplayerLobbyProps {
  user: AuthUser | null;
  characterKey: CharacterKey;
  currentRoomCode: string | null;
  remotePlayers: RemotePlayer[];
  onlineUsers: Array<{ userId: string; username: string; displayName: string; roomCode?: string }>;
  onRequireAuth: () => void;
  onJoinRoom: (code: string, name: string) => void;
  onLeaveRoom: () => void;
  onInviteFriend: (targetUserId: string, roomCode: string, roomName: string) => void;
  onClose: () => void;
}

export function MultiplayerLobby({
  user,
  characterKey,
  currentRoomCode,
  remotePlayers,
  onlineUsers,
  onRequireAuth,
  onJoinRoom,
  onLeaveRoom,
  onInviteFriend,
  onClose,
}: MultiplayerLobbyProps) {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomName, setRoomName] = useState('Meridian Squad');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [friends, setFriends] = useState<Array<{ friendshipId: string; userId: string; username: string; displayName: string; level: number }>>([]);
  const [incoming, setIncoming] = useState<Array<{ friendshipId: string; userId: string; username: string; displayName: string }>>([]);
  const [friendName, setFriendName] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const refresh = async () => {
    try {
      const r = await api.getPublicRooms();
      setRooms(r.rooms);
    } catch {
      // ignore
    }
    if (user) {
      try {
        const f = await api.getFriends();
        setFriends(f.friends);
        setIncoming(f.incoming);
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    void refresh();
  }, [user]);

  const handleCreate = async () => {
    if (!user) return onRequireAuth();
    setError('');
    try {
      const res = await api.createRoom({ name: roomName.trim() || 'Echo Room', visibility, characterKey });
      onJoinRoom(res.room.code, res.room.name);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create room.');
    }
  };

  const handleJoinCode = async (code: string) => {
    if (!user) return onRequireAuth();
    setError('');
    try {
      const res = await api.joinRoom(code.trim().toUpperCase(), characterKey);
      onJoinRoom(res.room.code, res.room.name);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Room not found.');
    }
  };

  const handleCopyInvite = () => {
    if (!currentRoomCode) return;
    const url = `${window.location.origin}/?room=${currentRoomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleAddFriend = async () => {
    if (!user || !friendName.trim()) return;
    setError('');
    try {
      await api.sendFriendRequest(friendName.trim());
      setStatusMsg('Friend request sent!');
      setFriendName('');
      void refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send request.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 className="font-display" style={{ fontSize: '1.1rem', letterSpacing: '0.12em', color: '#c084fc' }}>
              MULTIPLAYER LOBBY
            </h2>
            <p style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Real-time Socket.IO co-op • {onlineUsers.length} player(s) online</p>
          </div>
          <button className="btn-secondary" style={{ padding: 7 }} onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-scroll" style={{ display: 'grid', gap: 16 }}>
          {!user && (
            <div style={{ padding: 14, borderRadius: 14, background: 'rgba(168,85,247,0.14)', border: '1px solid rgba(168,85,247,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontSize: '0.84rem' }}>Sign in to create rooms, invite friends, and sync in real time.</span>
              <button className="btn-primary" onClick={onRequireAuth} style={{ padding: '8px 14px', fontSize: '0.76rem' }}>Sign In</button>
            </div>
          )}

          {currentRoomCode && (
            <div style={{ padding: 14, borderRadius: 14, background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.45)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div className="font-display" style={{ fontSize: '0.95rem', fontWeight: 700, color: '#38bdf8' }}>
                  Active Room: {currentRoomCode}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>
                  {remotePlayers.length + 1} player(s) inside this world right now
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-secondary" onClick={handleCopyInvite} style={{ padding: '8px 12px', fontSize: '0.76rem' }}>
                  {copied ? <><Check size={14} color="#34d399" /> Copied Link</> : <><Copy size={14} /> Copy Invite</>}
                </button>
                <button className="btn-secondary" onClick={() => { onLeaveRoom(); onClose(); }} style={{ padding: '8px 12px', fontSize: '0.76rem', color: '#f87171' }}>
                  <LogOut size={14} /> Leave
                </button>
              </div>
            </div>
          )}

          {error && <div style={{ color: '#f87171', fontSize: '0.8rem', padding: '8px 12px', borderRadius: 10, background: 'rgba(248,113,113,0.14)' }}>{error}</div>}
          {statusMsg && <div style={{ color: '#34d399', fontSize: '0.8rem' }}>{statusMsg}</div>}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {/* Create Room */}
            <div style={{ padding: 14, borderRadius: 14, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', display: 'grid', gap: 9 }}>
              <h3 className="font-display" style={{ fontSize: '0.82rem', color: '#38bdf8', letterSpacing: '0.1em' }}>CREATE ROOM</h3>
              <input className="echo-input" value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Room Name" />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button type="button" onClick={() => setVisibility('PUBLIC')} className={visibility === 'PUBLIC' ? 'btn-primary' : 'btn-secondary'} style={{ padding: '7px', fontSize: '0.72rem' }}>
                  <Globe size={13} /> Public
                </button>
                <button type="button" onClick={() => setVisibility('PRIVATE')} className={visibility === 'PRIVATE' ? 'btn-primary' : 'btn-secondary'} style={{ padding: '7px', fontSize: '0.72rem' }}>
                  <Lock size={13} /> Private
                </button>
              </div>
              <button onClick={handleCreate} className="btn-primary" style={{ padding: '10px', fontSize: '0.8rem' }}>
                <Plus size={15} /> Create & Enter
              </button>
            </div>

            {/* Join by Code */}
            <div style={{ padding: 14, borderRadius: 14, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', display: 'grid', gap: 9 }}>
              <h3 className="font-display" style={{ fontSize: '0.82rem', color: '#c084fc', letterSpacing: '0.1em' }}>JOIN WITH CODE</h3>
              <input className="echo-input" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="e.g. A7K9P2" maxLength={8} />
              <button onClick={() => handleJoinCode(joinCode)} className="btn-secondary" style={{ borderColor: 'rgba(168,85,247,0.5)' }}>
                Join Friend's Room
              </button>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Or share your room invite link from above so friends join in one tap.</div>
            </div>
          </div>

          {/* Public Rooms */}
          <div>
            <h3 className="font-display" style={{ fontSize: '0.8rem', color: '#94a3b8', letterSpacing: '0.1em', marginBottom: 8 }}>
              PUBLIC ROOMS ({rooms.length})
            </h3>
            {rooms.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: '#64748b' }}>No public rooms open yet. Create one to play with friends!</p>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {rooms.map((r) => (
                  <div key={r.id} style={{ padding: 11, borderRadius: 12, background: 'rgba(14,24,48,0.68)', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{r.name} <span style={{ color: '#38bdf8', fontSize: '0.74rem' }}>#{r.code}</span></div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Host: {r.hostName} • {r.memberCount}/{r.maxPlayers} players</div>
                    </div>
                    <button onClick={() => handleJoinCode(r.code)} className="btn-primary" style={{ padding: '7px 14px', fontSize: '0.74rem' }}>
                      Join
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Friends & Invites */}
          {user && (
            <div style={{ padding: 14, borderRadius: 14, background: 'rgba(14,24,48,0.65)', border: '1px solid var(--border-subtle)', display: 'grid', gap: 10 }}>
              <h3 className="font-display" style={{ fontSize: '0.8rem', color: '#34d399', letterSpacing: '0.1em', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Users size={14} /> FRIENDS & INVITES
              </h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="echo-input" value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder="Add friend by username..." />
                <button onClick={handleAddFriend} className="btn-secondary" style={{ flexShrink: 0 }}><UserPlus size={16} /></button>
              </div>
              {incoming.map((inc) => (
                <div key={inc.friendshipId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem', padding: '7px 10px', borderRadius: 10, background: 'rgba(52,211,153,0.12)' }}>
                  <span>{inc.displayName} (@{inc.username}) wants to be friends</span>
                  <button className="btn-primary" style={{ padding: '5px 10px', fontSize: '0.7rem' }} onClick={async () => { await api.acceptFriendRequest(inc.friendshipId); void refresh(); }}>
                    Accept
                  </button>
                </div>
              ))}
              {friends.length === 0 ? (
                <p style={{ fontSize: '0.76rem', color: '#64748b' }}>No friends added yet.</p>
              ) : (
                friends.map((fr) => (
                  <div key={fr.friendshipId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem', padding: '7px 10px', borderRadius: 10, background: 'rgba(6,10,24,0.55)' }}>
                    <span>{fr.displayName} <span style={{ color: '#64748b' }}>LV.{fr.level}</span></span>
                    {currentRoomCode && (
                      <button className="btn-secondary" style={{ padding: '5px 10px', fontSize: '0.7rem' }} onClick={() => onInviteFriend(fr.userId, currentRoomCode, roomName)}>
                        <Send size={12} /> Invite
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
