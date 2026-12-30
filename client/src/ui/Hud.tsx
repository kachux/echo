import { Pause, Maximize, Minimize, Backpack, MessageSquare, Users, Cloud, CloudRain, WifiOff, MapPin, Hammer, Briefcase, ShieldAlert, Car, Sun, Moon, Home, Camera } from 'lucide-react';
import { Minimap } from './Minimap';
import type { DamagePopup, GameMode, MissionDef, PlayerSnapshot, RemotePlayer } from '../types';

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
  money: number;
  damagePopups: DamagePopup[];
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenChat: () => void;
  onOpenLobby: () => void;
  onOpenPause: () => void;
  onOpenJobs: () => void;
  onToggleBuild: () => void;
  onRideCar: () => void;
  onGoHome: () => void;
  onCycleWeather: () => void;
  onCycleCamera: () => void;
  onSkipTime: () => void;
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
  money,
  damagePopups,
  onOpenMap,
  onOpenInventory,
  onOpenChat,
  onOpenLobby,
  onOpenPause,
  onOpenJobs,
  onToggleBuild,
  onRideCar,
  onGoHome,
  onCycleWeather,
  onCycleCamera,
  onSkipTime,
  onToggleFullscreen,
  onInteract,
}: HudProps) {
  const modeColor = mode === 'STORY' ? '#38bdf8' : mode === 'MULTIPLAYER' ? '#a855f7' : '#34d399';
  const distToMission = activeMission
    ? Math.round(Math.hypot(snap.x - activeMission.targetX, snap.z - activeMission.targetZ))
    : null;
  const hpColor = snap.health < 35 ? '#f87171' : snap.health < 65 ? '#fbbf24' : '#34d399';
  const wanted = snap.wantedLevel ?? 0;
  const hh = Math.floor(snap.timeOfDay) % 24;
  const mm = Math.floor((snap.timeOfDay % 1) * 60);
  const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const isNight = hh < 6 || hh >= 19;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 25, pointerEvents: 'none' }}>
      {/* Red edge damage flash overlay */}
      {(snap.damageFlash ?? 0) > 0.02 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: `inset 0 0 90px rgba(248,113,113,${(snap.damageFlash ?? 0) * 0.72})`,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Floating damage / healing popups */}
      {damagePopups.length > 0 && (
        <div style={{ position: 'absolute', top: '26%', left: '50%', transform: 'translateX(-50%)', display: 'grid', gap: 4, textAlign: 'center' }}>
          {damagePopups.slice(-3).map((d) => (
            <div key={d.id} className="font-display" style={{ fontSize: '1.05rem', fontWeight: 800, color: d.color, textShadow: '0 2px 10px #000', animation: 'slideUp 0.25s ease' }}>
              {d.text}
            </div>
          ))}
        </div>
      )}

      {/* Top Left: Vitals + Money + Wanted + Mode + Active Mission */}
      <div
        style={{
          position: 'absolute',
          top: `calc(10px + var(--safe-top))`,
          left: `calc(12px + var(--safe-left))`,
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
          maxWidth: 'min(295px, 60vw)',
        }}
      >
        <div className="glass-panel" style={{ padding: '8px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="font-display" style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', color: modeColor }}>
              {mode}{roomCode ? ` • ${roomCode}` : ''}
            </span>
            <span style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: 700 }}>
              <span style={{ color: '#34d399' }}>${money}</span> • LV.{level} • <span style={{ color: '#fbbf24' }}>{shards}◆</span>
            </span>
          </div>

          {/* Health % + Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 5, maxWidth: 'min(480px, 56vw)' }}>
            <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(15,23,42,0.85)', overflow: 'hidden' }}>
              <div style={{ width: `${snap.health}%`, height: '100%', background: hpColor, transition: 'width 0.15s linear' }} />
            </div>
            <span style={{ fontSize: '0.62rem', fontWeight: 700, color: hpColor, minWidth: 32, textAlign: 'right' }}>
              {snap.health}%
            </span>
          </div>
          {snap.isRecovering && (
            <div style={{ fontSize: '0.58rem', color: '#6ee7b7', letterSpacing: '0.08em' }}>RECOVERING...</div>
          )}

          {/* Energy */}
          <div style={{ height: 4, borderRadius: 99, background: 'rgba(15,23,42,0.8)', overflow: 'hidden' }}>
            <div style={{ width: `${snap.energy}%`, height: '100%', background: 'linear-gradient(90deg,#0ea5e9,#818cf8)' }} />
          </div>

          {/* Water Oxygen Bar (visible when swimming / sinking in Echo River!) */}
          {snap.inWater && (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 5, maxWidth: 'min(480px, 56vw)' }}>
              <div style={{ flex: 1, height: 5, borderRadius: 99, background: 'rgba(15,23,42,0.85)', overflow: 'hidden' }}>
                <div style={{ width: `${snap.oxygen ?? 100}%`, height: '100%', background: 'linear-gradient(90deg,#38bdf8,#e0f2fe)' }} />
              </div>
              <span style={{ fontSize: '0.6rem', fontWeight: 700, color: '#7dd3fc' }}>O₂ {snap.oxygen ?? 100}%</span>
            </div>
          )}

          {/* 5-Star Crime / Wanted Level Indicator */}
          {wanted > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <ShieldAlert size={13} color="#ef4444" />
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} style={{ fontSize: '0.86rem', color: n <= wanted ? '#ef4444' : 'rgba(148,163,184,0.22)', textShadow: n <= wanted ? '0 0 10px #ef4444' : undefined }}>★</span>
              ))}
            </div>
          )}
        </div>

        {/* Active Vehicle Condition Card */}
        {snap.inVehicle && (
          <div className="glass-panel" style={{ padding: '7px 11px', borderRadius: 12, borderLeft: snap.vehicleDisabled ? '3px solid #ef4444' : '3px solid #38bdf8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', fontWeight: 700 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#e2e8f0' }}><Car size={13} /> {snap.vehicleName}</span>
              <span style={{ color: '#38bdf8' }}>{snap.vehicleSpeed ?? 0} km/h</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(15,23,42,0.85)', overflow: 'hidden' }}>
                <div style={{ width: `${((snap.vehicleHealth ?? 0) / (snap.vehicleMaxHealth || 100)) * 100}%`, height: '100%', background: snap.vehicleDisabled ? '#ef4444' : '#34d399' }} />
              </div>
              <span style={{ fontSize: '0.6rem', color: snap.vehicleDisabled ? '#f87171' : '#cbd5e1', fontWeight: 700 }}>
                {snap.vehicleDisabled ? 'DISABLED' : `${snap.vehicleHealth} HP`}
              </span>
            </div>
          </div>
        )}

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
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 5, maxWidth: 'min(480px, 56vw)' }}>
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
          <button onClick={onSkipTime} className="glass-pill" style={{ padding: '5px 9px', borderRadius: 99, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', fontWeight: 700, color: isNight ? '#bae6fd' : '#fde68a' }} title="Skip Time">
            {isNight ? <Moon size={12} /> : <Sun size={12} />} {timeStr}
          </button>
          <button onClick={onCycleCamera} className="glass-pill" style={iconBtn} title="Camera Angle">
            <Camera size={15} color="#cbd5e1" />
          </button>
          <button onClick={onCycleWeather} className="glass-pill" style={iconBtn} title={`Weather: ${snap.weather}`}>
            {snap.weather === 'rain' ? <CloudRain size={15} color="#7dd3fc" /> : <Cloud size={15} color={snap.weather === 'mist' ? '#cbd5e1' : '#fde68a'} />}
          </button>
          <button onClick={onGoHome} className="glass-pill" style={iconBtn} title="Go to Kael's Villa">
            <Home size={15} color="#38bdf8" />
          </button>
          <button onClick={onRideCar} className="glass-pill" style={iconBtn} title="Ride / Exit Car">
            <Car size={15} color={snap.inVehicle ? '#38bdf8' : '#f472b6'} />
          </button>
          <button onClick={onOpenJobs} className="glass-pill" style={iconBtn} title="Jobs & Shop">
            <Briefcase size={15} color="#34d399" />
          </button>
          <button onClick={onToggleBuild} className="glass-pill" style={iconBtn} title="Build Mode">
            <Hammer size={15} color={snap.buildMode ? '#fbbf24' : '#7dd3fc'} />
          </button>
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

        <div className="hud-minimap">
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
