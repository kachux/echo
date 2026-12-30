import { useRef, useState } from 'react';
import { ArrowUp, Zap, Wind, Hand, Flame, ChevronLeft, ChevronRight, Gauge, OctagonX, LogOut, Volume2 } from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import type { GameSettings } from '../types';

interface TouchControlsProps {
  settings: GameSettings;
  nearbyLabel?: string;
  inVehicle?: boolean;
  onJoystick: (x: number, y: number) => void;
  onDriveInput: (throttle: number, steer: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onJump: () => void;
  onSprint: (active: boolean) => void;
  onInteract: () => void;
  onFight: (kind: 'slap' | 'kick' | 'blaster') => void;
  onAbility: (kind: 'pulse' | 'dash' | 'aura' | 'sense') => void;
}

export function TouchControls({
  settings,
  nearbyLabel,
  inVehicle = false,
  onJoystick,
  onDriveInput,
  onCameraDrag,
  onJump,
  onInteract,
  onFight,
  onAbility,
}: TouchControlsProps) {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const camPointerId = useRef<number | null>(null);
  const lastCam = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  // Dedicated car steering/pedal state
  const throttleRef = useRef(0);
  const steerRef = useRef(0);
  const [activePedal, setActivePedal] = useState<'gas' | 'brake' | null>(null);
  const [activeSteer, setActiveSteer] = useState<'left' | 'right' | null>(null);

  const emitDrive = (th: number, st: number) => {
    throttleRef.current = th;
    steerRef.current = st;
    onDriveInput(th, st);
  };

  // Larger, ultra-clear crisp WHITE virtual joystick!
  const baseSize = Math.round(148 * settings.joystickSize);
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

  // --- DEDICATED CAR DRIVING CONTROLS (Left / Right + Accelerate / Brake / Exit) ---
  if (inVehicle) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 20, pointerEvents: 'none' }}>
        {/* Steering Buttons (Left side) */}
        <div
          style={{
            position: 'absolute',
            bottom: `calc(28px + var(--safe-bottom))`,
            [leftSide]: `calc(20px + var(--safe-${leftSide}))`,
            display: 'flex',
            gap: 14,
            pointerEvents: 'auto',
          }}
        >
          <button
            aria-label="Steer Left"
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setActiveSteer('left');
              emitDrive(throttleRef.current, -1);
            }}
            onPointerUp={() => {
              setActiveSteer(null);
              emitDrive(throttleRef.current, 0);
            }}
            onPointerCancel={() => {
              setActiveSteer(null);
              emitDrive(throttleRef.current, 0);
            }}
            style={steerBtnStyle(activeSteer === 'left')}
          >
            <ChevronLeft size={34} />
            <span style={labelStyle}>LEFT</span>
          </button>

          <button
            aria-label="Steer Right"
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setActiveSteer('right');
              emitDrive(throttleRef.current, 1);
            }}
            onPointerUp={() => {
              setActiveSteer(null);
              emitDrive(throttleRef.current, 0);
            }}
            onPointerCancel={() => {
              setActiveSteer(null);
              emitDrive(throttleRef.current, 0);
            }}
            style={steerBtnStyle(activeSteer === 'right')}
          >
            <ChevronRight size={34} />
            <span style={labelStyle}>RIGHT</span>
          </button>
        </div>

        {/* Pedals & Exit (Right side) */}
        <div
          style={{
            position: 'absolute',
            bottom: `calc(24px + var(--safe-bottom))`,
            [rightSide]: `calc(20px + var(--safe-${rightSide}))`,
            display: 'flex',
            alignItems: 'flex-end',
            gap: 12,
            pointerEvents: 'auto',
          }}
        >
          <button
            aria-label="Horn"
            onPointerDown={(e) => {
              e.stopPropagation();
              audioEngine.playHorn();
            }}
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              border: '1.5px solid #38bdf8',
              background: 'rgba(12, 20, 42, 0.78)',
              color: '#bae6fd',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backdropFilter: 'blur(8px)',
              touchAction: 'none',
            }}
          >
            <Volume2 size={17} />
            <span style={{ ...labelStyle, fontSize: '0.46rem' }}>HORN</span>
          </button>
          <button
            aria-label="Exit Car"
            onPointerDown={(e) => {
              e.stopPropagation();
              emitDrive(0, 0);
              setActivePedal(null);
              setActiveSteer(null);
              onInteract();
            }}
            style={{
              width: 54,
              height: 54,
              borderRadius: '50%',
              border: '1.5px solid #fbbf24',
              background: 'rgba(12, 20, 42, 0.78)',
              color: '#fef08a',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              backdropFilter: 'blur(8px)',
              touchAction: 'none',
            }}
          >
            <LogOut size={18} />
            <span style={labelStyle}>EXIT</span>
          </button>

          <button
            aria-label="Brake / Reverse"
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setActivePedal('brake');
              emitDrive(-1, steerRef.current);
            }}
            onPointerUp={() => {
              setActivePedal(null);
              emitDrive(0, steerRef.current);
            }}
            onPointerCancel={() => {
              setActivePedal(null);
              emitDrive(0, steerRef.current);
            }}
            style={pedalBtnStyle('#f87171', activePedal === 'brake', 84)}
          >
            <OctagonX size={24} />
            <span style={labelStyle}>BRAKE</span>
          </button>

          <button
            aria-label="Accelerate"
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setActivePedal('gas');
              emitDrive(1, steerRef.current);
            }}
            onPointerUp={() => {
              setActivePedal(null);
              emitDrive(0, steerRef.current);
            }}
            onPointerCancel={() => {
              setActivePedal(null);
              emitDrive(0, steerRef.current);
            }}
            style={pedalBtnStyle('#34d399', activePedal === 'gas', 108)}
          >
            <Gauge size={30} />
            <span style={{ ...labelStyle, fontSize: '0.68rem' }}>GAS</span>
          </button>
        </div>
      </div>
    );
  }

  // --- ON-FOOT CONTROLS ---
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 20, pointerEvents: 'none' }}>
      {/* Right-half camera look pad */}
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

      {/* BIG Crisp WHITE Virtual 360° Joystick */}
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
          bottom: `calc(22px + var(--safe-bottom))`,
          [leftSide]: `calc(20px + var(--safe-${leftSide}))`,
          width: baseSize,
          height: baseSize,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.08) 72%)',
          border: '2.5px solid rgba(255,255,255,0.78)',
          boxShadow: '0 0 28px rgba(255,255,255,0.24), inset 0 0 18px rgba(255,255,255,0.12)',
          backdropFilter: 'blur(8px)',
          display: 'grid',
          placeItems: 'center',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            width: Math.round(baseSize * 0.4),
            height: Math.round(baseSize * 0.4),
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 32%, #ffffff 0%, #f1f5f9 65%, #cbd5e1 100%)',
            boxShadow: '0 0 22px rgba(255,255,255,0.9), 0 4px 12px rgba(0,0,0,0.45)',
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
        <button onPointerDown={(e) => { e.stopPropagation(); onFight('slap'); }} title="Slap / Strike" style={actionBtnStyle(btnSize, '#f472b6')}>
          <Hand size={19} /><span style={labelStyle}>SLAP</span>
        </button>
        <button onPointerDown={(e) => { e.stopPropagation(); onFight('kick'); }} title="Roundhouse Kick" style={actionBtnStyle(btnSize, '#f59e0b')}>
          <Flame size={19} /><span style={labelStyle}>KICK</span>
        </button>
        <button
          onPointerDown={(e) => { e.stopPropagation(); onInteract(); }}
          title="Interact (E)"
          style={{ ...actionBtnStyle(btnSize, nearbyLabel ? '#fbbf24' : '#94a3b8'), animation: nearbyLabel ? 'pulseGlow 1.4s infinite' : undefined }}
        >
          <Hand size={20} /><span style={labelStyle}>USE</span>
        </button>
        <button onPointerDown={(e) => { e.stopPropagation(); onFight('blaster'); }} title="Energy Blaster" style={actionBtnStyle(btnSize, '#38bdf8')}>
          <Zap size={19} /><span style={labelStyle}>BLAST</span>
        </button>
        <button onPointerDown={(e) => { e.stopPropagation(); onAbility('dash'); }} title="Energy Dash (R)" style={actionBtnStyle(btnSize, '#818cf8')}>
          <Wind size={19} /><span style={labelStyle}>DASH</span>
        </button>
        <button
          onPointerDown={(e) => { e.stopPropagation(); onJump(); }}
          title="Jump (Space)"
          style={{ ...actionBtnStyle(primarySize, '#38bdf8'), background: 'radial-gradient(circle at 35% 30%, rgba(56,189,248,0.45), rgba(14,24,48,0.82))', marginTop: -6, marginLeft: -6 }}
        >
          <ArrowUp size={24} /><span style={labelStyle}>JUMP</span>
        </button>
      </div>
    </div>
  );
}

const steerBtnStyle = (active: boolean): React.CSSProperties => ({
  width: 74,
  height: 74,
  borderRadius: '20px',
  border: `2px solid ${active ? '#38bdf8' : 'rgba(125,211,252,0.45)'}`,
  background: active ? 'rgba(56,189,248,0.34)' : 'rgba(8,14,30,0.74)',
  backdropFilter: 'blur(10px)',
  color: '#f8fafc',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: active ? '0 0 24px rgba(56,189,248,0.55)' : '0 6px 18px rgba(0,0,0,0.45)',
  touchAction: 'none',
});

const pedalBtnStyle = (color: string, active: boolean, height: number): React.CSSProperties => ({
  width: 68,
  height,
  borderRadius: '18px',
  border: `2px solid ${color}`,
  background: active ? `${color}48` : 'rgba(8,14,30,0.76)',
  backdropFilter: 'blur(10px)',
  color: '#f8fafc',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 3,
  boxShadow: active ? `0 0 26px ${color}88` : '0 6px 18px rgba(0,0,0,0.45)',
  touchAction: 'none',
});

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
  fontSize: '0.56rem',
  fontWeight: 700,
  letterSpacing: '0.07em',
  opacity: 0.9,
};
