import { Pause, Maximize, Minimize, Backpack, MessageSquare, Users, Cloud, WifiOff, MapPin } from 'lucide-react';
import { Minimap } from './Minimap';
import type { GameMode, MissionDef, PlayerSnapshot, RemotePlayer } from '../types';

interface HudProps {
  mode: GameMode;
  snap: PlayerSnapshot;
  activeMission: MissionDef | null;
  discovered: string[];
  remotePlayers: RemotePlayer[];
  roomCode?: string | null;
  isFullscreen: boolean;
  syncStatus: 'synced' | 'offline' | 'syncing';
  xp: number;
  level: number;
  shards: number;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenChat: () => void;
  onOpenLobby: () => void;
  onOpenPause: () => void;
  onToggleFullscreen: () => void;
  onInteract: () => void;
}

export function Hud({
  mode,
  snap,
  activeMission,
  discovered,
  remotePlayers,
  roomCode,
  isFullscreen,
  syncStatus,
  level,
  shards,
  onOpenMap,
  onOpenInventory,
  onOpenChat,
  onOpenLobby,
  onOpenPause,
  onToggleFullscreen,
  onInteract,
}: HudProps) {
  const modeColor = mode === 'STORY' ? '#38bdf8' : mode === 'MULTIPLAYER' ? '#a855f7' : '#34d399';
  const distToMission = activeMission
    ? Math.round(Math.hypot(snap.x - activeMission.targetX, snap.z - activeMission.targetZ))
    : null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 25, pointerEvents: 'none' }}>
      {/* Top Left: Vitals + Mode + Active Mission */}
      <div
        style={{
          position: 'absolute',
          top: `calc(10px + var(--safe-top))`,
          left: `calc(12px + var(--safe-left))`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          maxWidth: 'min(290px, 60vw)',
        }}
      >
        <div className="glass-panel" style={{ padding: '8px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="font-display" style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', color: modeColor }}>
              {mode}{roomCode ? ` • ${roomCode}` : ''}
            </span>
            <span style={{ fontSize: '0.66rem', color: '#cbd5e1', fontWeight: 600 }}>
              LV.{level} • <span style={{ color: '#fbbf24' }}>{shards} ◆</span>
            </span>
          </div>

          {/* Health */}
          <div style={{ height: 5, borderRadius: 99, background: 'rgba(15,23,42,0.8)', overflow: 'hidden' }}>
            <div style={{ width: `${snap.health}%`, height: '100%', background: 'linear-gradient(90deg,#10b981,#34d399)' }} />
          </div>
          {/* Energy */}
          <div style={{ height: 5, borderRadius: 99, background: 'rgba(15,23,42,0.8)', overflow: 'hidden' }}>
            <div style={{ width: `${snap.energy}%`, height: '100%', background: 'linear-gradient(90deg,#0ea5e9,#818cf8)' }} />
          </div>
        </div>

        {activeMission && (
          <button
            onClick={onOpenMap}
            className="glass-panel"
            style={{
              textAlign: 'left',
              padding: '8px 12px',
              borderRadius: 12,
              borderLeft: '3px solid #fbbf24',
              pointerEvents: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="font-display" style={{ fontSize: '0.72rem', fontWeight: 700, color: '#fbbf24' }}>
                {activeMission.title}
              </span>
              {distToMission !== null && (
                <span style={{ fontSize: '0.65rem', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  <MapPin size={10} /> {distToMission}m
                </span>
              )}
            </div>
            <p style={{ fontSize: '0.7rem', color: '#cbd5e1', marginTop: 2, lineHeight: 1.3 }}>
              {activeMission.objective}
            </p>
          </button>
        )}
      </div>

      {/* Top Right: Quick Actions + Minimap */}
      <div
        style={{
          position: 'absolute',
          top: `calc(10px + var(--safe-top))`,
          right: `calc(12px + var(--safe-right))`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 8,
          pointerEvents: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="glass-pill" title={syncStatus} style={{ padding: '5px 8px', borderRadius: 99, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: syncStatus === 'offline' ? '#fbbf24' : '#34d399' }}>
            {syncStatus === 'offline' ? <WifiOff size={12} /> : <Cloud size={12} />}
            <span style={{ display: 'none' }}>{syncStatus}</span>
          </div>
          {mode === 'MULTIPLAYER' && (
            <>
              <button onClick={onOpenLobby} className="glass-pill" style={iconBtn} title="Multiplayer Room">
                <Users size={15} color="#c084fc" />
              </button>
              <button onClick={onOpenChat} className="glass-pill" style={iconBtn} title="Team Chat">
                <MessageSquare size={15} color="#38bdf8" />
              </button>
            </>
          )}
          <button onClick={onOpenInventory} className="glass-pill" style={iconBtn} title="Inventory">
            <Backpack size={15} color="#fbbf24" />
          </button>
          <button onClick={onToggleFullscreen} className="glass-pill" style={iconBtn} title="Fullscreen">
            {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </button>
          <button onClick={onOpenPause} className="glass-pill" style={iconBtn} title="Pause (Esc)">
            <Pause size={15} />
          </button>
        </div>

        <Minimap
          playerX={snap.x}
          playerZ={snap.z}
          playerRotY={snap.rotY}
          discovered={discovered}
          activeMission={activeMission}
          remotePlayers={remotePlayers}
          onOpenWorldMap={onOpenMap}
        />
      </div>

      {/* Nearby Interaction Prompt */}
      {snap.nearbyLabel && (
        <button
          onClick={onInteract}
          className="glass-panel"
          style={{
            position: 'absolute',
            bottom: 'calc(146px + var(--safe-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: 99,
            borderColor: '#fbbf24',
            color: '#fef08a',
            fontSize: '0.78rem',
            fontWeight: 600,
            pointerEvents: 'auto',
            whiteSpace: 'nowrap',
            animation: 'floatSlow 2s ease-in-out infinite',
          }}
        >
          {snap.nearbyLabel}
        </button>
      )}
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 99,
  display: 'grid',
  placeItems: 'center',
};
