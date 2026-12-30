import { X, Maximize, Minimize, RotateCcw, Film } from 'lucide-react';
import type { GameSettings } from '../types';

interface SettingsModalProps {
  settings: GameSettings;
  isFullscreen: boolean;
  onChange: (next: GameSettings) => void;
  onToggleFullscreen: () => void;
  onReplayIntro: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  isFullscreen,
  onChange,
  onToggleFullscreen,
  onReplayIntro,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const patch = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
          <h2 className="font-display" style={{ fontSize: '1.05rem', letterSpacing: '0.12em', color: '#38bdf8' }}>
            SETTINGS
          </h2>
          <button className="btn-secondary" style={{ padding: 7 }} onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-scroll" style={{ display: 'grid', gap: 14 }}>
          {/* Graphics */}
          <Section title="Graphics">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {(['low', 'medium', 'high', 'ultra'] as const).map((q) => (
                <button key={q} onClick={() => patch('graphicsQuality', q)} className={settings.graphicsQuality === q ? 'btn-primary' : 'btn-secondary'} style={{ padding: '7px 4px', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                  {q}
                </button>
              ))}
            </div>
            <Slider label="Resolution Scale" value={settings.resolutionScale} min={0.6} max={1.3} step={0.05} display={`${Math.round(settings.resolutionScale * 100)}%`} onChange={(v) => patch('resolutionScale', v)} />
          </Section>

          {/* Audio */}
          <Section title="Audio, Voices & Subtitles">
            <Slider label="Music Volume" value={settings.musicVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.musicVolume * 100)}%`} onChange={(v) => patch('musicVolume', v)} />
            <Slider label="Sound Effects" value={settings.sfxVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.sfxVolume * 100)}%`} onChange={(v) => patch('sfxVolume', v)} />
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem', color: '#cbd5e1' }}>
              <span>Large Cinematic Subtitles</span>
              <input type="checkbox" checked={settings.subtitlesEnabled} onChange={(e) => patch('subtitlesEnabled', e.target.checked)} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem', color: '#cbd5e1' }}>
              <span>Character Voices &amp; Narration</span>
              <input type="checkbox" checked={settings.voiceEnabled} onChange={(e) => patch('voiceEnabled', e.target.checked)} />
            </label>
          </Section>

          {/* Controls */}
          <Section title="Mobile & Camera Controls">
            <Slider label="Camera Sensitivity" value={settings.cameraSensitivity} min={0.4} max={2.0} step={0.1} display={settings.cameraSensitivity.toFixed(1)} onChange={(v) => patch('cameraSensitivity', v)} />
            <Slider label="Joystick Sensitivity" value={settings.joystickSensitivity} min={0.5} max={1.8} step={0.1} display={settings.joystickSensitivity.toFixed(1)} onChange={(v) => patch('joystickSensitivity', v)} />
            <Slider label="Joystick Size" value={settings.joystickSize} min={0.75} max={1.35} step={0.05} display={`${Math.round(settings.joystickSize * 100)}%`} onChange={(v) => patch('joystickSize', v)} />
            <Slider label="Button Size" value={settings.buttonScale} min={0.8} max={1.3} step={0.05} display={`${Math.round(settings.buttonScale * 100)}%`} onChange={(v) => patch('buttonScale', v)} />
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem', color: '#cbd5e1' }}>
              <span>Left-Handed Layout (Swap Joystick)</span>
              <input type="checkbox" checked={settings.leftHanded} onChange={(e) => patch('leftHanded', e.target.checked)} />
            </label>
          </Section>

          {/* System */}
          <Section title="Display & Save">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="btn-secondary" onClick={onToggleFullscreen} style={{ fontSize: '0.78rem' }}>
                {isFullscreen ? <><Minimize size={14} /> Exit Fullscreen</> : <><Maximize size={14} /> Enter Fullscreen</>}
              </button>
              <button className="btn-secondary" onClick={() => { onClose(); onReplayIntro(); }} style={{ fontSize: '0.78rem' }}>
                <Film size={14} /> Replay Intro
              </button>
              <button className="btn-secondary" onClick={onResetSave} style={{ fontSize: '0.78rem', color: '#f87171' }}>
                <RotateCcw size={14} /> Reset Local Save
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem', color: '#94a3b8' }}>
              <span>Language</span>
              <select className="echo-input" style={{ width: 140, padding: '6px 10px' }} value={settings.language} onChange={(e) => patch('language', e.target.value)}>
                <option value="en">English (Simple)</option>
              </select>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: 13, borderRadius: 14, background: 'rgba(14,24,48,0.68)', border: '1px solid var(--border-subtle)', display: 'grid', gap: 10 }}>
      <div className="font-display" style={{ fontSize: '0.76rem', letterSpacing: '0.14em', color: '#94a3b8', textTransform: 'uppercase' }}>{title}</div>
      {children}
    </div>
  );
}

function Slider({ label, value, min, max, step, display, onChange }: { label: string; value: number; min: number; max: number; step: number; display: string; onChange: (v: number) => void }) {
  return (
    <label style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#e2e8f0' }}>
        <span>{label}</span>
        <span style={{ color: '#38bdf8', fontWeight: 600 }}>{display}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} style={{ width: '100%', accentColor: '#38bdf8' }} />
    </label>
  );
}
