import { useState } from 'react';
import { X, ZoomIn, ZoomOut, Navigation, Lock, CheckCircle2, Star } from 'lucide-react';
import { WORLD_HALF_SIZE, WORLD_LOCATIONS } from '../data/worldData';
import type { GameMode, MissionDef, RemotePlayer } from '../types';

interface WorldMapModalProps {
  mode: GameMode;
  playerX: number;
  playerZ: number;
  discovered: string[];
  completedMissions: string[];
  missions: MissionDef[];
  activeMission: MissionDef | null;
  remotePlayers: RemotePlayer[];
  onSelectMission: (missionKey: string) => void;
  onFastTravel: (x: number, z: number, name: string) => void;
  onClose: () => void;
}

export function WorldMapModal({
  mode,
  playerX,
  playerZ,
  discovered,
  completedMissions,
  missions,
  activeMission,
  remotePlayers,
  onSelectMission,
  onFastTravel,
  onClose,
}: WorldMapModalProps) {
  const [zoom, setZoom] = useState(1);
  const [selectedLoc, setSelectedLoc] = useState(WORLD_LOCATIONS[0]);

  const mapSize = 560;
  const toSvg = (x: number, z: number) => ({
    sx: ((x + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * mapSize,
    sy: ((z + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * mapSize,
  });

  const isLocked = (loc: (typeof WORLD_LOCATIONS)[number]) =>
    mode === 'STORY' && loc.lockedUntilMission && !completedMissions.includes(loc.lockedUntilMission);

  const playerPt = toSvg(playerX, playerZ);
  const modeMissions = missions.filter((m) => m.mode === mode);
  // In Story Mode, show ONE active mission at a time!
  const visibleMapMissions =
    mode === 'STORY'
      ? (activeMission ? [activeMission] : [])
      : modeMissions.filter((m) => !completedMissions.includes(m.key));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 940 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 className="font-display" style={{ fontSize: '1.05rem', letterSpacing: '0.16em', color: '#38bdf8' }}>
              MAP
            </h2>
            <span className="glass-pill" style={{ padding: '3px 9px', borderRadius: 99, fontSize: '0.68rem', color: '#fbbf24' }}>
              {mode === 'STORY' ? (activeMission ? '1 ACTIVE' : 'DONE') : `${visibleMapMissions.length} MISSIONS`}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn-secondary" style={{ padding: 7 }} onClick={() => setZoom((z) => Math.min(2, z + 0.25))}><ZoomIn size={15} /></button>
            <button className="btn-secondary" style={{ padding: 7 }} onClick={() => setZoom((z) => Math.max(0.85, z - 0.25))}><ZoomOut size={15} /></button>
            <button className="btn-secondary" style={{ padding: 7 }} onClick={onClose}><X size={15} /></button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', flex: 1, overflow: 'hidden' }}>
          {/* Interactive Map with Wide Highways & Clickable Missions */}
          <div style={{ background: 'radial-gradient(circle, #0e2147 0%, #040916 100%)', overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 10, minHeight: 310 }}>
            <svg width={mapSize * zoom} height={mapSize * zoom} viewBox={`0 0 ${mapSize} ${mapSize}`} style={{ maxWidth: '100%', height: 'auto', borderRadius: 14, border: '1px solid rgba(56,189,248,0.28)' }}>
              <rect width={mapSize} height={mapSize} fill="#071124" />
              <path d="M0,0 L560,0 L560,150 Q410,120 280,136 T0,124 Z" fill="#17243b" />
              <path d="M0,220 Q150,200 280,222 T560,210" stroke="#0ea5e9" strokeWidth={28} fill="none" opacity={0.44} />
              <ellipse cx={toSvg(68, -74).sx} cy={toSvg(68, -74).sy} rx={46} ry={34} fill="#0ea5e9" opacity={0.5} />
              <ellipse cx={toSvg(-110, -82).sx} cy={toSvg(-110, -82).sy} rx={76} ry={62} fill="#10b981" opacity={0.24} />

              {/* Wide Grand Highways */}
              <line x1={toSvg(0, -150).sx} y1={toSvg(0, -150).sy} x2={toSvg(0, 146).sx} y2={toSvg(0, 146).sy} stroke="#334155" strokeWidth={11} />
              <line x1={toSvg(0, -150).sx} y1={toSvg(0, -150).sy} x2={toSvg(0, 146).sx} y2={toSvg(0, 146).sy} stroke="#fbbf24" strokeWidth={1.2} strokeDasharray="6 6" />
              <line x1={toSvg(-140, 24).sx} y1={toSvg(-140, 24).sy} x2={toSvg(140, 24).sx} y2={toSvg(140, 24).sy} stroke="#334155" strokeWidth={11} />
              <line x1={toSvg(-140, 24).sx} y1={toSvg(-140, 24).sy} x2={toSvg(140, 24).sx} y2={toSvg(140, 24).sy} stroke="#fbbf24" strokeWidth={1.2} strokeDasharray="6 6" />

              {/* Location Pins */}
              {WORLD_LOCATIONS.map((loc) => {
                const pt = toSvg(loc.x, loc.z);
                const locked = isLocked(loc);
                const disc = discovered.includes(loc.key);
                const isSel = selectedLoc.key === loc.key;
                return (
                  <g key={loc.key} style={{ cursor: 'pointer' }} onClick={() => setSelectedLoc(loc)}>
                    {isSel && <circle cx={pt.sx} cy={pt.sy} r={14} fill="none" stroke="#38bdf8" strokeWidth={2} />}
                    <circle cx={pt.sx} cy={pt.sy} r={6.5} fill={locked ? '#334155' : loc.color} stroke="#040712" strokeWidth={2} />
                    <text x={pt.sx} y={pt.sy - 10} textAnchor="middle" fill={disc ? '#e2e8f0' : '#94a3b8'} fontSize="10" fontWeight={600}>
                      {locked ? `🔒 ${loc.name}` : loc.name}
                    </text>
                  </g>
                );
              })}

              {/* Prominent Clickable MISSION Stars on the Map (ONE active at a time in Story Mode!) */}
              {visibleMapMissions.map((m, idx) => {
                  const pt = toSvg(m.targetX, m.targetZ);
                  const active = activeMission?.key === m.key;
                  return (
                    <g
                      key={m.key}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        onSelectMission(m.key);
                        onFastTravel(m.targetX, m.targetZ, m.title);
                        onClose();
                      }}
                    >
                      <circle cx={pt.sx} cy={pt.sy} r={active ? 18 : 13} fill={active ? 'rgba(251,191,36,0.28)' : 'rgba(251,191,36,0.16)'} stroke="#fbbf24" strokeWidth={active ? 2.5 : 1.5} />
                      <text x={pt.sx} y={pt.sy + 4} textAnchor="middle" fill="#fef08a" fontSize="10" fontWeight={800}>
                        ★{mode === 'STORY' ? '' : idx + 1}
                      </text>
                    </g>
                  );
                })}

              {/* Friends */}
              {remotePlayers.map((rp) => {
                const pt = toSvg(rp.x, rp.z);
                return (
                  <g key={rp.userId}>
                    <circle cx={pt.sx} cy={pt.sy} r={7.5} fill="#a855f7" stroke="#f8fafc" strokeWidth={2} />
                    <text x={pt.sx} y={pt.sy + 18} textAnchor="middle" fill="#e9d5ff" fontSize="10" fontWeight={700}>{rp.displayName}</text>
                  </g>
                );
              })}

              {/* Player Arrow */}
              <circle cx={playerPt.sx} cy={playerPt.sy} r={11} fill="rgba(56,189,248,0.28)" />
              <circle cx={playerPt.sx} cy={playerPt.sy} r={5.5} fill="#38bdf8" stroke="#f8fafc" strokeWidth={2} />
            </svg>
          </div>

          {/* Minimal Fast-Travel + Missions Sidebar */}
          <div className="modal-scroll" style={{ borderLeft: '1px solid var(--border-subtle)', maxHeight: 470, display: 'grid', gap: 10, alignContent: 'start' }}>
            <div style={{ padding: 11, borderRadius: 12, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <div className="font-display" style={{ fontSize: '0.9rem', fontWeight: 700, color: selectedLoc.color }}>{selectedLoc.name}</div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{selectedLoc.description}</div>
              </div>
              <button
                className="btn-primary"
                disabled={Boolean(isLocked(selectedLoc))}
                style={{ padding: '7px 12px', fontSize: '0.72rem', flexShrink: 0 }}
                onClick={() => { onFastTravel(selectedLoc.x, selectedLoc.z, selectedLoc.name); onClose(); }}
              >
                {isLocked(selectedLoc) ? <Lock size={13} /> : <><Navigation size={13} /> Go</>}
              </button>
            </div>

            <div className="font-display" style={{ fontSize: '0.74rem', letterSpacing: '0.14em', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Star size={13} fill="#fbbf24" /> MISSIONS
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {(mode === 'STORY'
                ? modeMissions.filter((m) => completedMissions.includes(m.key) || activeMission?.key === m.key)
                : modeMissions
              ).map((m, i) => {
                const done = completedMissions.includes(m.key);
                const active = activeMission?.key === m.key;
                return (
                  <button
                    key={m.key}
                    onClick={() => { if (!done) onSelectMission(m.key); onClose(); }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 11px',
                      borderRadius: 10,
                      background: active ? 'rgba(251,191,36,0.14)' : 'rgba(15,23,42,0.65)',
                      border: active ? '1px solid #fbbf24' : '1px solid var(--border-subtle)',
                      opacity: done ? 0.55 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: done ? '#34d399' : '#f8fafc' }}>
                      {done ? <CheckCircle2 size={12} style={{ display: 'inline', marginRight: 5 }} /> : <span style={{ color: '#fbbf24', marginRight: 5 }}>★{i + 1}</span>}
                      {m.title}
                    </span>
                    <span style={{ fontSize: '0.66rem', color: '#94a3b8' }}>{m.locationName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
