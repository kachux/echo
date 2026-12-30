import { Play, Map, Backpack, Settings, Home, Save } from 'lucide-react';

interface PauseMenuProps {
  onResume: () => void;
  onSave: () => void;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onReturnMenu: () => void;
}

export function PauseMenu({ onResume, onSave, onOpenMap, onOpenInventory, onOpenSettings, onReturnMenu }: PauseMenuProps) {
  return (
    <div className="modal-backdrop" onClick={onResume}>
      <div className="modal-card glass-panel" style={{ maxWidth: 340, padding: 20, gap: 10 }} onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display" style={{ textAlign: 'center', fontSize: '1.35rem', letterSpacing: '0.18em', color: '#38bdf8', marginBottom: 6 }}>
          PAUSED
        </h2>
        <button className="btn-primary" onClick={onResume}><Play size={16} fill="currentColor" /> Resume</button>
        <button className="btn-secondary" onClick={onOpenMap}><Map size={16} /> World Map</button>
        <button className="btn-secondary" onClick={onOpenInventory}><Backpack size={16} /> Inventory</button>
        <button className="btn-secondary" onClick={() => { onSave(); onResume(); }}><Save size={16} color="#34d399" /> Save Progress</button>
        <button className="btn-secondary" onClick={onOpenSettings}><Settings size={16} /> Settings</button>
        <button className="btn-secondary" onClick={onReturnMenu} style={{ color: '#f87171' }}><Home size={16} /> Main Menu</button>
      </div>
    </div>
  );
}
