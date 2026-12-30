import { useState } from 'react';
import { X, ZoomIn, ZoomOut, Navigation, Lock, CheckCircle2 } from 'lucide-react';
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

  const mapSize = 540;
  const toSvg = (x: number, z: number) => ({
    sx: ((x + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * mapSize,
    sy: ((z + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * mapSize,
  });

  const isLocked = (loc: (typeof WORLD_LOCATIONS)[number]) =>
    mode === 'STORY' && loc.lockedUntilMission && !completedMissions.includes(loc.lockedUntilMission);

  const playerPt = toSvg(playerX, playerZ);
  const modeLabel = mode === 'STORY' ? 'STORY WORLD MAP' : mode === 'MULTIPLAYER' ? 'MULTIPLAYER PARTY MAP' : 'OFFLINE WORLD MAP';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 900 }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <h2 className="font-display" style={{ fontSize: '1.1rem', letterSpacing: '0.12em', color: '#38bdf8' }}>
              {modeLabel}
            </h2>
            <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              {discovered.length}/{WORLD_LOCATIONS.length} locations discovered • Tap a pin to inspect or travel
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn-secondary" style={{ padding: 8 }} onClick={() => setZoom((z) => Math.min(2, z + 0.25))}>
              <ZoomIn size={16} />
            </button>
            <button className="btn-secondary" style={{ padding: 8 }} onClick={() => setZoom((z) => Math.max(0.8, z - 0.25))}>
              <ZoomOut size={16} />
            </button>
            <button className="btn-secondary" style={{ padding: 8 }} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Map Body */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 0,
            overflow: 'hidden',
            flex: 1,
          }}
        >
          {/* Interactive SVG Map */}
          <div
            style={{
              background: 'radial-gradient(circle at 50% 45%, #0e1e40 0%, #050a18 100%)',
              overflow: 'auto',
              touchAction: 'pan-x pan-y',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 300,
              padding: 12,
            }}
          >
            <svg
              width={mapSize * zoom}
              height={mapSize * zoom}
              viewBox={`0 0 ${mapSize} ${mapSize}`}
              style={{ maxWidth: '100%', height: 'auto', borderRadius: 14, border: '1px solid rgba(56,189,248,0.22)' }}
            >
              {/* Subtle terrain regions */}
              <rect width={mapSize} height={mapSize} fill="#081226" />
              {/* Northern Mountains */}
              <path d="M0,0 L540,0 L540,145 Q400,115 270,130 T0,120 Z" fill="#182235" />
              {/* Echo River & Mirror Lake */}
              <path
                d="M0,210 Q140,195 270,212 T540,200"
                stroke="#0ea5e9"
                strokeWidth={22}
                fill="none"
                opacity={0.42}
              />
              <ellipse cx={toSvg(32, -38).sx} cy={toSvg(32, -38).sy} rx={42} ry={30} fill="#0ea5e9" opacity={0.48} />
              {/* Whisper Forest */}
              <ellipse cx={toSvg(-56, -40).sx} cy={toSvg(-56, -40).sy} rx={72} ry={58} fill="#10b981" opacity={0.22} />
              {/* Main Roads */}
              <line x1={toSvg(0, -78).sx} y1={toSvg(0, -78).sy} x2={toSvg(0, 74).sx} y2={toSvg(0, 74).sy} stroke="#475569" strokeWidth={5} />
              <line x1={toSvg(-60, 16).sx} y1={toSvg(-60, 16).sy} x2={toSvg(62, 16).sx} y2={toSvg(62, 16).sy} stroke="#475569" strokeWidth={5} />

              {/* World Location Pins */}
              {WORLD_LOCATIONS.map((loc) => {
                const pt = toSvg(loc.x, loc.z);
                const locked = isLocked(loc);
                const disc = discovered.includes(loc.key);
                const isSel = selectedLoc.key === loc.key;
                return (
                  <g
                    key={loc.key}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedLoc(loc)}
                  >
                    {isSel && <circle cx={pt.sx} cy={pt.sy} r={14} fill="none" stroke="#38bdf8" strokeWidth={2} />}
                    <circle cx={pt.sx} cy={pt.sy} r={7.5} fill={locked ? '#334155' : loc.color} stroke="#040712" strokeWidth={2} />
                    <text
                      x={pt.sx}
                      y={pt.sy - 11}
                      textAnchor="middle"
                      fill={disc ? '#e2e8f0' : '#94a3b8'}
                      fontSize="11"
                      fontWeight={isSel ? 700 : 500}
                    >
                      {locked ? `🔒 ${loc.name}` : loc.name}
                    </text>
                  </g>
                );
              })}

              {/* Mission Targets */}
              {missions
                .filter((m) => m.mode === mode && !completedMissions.includes(m.key))
                .map((m) => {
                  const pt = toSvg(m.targetX, m.targetZ);
                  const active = activeMission?.key === m.key;
                  return (
                    <g key={m.key}>
                      <circle cx={pt.sx} cy={pt.sy} r={active ? 16 : 11} fill="none" stroke="#fbbf24" strokeWidth={active ? 3 : 1.5} strokeDasharray={active ? undefined : '4 3'} />
                    </g>
                  );
                })}

              {/* Multiplayer Friends */}
              {remotePlayers.map((rp) => {
                const pt = toSvg(rp.x, rp.z);
                return (
                  <g key={rp.userId}>
                    <circle cx={pt.sx} cy={pt.sy} r={8} fill="#a855f7" stroke="#f8fafc" strokeWidth={2} />
                    <text x={pt.sx} y={pt.sy + 18} textAnchor="middle" fill="#e9d5ff" fontSize="11" fontWeight={700}>
                      {rp.displayName}
                    </text>
                  </g>
                );
              })}

              {/* Player Marker */}
              <g>
                <circle cx={playerPt.sx} cy={playerPt.sy} r={12} fill="rgba(56,189,248,0.28)" />
                <circle cx={playerPt.sx} cy={playerPt.sy} r={6} fill="#38bdf8" stroke="#f8fafc" strokeWidth={2} />
              </g>
            </svg>
          </div>

          {/* Side Details & Mission List */}
          <div className="modal-scroll" style={{ borderLeft: '1px solid var(--border-subtle)', maxHeight: 460 }}>
            {/* Selected Location Card */}
            <div style={{ padding: 12, borderRadius: 14, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="font-display" style={{ fontSize: '0.95rem', fontWeight: 700, color: selectedLoc.color }}>
                  {selectedLoc.name}
                </span>
                <span style={{ fontSize: '0.68rem', color: '#94a3b8', textTransform: 'uppercase' }}>{selectedLoc.category}</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: 6, lineHeight: 1.45 }}>{selectedLoc.description}</p>
              <button
                className="btn-primary"
                disabled={Boolean(isLocked(selectedLoc))}
                style={{ width: '100%', marginTop: 10, padding: '9px 12px', fontSize: '0.78rem' }}
                onClick={() => {
                  onFastTravel(selectedLoc.x, selectedLoc.z, selectedLoc.name);
                  onClose();
                }}
              >
                {isLocked(selectedLoc) ? <><Lock size={14} /> Locked by Story</> : <><Navigation size={14} /> Travel Here</>}
              </button>
            </div>

            {/* Mode Missions */}
            <h3 className="font-display" style={{ fontSize: '0.8rem', letterSpacing: '0.12em', color: '#94a3b8', marginBottom: 8 }}>
              {mode} MISSIONS
            </h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {missions
                .filter((m) => m.mode === mode)
                .map((m) => {
                  const done = completedMissions.includes(m.key);
                  const active = activeMission?.key === m.key;
                  return (
                    <button
                      key={m.key}
                      onClick={() => {
                        if (!done) onSelectMission(m.key);
                        onClose();
                      }}
                      style={{
                        textAlign: 'left',
                        padding: 10,
                        borderRadius: 12,
                        background: active ? 'rgba(56,189,248,0.14)' : 'rgba(15,23,42,0.65)',
                        border: active ? '1px solid #38bdf8' : '1px solid var(--border-subtle)',
                        opacity: done ? 0.65 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontSize: '0.83rem', fontWeight: 600, color: done ? '#34d399' : '#f1f5f9' }}>
                          {done && <CheckCircle2 size={13} style={{ display: 'inline', marginRight: 5 }} />}
                          {m.title}
                        </span>
                        <span style={{ fontSize: '0.64rem', color: '#fbbf24' }}>+{m.rewardXp} XP</span>
                      </div>
                      <p style={{ fontSize: '0.73rem', color: '#94a3b8', marginTop: 3 }}>{m.locationName}</p>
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
