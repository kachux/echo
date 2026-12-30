import type { GameSettings, InventoryItemData, PlacedBuilding } from '../types';

const DB_NAME = 'echo_offline_db';
const DB_VERSION = 1;

export interface LocalSaveState {
  id: string; // 'active'
  posX: number;
  posY: number;
  posZ: number;
  rotationY: number;
  activeMode: 'STORY' | 'MULTIPLAYER' | 'OFFLINE';
  activeMissionKey: string | null;
  storyStage: number;
  discoveredLocations: string[];
  completedMissions: string[];
  choicesMade: Record<string, string>;
  storyFlags: Record<string, boolean | string | number>;
  inventory: InventoryItemData[];
  xp: number;
  echoShards: number;
  level: number;
  money: number;
  health: number;
  wantedLevel: number;
  activeJobKey: string | null;
  ownedVehicles: string[];
  vehicleHealthMap: Record<string, number>;
  ownedProperties: string[];
  buildings: PlacedBuilding[];
  introWatched: boolean;
  updatedAt: string;
}

export interface SyncQueueItem {
  id?: number;
  kind: 'mission_complete' | 'item_collected';
  missionKey?: string;
  syncKey?: string;
  item?: InventoryItemData;
  timestamp: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('saves')) {
        db.createObjectStore('saves', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sync_queue')) {
        db.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const defaultLocalSave: LocalSaveState = {
  id: 'active',
  posX: 0,
  posY: 0,
  posZ: 18,
  rotationY: Math.PI,
  activeMode: 'STORY',
  activeMissionKey: 'story_watch_signal',
  storyStage: 0,
  discoveredLocations: ['meridian_plaza'],
  completedMissions: [],
  choicesMade: {},
  storyFlags: {},
  inventory: [],
  xp: 0,
  echoShards: 0,
  level: 1,
  money: 350,
  health: 100,
  wantedLevel: 0,
  activeJobKey: null,
  ownedVehicles: ['echo_sedan'],
  vehicleHealthMap: { echo_sedan: 100 },
  ownedProperties: ['harbor_plot'],
  buildings: [],
  introWatched: false,
  updatedAt: new Date().toISOString(),
};

export async function loadLocalSave(): Promise<LocalSaveState> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('saves', 'readonly');
      const req = tx.objectStore('saves').get('active');
      req.onsuccess = () => resolve(req.result ? { ...defaultLocalSave, ...req.result } : { ...defaultLocalSave });
      req.onerror = () => resolve({ ...defaultLocalSave });
    });
  } catch {
    return { ...defaultLocalSave };
  }
}

export async function persistLocalSave(save: Partial<LocalSaveState>): Promise<LocalSaveState> {
  const current = await loadLocalSave();
  const next: LocalSaveState = {
    ...current,
    ...save,
    id: 'active',
    discoveredLocations: save.discoveredLocations
      ? Array.from(new Set([...current.discoveredLocations, ...save.discoveredLocations]))
      : current.discoveredLocations,
    completedMissions: save.completedMissions
      ? Array.from(new Set([...current.completedMissions, ...save.completedMissions]))
      : current.completedMissions,
    updatedAt: new Date().toISOString(),
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(next);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // fallback silently
  }
  return next;
}

export async function resetLocalSave(): Promise<LocalSaveState> {
  const fresh = { ...defaultLocalSave, updatedAt: new Date().toISOString() };
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(['saves', 'sync_queue'], 'readwrite');
      tx.objectStore('saves').put(fresh);
      tx.objectStore('sync_queue').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  return fresh;
}

export async function loadLocalSettings(): Promise<GameSettings | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('settings', 'readonly');
      const req = tx.objectStore('settings').get('active');
      req.onsuccess = () => resolve(req.result?.data ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function persistLocalSettings(data: GameSettings): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('settings', 'readwrite');
      tx.objectStore('settings').put({ id: 'active', data });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function enqueueSync(item: Omit<SyncQueueItem, 'id' | 'timestamp'>): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('sync_queue', 'readwrite');
      tx.objectStore('sync_queue').add({
        ...item,
        timestamp: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('sync_queue', 'readonly');
      const req = tx.objectStore('sync_queue').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function clearSyncQueue(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('sync_queue', 'readwrite');
      tx.objectStore('sync_queue').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}
