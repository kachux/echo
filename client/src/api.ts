import type { AuthUser, GameSettings, InventoryItemData, MissionDef, RoomSummary } from './types';

const TOKEN_KEY = 'echo_auth_token';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';

// Avoid noisy 404 console errors when deployed statically on GitHub Pages without a backend URL
export function isStaticHostWithoutApi(): boolean {
  if (API_BASE) return false;
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('.github.io');
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage restrictions
  }
}

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers,
  });

  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errMsg = (data as { error?: string })?.error || `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  health: () => request<{ status: string; database: string }>('/api/health'),

  register: (payload: { email: string; username: string; displayName?: string; password: string }) =>
    request<{ token: string; user: AuthUser & { progress?: Record<string, unknown>; settings?: GameSettings } }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  login: (identifier: string, password: string) =>
    request<{ token: string; user: AuthUser & { progress?: Record<string, unknown>; settings?: GameSettings } }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ identifier, password }) }
    ),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () =>
    request<{ user: AuthUser & { progress?: Record<string, unknown>; settings?: GameSettings } }>('/api/auth/me'),

  getSettings: () => request<{ settings: GameSettings }>('/api/settings'),
  saveSettings: (settings: Partial<GameSettings>) =>
    request<{ settings: GameSettings }>('/api/settings', { method: 'PUT', body: JSON.stringify(settings) }),

  updateProfile: (data: { displayName?: string; bio?: string; avatarCharacterKey?: string }) =>
    request<{ profile: AuthUser['profile'] }>('/api/profile', { method: 'PUT', body: JSON.stringify(data) }),

  getProgress: () =>
    request<{
      progress: Record<string, unknown>;
      profile: AuthUser['profile'];
      missionProgress: Array<{ missionKey: string; status: string; rewardClaimed: boolean }>;
      inventory: InventoryItemData[];
    }>('/api/progress'),

  saveProgress: (data: Record<string, unknown>) =>
    request<{ progress: Record<string, unknown> }>('/api/progress', { method: 'PUT', body: JSON.stringify(data) }),

  syncOffline: (payload: {
    progress?: Record<string, unknown>;
    completedMissions?: Array<{ missionKey: string; syncKey?: string; completedAt?: string }>;
    collectedItems?: InventoryItemData[];
  }) =>
    request<{
      synced: boolean;
      newlyCompleted: string[];
      grantedXp: number;
      grantedShards: number;
      profile: AuthUser['profile'];
      progress: Record<string, unknown>;
      missionProgress: Array<{ missionKey: string; status: string }>;
      inventory: InventoryItemData[];
    }>('/api/progress/sync', { method: 'POST', body: JSON.stringify(payload) }),

  getMissions: (mode?: string) =>
    request<{ missions: MissionDef[] }>(`/api/missions${mode ? `?mode=${mode}` : ''}`),

  getMyMissions: () => request<{ missions: MissionDef[] }>('/api/missions/me'),

  startMission: (key: string) => request(`/api/missions/${encodeURIComponent(key)}/start`, { method: 'POST' }),

  completeMission: (key: string, payload: { syncKey?: string; choice?: string } = {}) =>
    request<{
      completed: boolean;
      alreadyClaimed: boolean;
      rewardXp: number;
      rewardShards: number;
      rewardItem: string | null;
      profile: AuthUser['profile'];
    }>(`/api/missions/${encodeURIComponent(key)}/complete`, { method: 'POST', body: JSON.stringify(payload) }),

  getInventory: () => request<{ items: InventoryItemData[] }>('/api/inventory'),
  addInventoryItem: (item: InventoryItemData) =>
    request<{ item: InventoryItemData }>('/api/inventory', { method: 'POST', body: JSON.stringify(item) }),

  getFriends: () =>
    request<{
      friends: Array<{ friendshipId: string; userId: string; username: string; displayName: string; avatarCharacterKey: string; level: number }>;
      incoming: Array<{ friendshipId: string; userId: string; username: string; displayName: string }>;
      outgoing: Array<{ friendshipId: string; userId: string; username: string; displayName: string }>;
    }>('/api/friends'),
  sendFriendRequest: (username: string) =>
    request('/api/friends/request', { method: 'POST', body: JSON.stringify({ username }) }),
  acceptFriendRequest: (friendshipId: string) =>
    request(`/api/friends/${friendshipId}/accept`, { method: 'POST' }),
  removeFriend: (friendshipId: string) =>
    request(`/api/friends/${friendshipId}`, { method: 'DELETE' }),

  getPublicRooms: () => request<{ rooms: RoomSummary[] }>('/api/rooms/public'),
  createRoom: (payload: { name: string; visibility: 'PUBLIC' | 'PRIVATE'; maxPlayers?: number; characterKey?: string }) =>
    request<{ room: { id: string; code: string; name: string; visibility: string; activeMissionKey?: string } }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinRoom: (code: string, characterKey: string) =>
    request<{ room: { id: string; code: string; name: string; activeMissionKey?: string } }>(`/api/rooms/join/${encodeURIComponent(code)}`, {
      method: 'POST',
      body: JSON.stringify({ characterKey }),
    }),
  leaveRoom: (code: string) =>
    request<{ ok: boolean }>(`/api/rooms/${encodeURIComponent(code)}/leave`, { method: 'POST' }),

  // World expansion endpoints (Buildings, Vehicles, Jobs, Properties, Police)
  getWorldState: () =>
    request<{
      profile: { money: number; wantedLevel: number; activeJobKey?: string | null; jobShiftCount?: number };
      buildings: Array<{ objectKey: string; kind: string; label: string; posX: number; posY: number; posZ: number; rotY: number; colorHex: string; propertyKey?: string }>;
      vehicles: Array<{ vehicleKey: string; name: string; colorHex: string; health: number; maxHealth: number; posX: number; posZ: number }>;
      properties: Array<{ propertyKey: string; name: string; price: number }>;
    }>('/api/world/state'),
  saveWorldState: (payload: { health?: number; wantedLevel?: number; activeJobKey?: string | null }) =>
    request('/api/world/state', { method: 'PUT', body: JSON.stringify(payload) }),
  saveBuilding: (b: { objectKey: string; kind: string; label: string; posX: number; posY: number; posZ: number; rotY: number; colorHex: string; propertyKey?: string }) =>
    request('/api/world/buildings', { method: 'POST', body: JSON.stringify(b) }),
  deleteBuilding: (objectKey: string) =>
    request(`/api/world/buildings/${encodeURIComponent(objectKey)}`, { method: 'DELETE' }),
  completeJob: (jobKey: string) =>
    request<{ paid: number; profile: { money: number; xp: number; jobShiftCount: number } }>('/api/world/jobs/complete', {
      method: 'POST',
      body: JSON.stringify({ jobKey }),
    }),
  buyVehicle: (vehicleKey: string, colorHex?: string) =>
    request<{ vehicle: { vehicleKey: string; health: number; maxHealth: number }; profile?: { money: number } }>('/api/world/vehicles/buy', {
      method: 'POST',
      body: JSON.stringify({ vehicleKey, colorHex }),
    }),
  saveVehicleHealth: (vehicleKey: string, health: number, posX?: number, posZ?: number) =>
    request('/api/world/vehicles/health', { method: 'PUT', body: JSON.stringify({ vehicleKey, health, posX, posZ }) }),
  repairVehicle: (vehicleKey: string) =>
    request<{ cost: number; profile: { money: number } }>('/api/world/vehicles/repair', {
      method: 'POST',
      body: JSON.stringify({ vehicleKey }),
    }),
  buyProperty: (propertyKey: string) =>
    request<{ property: { propertyKey: string; name: string }; profile?: { money: number } }>('/api/world/properties/buy', {
      method: 'POST',
      body: JSON.stringify({ propertyKey }),
    }),
  payPoliceFine: (fine = 60) =>
    request<{ fined: number; profile: { money: number; wantedLevel: number } }>('/api/world/police/fine', {
      method: 'POST',
      body: JSON.stringify({ fine }),
    }),
};
