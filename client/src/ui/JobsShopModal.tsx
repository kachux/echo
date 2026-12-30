import { useState } from 'react';
import { X, Briefcase, Car, Home, Utensils, Wrench, Check } from 'lucide-react';
import { JOB_CATALOG, PROPERTY_CATALOG, VEHICLE_CATALOG } from '../data/gameplayData';
import type { JobDef } from '../types';

interface JobsShopModalProps {
  initialTab?: 'jobs' | 'vehicles' | 'properties' | 'bistro';
  money: number;
  activeJobKey: string | null;
  ownedVehicles: string[];
  ownedProperties: string[];
  vehicleHealthMap: Record<string, number>;
  onStartJob: (job: JobDef) => void;
  onBuyOrSpawnVehicle: (vehicleKey: string, price: number, colorHex: string) => void;
  onRepairVehicle: (vehicleKey: string) => void;
  onBuyOrTravelProperty: (propertyKey: string, price: number, x: number, z: number, name: string) => void;
  onEatMeal: () => void;
  onClose: () => void;
}

export function JobsShopModal({
  initialTab = 'jobs',
  money,
  activeJobKey,
  ownedVehicles,
  ownedProperties,
  vehicleHealthMap,
  onStartJob,
  onBuyOrSpawnVehicle,
  onRepairVehicle,
  onBuyOrTravelProperty,
  onEatMeal,
  onClose,
}: JobsShopModalProps) {
  const [tab, setTab] = useState<'jobs' | 'vehicles' | 'properties' | 'bistro'>(initialTab);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 className="font-display" style={{ fontSize: '1.1rem', letterSpacing: '0.12em', color: '#fbbf24' }}>
              MERIDIAN LIFE &amp; MARKET
            </h2>
            <p style={{ fontSize: '0.78rem', color: '#34d399', fontWeight: 700 }}>Balance: ${money}</p>
          </div>
          <button className="btn-secondary" style={{ padding: 7 }} onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ display: 'flex', gap: 6, padding: '10px 16px', borderBottom: '1px solid var(--border-subtle)', overflowX: 'auto' }}>
          <TabBtn active={tab === 'jobs'} icon={<Briefcase size={14} />} label="Jobs (8)" onClick={() => setTab('jobs')} />
          <TabBtn active={tab === 'vehicles'} icon={<Car size={14} />} label="Vehicles" onClick={() => setTab('vehicles')} />
          <TabBtn active={tab === 'properties'} icon={<Home size={14} />} label="Houses" onClick={() => setTab('properties')} />
          <TabBtn active={tab === 'bistro'} icon={<Utensils size={14} />} label="Neon Bistro" onClick={() => setTab('bistro')} />
        </div>

        <div className="modal-scroll" style={{ display: 'grid', gap: 10 }}>
          {tab === 'jobs' && JOB_CATALOG.map((job) => {
            const active = activeJobKey === job.key;
            return (
              <div key={job.key} style={{ padding: 13, borderRadius: 14, background: 'rgba(14,24,48,0.72)', border: active ? `1.5px solid ${job.colorHex}` : '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="font-display" style={{ fontSize: '0.92rem', fontWeight: 700, color: job.colorHex }}>
                    {job.title} <span style={{ color: '#34d399', fontSize: '0.8rem' }}>• ${job.pay}</span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#e2e8f0', marginTop: 2 }}>{job.desc}</div>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 2 }}>{job.locationName}</div>
                </div>
                <button className={active ? 'btn-secondary' : 'btn-primary'} style={{ padding: '8px 14px', fontSize: '0.75rem' }} onClick={() => { onStartJob(job); onClose(); }}>
                  {active ? 'Active Shift' : 'Start Shift'}
                </button>
              </div>
            );
          })}

          {tab === 'vehicles' && VEHICLE_CATALOG.map((v) => {
            const owned = ownedVehicles.includes(v.key);
            const hp = vehicleHealthMap[v.key] ?? v.maxHealth;
            const pct = Math.round((hp / v.maxHealth) * 100);
            return (
              <div key={v.key} style={{ padding: 13, borderRadius: 14, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="font-display" style={{ fontSize: '0.92rem', fontWeight: 700, color: v.colorHex }}>{v.name}</div>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: 2 }}>{v.desc}</div>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 3 }}>
                    Condition: <strong style={{ color: pct < 45 ? '#f87171' : '#34d399' }}>{pct}%</strong> • Top Speed: {Math.round(v.topSpeed * 4.2)} km/h
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {owned && pct < 100 && (
                    <button className="btn-secondary" style={{ padding: '7px 12px', fontSize: '0.72rem' }} onClick={() => onRepairVehicle(v.key)}>
                      <Wrench size={13} /> Repair $45
                    </button>
                  )}
                  <button className="btn-primary" disabled={!owned && money < v.price} style={{ padding: '7px 14px', fontSize: '0.74rem' }} onClick={() => { onBuyOrSpawnVehicle(v.key, v.price, v.colorHex); onClose(); }}>
                    {owned ? <><Check size={14} /> Spawn</> : `Buy $${v.price}`}
                  </button>
                </div>
              </div>
            );
          })}

          {tab === 'properties' && PROPERTY_CATALOG.map((p) => {
            const owned = ownedProperties.includes(p.key);
            return (
              <div key={p.key} style={{ padding: 13, borderRadius: 14, background: 'rgba(14,24,48,0.72)', border: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div className="font-display" style={{ fontSize: '0.92rem', fontWeight: 700, color: '#38bdf8' }}>{p.name}</div>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: 2 }}>{p.desc}</div>
                </div>
                <button className="btn-primary" disabled={!owned && money < p.price} style={{ padding: '8px 14px', fontSize: '0.74rem' }} onClick={() => { onBuyOrTravelProperty(p.key, p.price, p.x, p.z, p.name); onClose(); }}>
                  {owned ? 'Visit Plot' : `Buy $${p.price}`}
                </button>
              </div>
            );
          })}

          {tab === 'bistro' && (
            <div style={{ padding: 18, borderRadius: 16, background: 'rgba(14,24,48,0.72)', border: '1px solid rgba(251,113,133,0.4)', textAlign: 'center', display: 'grid', gap: 12 }}>
              <Utensils size={38} color="#fb7185" style={{ margin: '0 auto' }} />
              <div className="font-display" style={{ fontSize: '1.1rem', fontWeight: 700 }}>Neon Bistro — Warm Recovery Meal</div>
              <p style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>Restores your player health to <strong>100%</strong> and boosts energy immediately.</p>
              <button className="btn-primary" disabled={money < 25} style={{ margin: '0 auto', padding: '10px 26px' }} onClick={() => { onEatMeal(); onClose(); }}>
                Order Meal — $25
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TabBtn({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={active ? 'btn-primary' : 'btn-secondary'} style={{ padding: '7px 12px', fontSize: '0.74rem', flexShrink: 0 }}>
      {icon} {label}
    </button>
  );
}
