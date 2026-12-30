import type { WorldLocation } from '../types';

// Huge 840m x 840m open world with vast free lands to explore, race, and build!
export const WORLD_HALF_SIZE = 420;

export const WORLD_LOCATIONS: WorldLocation[] = [
  {
    key: 'meridian_plaza',
    name: 'Meridian Plaza',
    category: 'city',
    description: 'Central nexus of 2026 Meridian.',
    x: 0,
    z: 24,
    radius: 24,
    color: '#38bdf8',
  },
  {
    key: 'city_skyline',
    name: 'Signal Tower',
    category: 'city',
    description: 'Pulsing spire holding the 2019 frequency.',
    x: -34,
    z: -16,
    radius: 20,
    color: '#0ea5e9',
  },
  {
    key: 'shopping_arcade',
    name: 'Neon Arcade',
    category: 'shopping',
    description: 'Bright shopping strip & bistro.',
    x: 48,
    z: 14,
    radius: 20,
    color: '#e879f9',
  },
  {
    key: 'harbor_village',
    name: 'Harbor Village',
    category: 'village',
    description: 'Peaceful coastal homes.',
    x: -96,
    z: 68,
    radius: 26,
    color: '#fbbf24',
  },
  {
    key: 'kael_home',
    name: "Kael's Home",
    category: 'story',
    description: 'Arin Vareth’s workshop home.',
    x: -112,
    z: 84,
    radius: 16,
    color: '#38bdf8',
  },
  {
    key: 'old_station',
    name: 'Old Station',
    category: 'abandoned',
    description: 'Quiet 2019 transit terminal.',
    x: -28,
    z: 132,
    radius: 20,
    color: '#94a3b8',
  },
  {
    key: 'silver_bridge',
    name: 'Silver Bridge',
    category: 'bridge',
    description: 'Grand suspension span over Echo River.',
    x: 0,
    z: -56,
    radius: 22,
    color: '#cbd5e1',
  },
  {
    key: 'echo_river_lake',
    name: 'Mirror Lake',
    category: 'water',
    description: 'Crystal mountain-fed lake.',
    x: 68,
    z: -74,
    radius: 28,
    color: '#22d3ee',
  },
  {
    key: 'whisper_forest',
    name: 'Whisper Forest',
    category: 'forest',
    description: 'Ancient glowing pines.',
    x: -104,
    z: -72,
    radius: 28,
    color: '#34d399',
  },
  {
    key: 'lyra_grove',
    name: "Lyra's Grove",
    category: 'story',
    description: 'Emerald stone sanctuary.',
    x: -128,
    z: -92,
    radius: 18,
    color: '#10b981',
  },
  {
    key: 'abandoned_lab',
    name: 'Echo Lab',
    category: 'abandoned',
    description: 'Sealed 2019 research dome.',
    x: 124,
    z: -32,
    radius: 24,
    color: '#a855f7',
  },
  {
    key: 'iron_ridge',
    name: 'Iron Ridge',
    category: 'mountain',
    description: 'High peak overlooking the valley.',
    x: 96,
    z: -148,
    radius: 24,
    color: '#f59e0b',
  },
  {
    key: 'echo_vault',
    name: 'Echo Vault',
    category: 'hidden',
    description: 'Hidden chamber inside the ridge.',
    x: 12,
    z: -172,
    radius: 20,
    lockedUntilMission: 'story_ragnar_truth',
    color: '#818cf8',
  },
  {
    key: 'memory_overlook',
    name: 'Memory Overlook',
    category: 'story',
    description: 'Starlit cliff monument.',
    x: -56,
    z: -168,
    radius: 20,
    lockedUntilMission: 'story_echo_vault',
    color: '#38bdf8',
  },
];

// Deterministic shared heightmap scaled to the grand 520x520 world
export function getTerrainHeight(x: number, z: number): number {
  const riverCenterZ = -56 + Math.sin(x * 0.022) * 11;
  const distToRiver = Math.abs(z - riverCenterZ);
  const lakeDist = Math.hypot(x - 68, z + 74);

  const flatCity = Math.max(0, 1 - Math.hypot(x, z - 8) / 76);
  const flatVillage = Math.max(0, 1 - Math.hypot(x + 102, z - 74) / 48);
  const flatLab = Math.max(0, 1 - Math.hypot(x - 124, z + 32) / 42);
  const flatStation = Math.max(0, 1 - Math.hypot(x + 28, z - 132) / 36);
  // Wide Grand Highway corridors always stay smooth & flat for silky high-speed driving!
  const flatNSRoad = Math.abs(x) < 12 && Math.abs(z) < 156 ? 1 : 0;
  const flatEWRoad = Math.abs(z - 24) < 12 && Math.abs(x) < 150 ? 1 : 0;
  const flatBridge = Math.abs(x) < 11.5 && Math.abs(z + 56) < 28 ? 1 : 0;

  let h =
    Math.sin(x * 0.017) * Math.cos(z * 0.015) * 3.0 +
    Math.sin((x + z) * 0.0095) * 2.1;

  // Dramatic northern mountain peaks
  if (z < -118) {
    const t = Math.min(1, (-118 - z) / 86);
    h += t * t * 18;
    const vaultFlat = Math.max(0, 1 - Math.hypot(x - 12, z + 172) / 28);
    const overlookFlat = Math.max(0, 1 - Math.hypot(x + 56, z + 168) / 28);
    const ridgeFlat = Math.max(0, 1 - Math.hypot(x - 96, z + 148) / 28);
    h = h * (1 - vaultFlat * 0.6) + 7.5 * (vaultFlat * 0.6);
    h = h * (1 - overlookFlat * 0.55) + 9.0 * (overlookFlat * 0.55);
    h = h * (1 - ridgeFlat * 0.6) + 10.5 * (ridgeFlat * 0.6);
  }

  // Grand outer mountain rim way out past the vast free lands
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 365) {
    const t = Math.min(1, (edgeDist - 365) / 60);
    h += t * t * 38;
  }

  const flatMask = Math.min(1, Math.max(flatCity, flatVillage, flatLab, flatStation, flatNSRoad, flatEWRoad));
  h *= 1 - flatMask * 0.94;

  if (flatBridge < 0.5 && flatNSRoad < 0.5) {
    if (distToRiver < 16) {
      const t = 1 - distToRiver / 16;
      h = Math.min(h, 0.2 - t * t * 3.2);
    }
    if (lakeDist < 36) {
      const t = 1 - lakeDist / 36;
      h = Math.min(h, 0.1 - t * t * 3.6);
    }
  } else if (flatBridge > 0.5) {
    return 1.65;
  }

  return h;
}

export const WATER_LEVEL = -1.0;
export const ROAD_WIDTH = 16;

// Kael's Villa center (-112, 84) walkable interior floor, staircase ramp & 2nd-floor glass balcony!
export function getWalkableFloorHeight(x: number, z: number): number {
  const base = getTerrainHeight(x, z);
  const lx = x - (-112);
  const lz = z - 84;
  const villaBase = getTerrainHeight(-112, 84);

  // Inside ground marble floor slab (slightly raised so feet sit cleanly on marble)
  const onGroundFloor = Math.abs(lx) < 13.0 && Math.abs(lz) < 12.0;

  // Walkable Staircase Ramp: local x in [-12.2, -8.2], local z from +2.6 (bottom) -> -6.8 (top balcony)
  if (lx >= -12.3 && lx <= -8.1 && lz >= -7.0 && lz <= 2.9) {
    const t = Math.max(0, Math.min(1, (2.6 - lz) / 9.2));
    return Math.max(base, villaBase + 0.34 + t * 6.56);
  }

  // Walkable 2nd-floor Mezzanine Glass Balcony Deck (local x in [-12.3, +3.6], local z in [-11.6, -6.2])
  // Wait: only snap UP to the balcony when already coming from the stairs or above y > 4.2 (handled in engine)
  if (onGroundFloor) {
    return Math.max(base, villaBase + 0.34);
  }

  return base;
}

export function isOnVillaBalcony(x: number, z: number): boolean {
  const lx = x - (-112);
  const lz = z - 84;
  return lx >= -12.3 && lx <= 3.6 && lz >= -11.6 && lz <= -5.8;
}

export function getVillaBalconyHeight(): number {
  return getTerrainHeight(-112, 84) + 6.9;
}
