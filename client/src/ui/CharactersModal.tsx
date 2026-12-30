import { useState } from 'react';
import { X, Sparkles, Check } from 'lucide-react';
import { CHARACTER_LIST } from '../data/characters';
import type { CharacterKey } from '../types';
import { KaelLogo } from './KaelLogo';

interface CharactersModalProps {
  selectedCharacter: CharacterKey;
  onSelectCharacter: (key: CharacterKey) => void;
  onClose: () => void;
}

export function CharactersModal({ selectedCharacter, onSelectCharacter, onClose }: CharactersModalProps) {
  const [active, setActive] = useState<CharacterKey>(selectedCharacter);
  const info = CHARACTER_LIST.find((c) => c.key === active) ?? CHARACTER_LIST[0];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 className="font-display" style={{ fontSize: '1.1rem', letterSpacing: '0.14em', color: '#38bdf8' }}>
              CHARACTERS
            </h2>
            <p style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Meet the five souls connected to the 2026 Echo incident</p>
          </div>
          <button className="btn-secondary" style={{ padding: 8 }} onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-scroll">
          {/* Character selector strip */}
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 10, marginBottom: 14 }}>
            {CHARACTER_LIST.map((ch) => (
              <button
                key={ch.key}
                onClick={() => setActive(ch.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 14px',
                  borderRadius: 12,
                  flexShrink: 0,
                  border: active === ch.key ? `1.5px solid ${ch.colorHex}` : '1px solid var(--border-subtle)',
                  background: active === ch.key ? `${ch.colorHex}22` : 'rgba(15,23,42,0.6)',
                }}
              >
                {ch.key === 'kael' ? (
                  <KaelLogo size={26} glow={false} />
                ) : (
                  <span style={{ width: 26, height: 26, borderRadius: 8, background: `${ch.colorHex}33`, color: ch.colorHex, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.8rem' }}>
                    {ch.name[0]}
                  </span>
                )}
                <span className="font-display" style={{ fontSize: '0.82rem', fontWeight: 700 }}>{ch.name}</span>
              </button>
            ))}
          </div>

          {/* Active Character Details */}
          <div style={{ display: 'grid', gap: 14, padding: 16, borderRadius: 16, background: `linear-gradient(135deg, ${info.colorHex}18 0%, rgba(10,16,32,0.85) 60%)`, border: `1px solid ${info.colorHex}44` }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {info.key === 'kael' ? (
                  <KaelLogo size={64} glow />
                ) : (
                  <div className="font-display" style={{ width: 64, height: 64, borderRadius: 16, background: `${info.colorHex}28`, border: `2px solid ${info.colorHex}`, display: 'grid', placeItems: 'center', fontSize: '1.8rem', fontWeight: 800, color: info.colorHex }}>
                    {info.name[0]}
                  </div>
                )}
                <div>
                  <h3 className="font-display" style={{ fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>{info.fullName}</h3>
                  <p style={{ fontSize: '0.8rem', color: info.colorHex, fontWeight: 600 }}>Age {info.age} • {info.role}</p>
                </div>
              </div>

              <button
                className={selectedCharacter === info.key ? 'btn-secondary' : 'btn-primary'}
                style={{ padding: '9px 16px', fontSize: '0.78rem' }}
                onClick={() => onSelectCharacter(info.key)}
              >
                {selectedCharacter === info.key ? <><Check size={15} color="#34d399" /> Active Avatar</> : 'Play as ' + info.name}
              </button>
            </div>

            <p style={{ fontSize: '0.86rem', color: '#e2e8f0', fontStyle: 'italic' }}>{info.signatureQuote}</p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              <InfoBlock label="Personality" text={info.personality} />
              <InfoBlock label="Appearance" text={info.appearance} />
              <InfoBlock label="Background" text={info.background} />
              <div style={{ padding: 12, borderRadius: 12, background: 'rgba(6,10,24,0.65)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.12em', color: info.colorHex, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={12} /> Abilities
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#f1f5f9' }}>{info.primaryAbility}</div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>Secondary: {info.secondaryAbility}</div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.14em', color: '#94a3b8', marginBottom: 6 }}>
                Relationships
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                {Object.entries(info.relationships).map(([k, desc]) => (
                  <div key={k} style={{ fontSize: '0.79rem', color: '#cbd5e1', padding: '7px 10px', borderRadius: 10, background: 'rgba(6,10,24,0.5)' }}>
                    <strong style={{ color: info.colorHex, textTransform: 'capitalize' }}>{k}:</strong> {desc}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoBlock({ label, text }: { label: string; text: string }) {
  return (
    <div style={{ padding: 12, borderRadius: 12, background: 'rgba(6,10,24,0.65)', border: '1px solid var(--border-subtle)' }}>
      <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: '0.8rem', color: '#e2e8f0', lineHeight: 1.45 }}>{text}</div>
    </div>
  );
}
