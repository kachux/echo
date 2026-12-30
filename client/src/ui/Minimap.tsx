import { WORLD_HALF_SIZE, WORLD_LOCATIONS } from '../data/worldData';
import type { MissionDef, RemotePlayer } from '../types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  discovered: string[];
  activeMission: MissionDef | null;
  remotePlayers: RemotePlayer[];
  onOpenWorldMap: () => void;
}

export function Minimap({
  playerX,
  playerZ,
  playerRotY,
  discovered,
  activeMission,
  remotePlayers,
  onOpenWorldMap,
}: MinimapProps) {
  const size = 104;
  const half = size / 2;
  const scale = size / (WORLD_HALF_SIZE * 1.4);

  const toMap = (x: number, z: number) => ({
    mx: half + (x - playerX) * scale,
    mz: half + (z - playerZ) * scale,
  });

  return (
    <button
      onClick={onOpenWorldMap}
      title="Open World Map (M)"
      className="glass-panel"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        position: 'relative',
        overflow: 'hidden',
        padding: 0,
        border: '1.5px solid rgba(56,189,248,0.48)',
        background: 'radial-gradient(circle, rgba(14,28,58,0.88) 0%, rgba(4,9,22,0.92) 100%)',
        flexShrink: 0,
      }}
    >
      {/* River & grid rings */}
      <svg width={size} height={size} style={{ position: 'absolute', inset: 0 }}>
        <circle cx={half} cy={half} r={size * 0.28} stroke="rgba(148,163,184,0.16)" fill="none" strokeDasharray="3 3" />
        <line x1={0} y1={half} x2={size} y2={half} stroke="rgba(148,163,184,0.12)" />
        <line x1={half} y1={0} x2={half} y2={size} stroke="rgba(148,163,184,0.12)" />
        {/* Locations */}
        {WORLD_LOCATIONS.map((loc) => {
          const { mx, mz } = toMap(loc.x, loc.z);
          if (mx < 4 || mx > size - 4 || mz < 4 || mz > size - 4) return null;
          const isDisc = discovered.includes(loc.key);
          return <circle key={loc.key} cx={mx} cy={mz} r={isDisc ? 2.6 : 1.8} fill={isDisc ? loc.color : '#64748b'} />;
        })}
        {/* Remote multiplayer friends */}
        {remotePlayers.map((rp) => {
          const { mx, mz } = toMap(rp.x, rp.z);
          if (mx < 4 || mx > size - 4 || mz < 4 || mz > size - 4) return null;
          return <circle key={rp.userId} cx={mx} cy={mz} r={3.6} fill="#a855f7" stroke="#f8fafc" strokeWidth={1} />;
        })}
        {/* Active Mission Target */}
        {activeMission && (() => {
          const { mx, mz } = toMap(activeMission.targetX, activeMission.targetZ);
          const angle = Math.atan2(mz - half, mx - half);
          const dist = Math.hypot(mx - half, mz - half);
          const clampedDist = Math.min(dist, half - 8);
          const cx = half + Math.cos(angle) * clampedDist;
          const cy = half + Math.sin(angle) * clampedDist;
          return (
            <g>
              <circle cx={cx} cy={cy} r={4.5} fill="#fbbf24" opacity={0.35} />
              <circle cx={cx} cy={cy} r={2.8} fill="#fbbf24" />
            </g>
          );
        })()}
        {/* Player Arrow */}
        <g transform={`translate(${half}, ${half}) rotate(${(-playerRotY * 180) / Math.PI + 180})`}>
          <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#38bdf8" stroke="#f8fafc" strokeWidth={1} />
        </g>
      </svg>
      <span
        className="font-display"
        style={{
          position: 'absolute',
          bottom: 4,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '0.5rem',
          fontWeight: 700,
          letterSpacing: '0.12em',
          color: '#7dd3fc',
        }}
      >
        MAP
      </span>
    </button>
  );
}
