import { useRef, useState } from 'react';
import { ArrowUp, Zap, Wind, Hand, Flame } from 'lucide-react';
import type { GameSettings } from '../types';

interface TouchControlsProps {
  settings: GameSettings;
  nearbyLabel?: string;
  onJoystick: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onJump: () => void;
  onSprint: (active: boolean) => void;
  onInteract: () => void;
  onAbility: (kind: 'pulse' | 'dash' | 'aura' | 'sense') => void;
}

export function TouchControls({
  settings,
  nearbyLabel,
  onJoystick,
  onCameraDrag,
  onJump,
  onSprint,
  onInteract,
  onAbility,
}: TouchControlsProps) {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const camPointerId = useRef<number | null>(null);
  const lastCam = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const baseSize = Math.round(118 * settings.joystickSize);
  const maxOffset = baseSize * 0.36;
  const btnSize = Math.round(52 * settings.buttonScale);
  const primarySize = Math.round(62 * settings.buttonScale);

  const updateJoy = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxOffset) {
      dx = (dx / dist) * maxOffset;
      dy = (dy / dist) * maxOffset;
    }
    setKnob({ x: dx, y: dy });
    const sens = settings.joystickSensitivity;
    onJoystick(Math.max(-1, Math.min(1, (dx / maxOffset) * sens)), Math.max(-1, Math.min(1, (dy / maxOffset) * sens)));
  };

  const resetJoy = () => {
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  const leftSide = settings.leftHanded ? 'right' : 'left';
  const rightSide = settings.leftHanded ? 'left' : 'right';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 20, pointerEvents: 'none' }}>
      {/* Right-half invisible camera touch look pad */}
      <div
        onPointerDown={(e) => {
          if (camPointerId.current !== null) return;
          camPointerId.current = e.pointerId;
          lastCam.current = { x: e.clientX, y: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (camPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastCam.current.x;
          const dy = e.clientY - lastCam.current.y;
          lastCam.current = { x: e.clientX, y: e.clientY };
          onCameraDrag(dx * 1.4, dy * 1.15);
        }}
        onPointerUp={(e) => {
          if (camPointerId.current === e.pointerId) camPointerId.current = null;
        }}
        onPointerCancel={(e) => {
          if (camPointerId.current === e.pointerId) camPointerId.current = null;
        }}
        style={{
          position: 'absolute',
          top: '18%',
          bottom: 0,
          [rightSide]: 0,
          width: '50%',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      />

      {/* Virtual 360° Joystick */}
      <div
        ref={joyBaseRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          joyPointerId.current = e.pointerId;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          updateJoy(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoy(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoy();
        }}
        onPointerCancel={resetJoy}
        style={{
          position: 'absolute',
          bottom: `calc(24px + var(--safe-bottom))`,
          [leftSide]: `calc(22px + var(--safe-${leftSide}))`,
          width: baseSize,
          height: baseSize,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(56,189,248,0.1) 0%, rgba(8,14,30,0.48) 70%)',
          border: '1.5px solid rgba(125,211,252,0.34)',
          backdropFilter: 'blur(6px)',
          display: 'grid',
          placeItems: 'center',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            width: Math.round(baseSize * 0.42),
            height: Math.round(baseSize * 0.42),
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 35%, #bae6fd 0%, #38bdf8 55%, #0284c7 100%)',
            boxShadow: '0 0 18px rgba(56,189,248,0.65)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            transition: knob.x === 0 && knob.y === 0 ? 'transform 0.14s ease-out' : 'none',
          }}
        />
      </div>

      {/* Action Buttons Cluster */}
      <div
        style={{
          position: 'absolute',
          bottom: `calc(22px + var(--safe-bottom))`,
          [rightSide]: `calc(20px + var(--safe-${rightSide}))`,
          display: 'grid',
          gridTemplateColumns: `repeat(3, ${btnSize}px)`,
          gridTemplateRows: `repeat(2, ${btnSize}px)`,
          gap: 10,
          alignItems: 'center',
          justifyItems: 'center',
          pointerEvents: 'none',
        }}
      >
        {/* Row 1 */}
        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onAbility('dash');
          }}
          title="Energy Dash (R)"
          style={actionBtnStyle(btnSize, '#818cf8')}
        >
          <Wind size={20} />
          <span style={labelStyle}>DASH</span>
        </button>

        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onAbility('pulse');
          }}
          title="Aether Pulse (Q)"
          style={actionBtnStyle(btnSize, '#38bdf8')}
        >
          <Zap size={20} />
          <span style={labelStyle}>PULSE</span>
        </button>

        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onInteract();
          }}
          title="Interact (E)"
          style={{
            ...actionBtnStyle(btnSize, nearbyLabel ? '#fbbf24' : '#94a3b8'),
            animation: nearbyLabel ? 'pulseGlow 1.4s infinite' : undefined,
          }}
        >
          <Hand size={20} />
          <span style={labelStyle}>USE</span>
        </button>

        {/* Row 2 */}
        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            setSprinting(true);
            onSprint(true);
          }}
          onPointerUp={() => {
            setSprinting(false);
            onSprint(false);
          }}
          onPointerLeave={() => {
            setSprinting(false);
            onSprint(false);
          }}
          title="Sprint (Shift)"
          style={actionBtnStyle(btnSize, sprinting ? '#34d399' : '#64748b')}
        >
          <Flame size={20} />
          <span style={labelStyle}>RUN</span>
        </button>

        <div />

        <button
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          title="Jump (Space)"
          style={{
            ...actionBtnStyle(primarySize, '#38bdf8'),
            background: 'radial-gradient(circle at 35% 30%, rgba(56,189,248,0.45), rgba(14,24,48,0.8))',
            marginTop: -6,
            marginLeft: -6,
          }}
        >
          <ArrowUp size={24} />
          <span style={labelStyle}>JUMP</span>
        </button>
      </div>
    </div>
  );
}

const actionBtnStyle = (size: number, color: string): React.CSSProperties => ({
  width: size,
  height: size,
  borderRadius: '50%',
  border: `1.5px solid ${color}`,
  background: 'rgba(8, 14, 30, 0.7)',
  backdropFilter: 'blur(8px)',
  color: '#f8fafc',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1,
  boxShadow: `0 4px 16px rgba(0,0,0,0.4), inset 0 0 12px ${color}33`,
  pointerEvents: 'auto',
  touchAction: 'none',
});

const labelStyle: React.CSSProperties = {
  fontSize: '0.52rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  opacity: 0.85,
};
