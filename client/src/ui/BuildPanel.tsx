import { useState } from 'react';
import { RotateCw, Check, Trash2, X } from 'lucide-react';
import { BUILD_CATALOG } from '../data/gameplayData';

interface BuildPanelProps {
  selectedKind: string;
  onSelectKind: (kind: string) => void;
  onRotate: () => void;
  onConfirm: () => void;
  onDeleteNearest: () => void;
  onClose: () => void;
}

export function BuildPanel({
  selectedKind,
  onSelectKind,
  onRotate,
  onConfirm,
  onDeleteNearest,
  onClose,
}: BuildPanelProps) {
  const [cat, setCat] = useState<'all' | 'structure' | 'furniture' | 'decor' | 'garden'>('all');
  const items = cat === 'all' ? BUILD_CATALOG : BUILD_CATALOG.filter((i) => i.category === cat);

  return (
    <div
      className="glass-panel"
      style={{
        position: 'fixed',
        bottom: 'calc(14px + var(--safe-bottom))',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(760px, 95vw)',
        zIndex: 48,
        borderRadius: 18,
        padding: 12,
        display: 'grid',
        gap: 10,
      }}
    >
      {/* Header + Actions */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['all', 'structure', 'furniture', 'decor', 'garden'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={cat === c ? 'btn-primary' : 'btn-secondary'}
              style={{ padding: '5px 10px', fontSize: '0.68rem', textTransform: 'uppercase' }}
            >
              {c}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={onRotate} className="btn-secondary" style={{ padding: '7px 10px', fontSize: '0.72rem' }} title="Rotate (Q/R)">
            <RotateCw size={14} /> Rotate
          </button>
          <button onClick={onDeleteNearest} className="btn-secondary" style={{ padding: '7px 10px', fontSize: '0.72rem', color: '#f87171' }} title="Delete Nearest">
            <Trash2 size={14} />
          </button>
          <button onClick={onConfirm} className="btn-primary" style={{ padding: '7px 14px', fontSize: '0.74rem' }}>
            <Check size={14} /> Place
          </button>
          <button onClick={onClose} className="btn-secondary" style={{ padding: '7px 9px' }}>
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Object Picker */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
        {items.map((item) => {
          const active = selectedKind === item.kind;
          return (
            <button
              key={item.kind}
              onClick={() => onSelectKind(item.kind)}
              style={{
                flexShrink: 0,
                padding: '8px 12px',
                borderRadius: 12,
                textAlign: 'left',
                border: active ? `1.5px solid ${item.colorHex}` : '1px solid var(--border-subtle)',
                background: active ? `${item.colorHex}26` : 'rgba(10,16,32,0.75)',
                minWidth: 112,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: item.colorHex }} />
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#f8fafc' }}>{item.label}</span>
              </div>
              <div style={{ fontSize: '0.64rem', color: '#94a3b8', marginTop: 2 }}>{item.category}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
