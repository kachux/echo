import { X, Package } from 'lucide-react';
import type { InventoryItemData } from '../types';

interface InventoryModalProps {
  items: InventoryItemData[];
  onClose: () => void;
}

export function InventoryModal({ items, onClose }: InventoryModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <h2 className="font-display" style={{ fontSize: '1.05rem', letterSpacing: '0.12em', color: '#fbbf24' }}>
            INVENTORY ({items.length})
          </h2>
          <button className="btn-secondary" style={{ padding: 7 }} onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-scroll">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>
              <Package size={36} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
              <p style={{ fontSize: '0.86rem' }}>Complete missions and explore the valley to collect relics and clues.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 9 }}>
              {items.map((item) => (
                <div key={item.itemKey} style={{ padding: 12, borderRadius: 12, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div className="font-display" style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f8fafc' }}>{item.name}</div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 2 }}>{item.description}</div>
                  </div>
                  <span className="glass-pill" style={{ padding: '3px 9px', borderRadius: 99, height: 'fit-content', fontSize: '0.72rem', color: '#38bdf8' }}>
                    ×{item.quantity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
