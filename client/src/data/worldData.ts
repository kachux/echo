import type { WorldLocation } from '../types';

export const WORLD_HALF_SIZE = 125;

export const WORLD_LOCATIONS: WorldLocation[] = [
  {
    key: 'meridian_plaza',
    name: 'Meridian Plaza',
    category: 'city',
    description: 'Central heart of modern Meridian City in 2026. Glass towers reflect neon rain.',
    x: 0,
    z: 18,
    radius: 16,
    color: '#38bdf8',
  },
  {
    key: 'city_skyline',
    name: 'Meridian Signal Tower',
    category: 'city',
    description: 'The pulsing spire where Kael first detects his father’s 2019 frequency.',
    x: -18,
    z: -10,
    radius: 14,
    color: '#0ea5e9',
  },
  {
    key: 'shopping_arcade',
    name: 'Shopping Arcade',
    category: 'shopping',
    description: 'Bright 2026 shopping strip with glass storefronts, lanterns, and evening crowds.',
    x: 24,
    z: 6,
    radius: 13,
    color: '#e879f9',
  },
  {
    key: 'harbor_village',
    name: 'Harbor Village',
    category: 'village',
    description: 'Quiet residential village where families know each other by name.',
    x: -48,
    z: 34,
    radius: 18,
    color: '#fbbf24',
  },
  {
    key: 'kael_home',
    name: "Kael's Home",
    category: 'story',
    description: 'The warm timber house where Arin Vareth left his workshop behind.',
    x: -54,
    z: 42,
    radius: 10,
    color: '#38bdf8',
  },
  {
    key: 'old_station',
    name: 'Abandoned Station',
    category: 'abandoned',
    description: 'A quiet 2019 transit building overgrown with vines and forgotten schedules.',
    x: -14,
    z: 66,
    radius: 14,
    color: '#94a3b8',
  },
  {
    key: 'silver_bridge',
    name: 'Silver Bridge',
    category: 'bridge',
    description: 'Steel suspension bridge spanning Echo River between the city and the ridges.',
    x: 0,
    z: -28,
    radius: 12,
    color: '#cbd5e1',
  },
  {
    key: 'echo_river_lake',
    name: 'Mirror Lake',
    category: 'water',
    description: 'Clear mountain-fed water where the night sky reflects twice.',
    x: 32,
    z: -38,
    radius: 18,
    color: '#22d3ee',
  },
  {
    key: 'whisper_forest',
    name: 'Whisper Forest',
    category: 'forest',
    description: 'Tall pine and oak woodland alive with fireflies and drifting mist.',
    x: -52,
    z: -36,
    radius: 18,
    color: '#34d399',
  },
  {
    key: 'lyra_grove',
    name: "Lyra's Grove",
    category: 'story',
    description: 'A quiet stone circle in the heart of the forest where Lyra meditates.',
    x: -64,
    z: -44,
    radius: 12,
    color: '#10b981',
  },
  {
    key: 'abandoned_lab',
    name: 'Abandoned Facility',
    category: 'abandoned',
    description: 'Decommissioned Meridian Aether research complex sealed after 2019.',
    x: 62,
    z: -18,
    radius: 16,
    color: '#a855f7',
  },
  {
    key: 'iron_ridge',
    name: 'Iron Ridge',
    category: 'mountain',
    description: 'High rocky ridge overlooking the entire valley and the river below.',
    x: 48,
    z: -74,
    radius: 16,
    color: '#f59e0b',
  },
  {
    key: 'echo_vault',
    name: 'Hidden Echo Vault',
    category: 'hidden',
    description: 'Ancient chamber built into the mountain where every secret leads.',
    x: 6,
    z: -86,
    radius: 13,
    lockedUntilMission: 'story_ragnar_truth',
    color: '#818cf8',
  },
  {
    key: 'memory_overlook',
    name: 'Memory Overlook',
    category: 'story',
    description: 'Wind-swept cliff beneath the stars where Kael must decide the future.',
    x: -26,
    z: -84,
    radius: 13,
    lockedUntilMission: 'story_echo_vault',
    color: '#38bdf8',
  },
];

// Deterministic shared heightmap so physics, buildings, trees, water, and NPCs agree perfectly.
export function getTerrainHeight(x: number, z: number): number {
  // River channel runs gently along z = -28 + sin(x * 0.045) * 6, widens into Mirror Lake around (32, -38)
  const riverCenterZ = -28 + Math.sin(x * 0.045) * 5.5;
  const distToRiver = Math.abs(z - riverCenterZ);
  const lakeDist = Math.hypot(x - 32, z + 38);

  // Keep central city, village, arcade, lab flat for crisp architecture
  const flatCity = Math.max(0, 1 - Math.hypot(x, z - 8) / 40);
  const flatVillage = Math.max(0, 1 - Math.hypot(x + 50, z - 38) / 26);
  const flatLab = Math.max(0, 1 - Math.hypot(x - 62, z + 18) / 24);
  const flatStation = Math.max(0, 1 - Math.hypot(x + 14, z - 66) / 20);
  const flatBridge = Math.abs(x) < 6 && Math.abs(z + 28) < 16 ? 1 : 0;

  let h =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 2.2 +
    Math.sin((x + z) * 0.018) * 1.4;

  // Northern mountain ridge around z < -62
  if (z < -58) {
    const t = Math.min(1, (-58 - z) / 46);
    h += t * t * 11.5;
    // Slight plateau for Echo Vault (6, -86) and Memory Overlook (-26, -84) and Iron Ridge (48, -74)
    const vaultFlat = Math.max(0, 1 - Math.hypot(x - 6, z + 86) / 16);
    const overlookFlat = Math.max(0, 1 - Math.hypot(x + 26, z + 84) / 16);
    const ridgeFlat = Math.max(0, 1 - Math.hypot(x - 48, z + 74) / 16);
    h = h * (1 - vaultFlat * 0.55) + 5.2 * (vaultFlat * 0.55);
    h = h * (1 - overlookFlat * 0.5) + 6.2 * (overlookFlat * 0.5);
    h = h * (1 - ridgeFlat * 0.55) + 7.2 * (ridgeFlat * 0.55);
  }

  // Outer perimeter mountain bowl so the world feels naturally framed
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 104) {
    const t = Math.min(1, (edgeDist - 104) / 28);
    h += t * t * 22;
  }

  // Flatten key settlements
  const flatMask = Math.min(1, Math.max(flatCity, flatVillage, flatLab, flatStation));
  h *= 1 - flatMask * 0.92;

  // Carve river & Mirror Lake bed slightly below water level (-1.15)
  if (flatBridge < 0.5) {
    if (distToRiver < 8.5) {
      const t = 1 - distToRiver / 8.5;
      h = Math.min(h, 0.2 - t * t * 2.4);
    }
    if (lakeDist < 20) {
      const t = 1 - lakeDist / 20;
      h = Math.min(h, 0.1 - t * t * 2.8);
    }
  } else {
    // Bridge deck height
    return 1.35;
  }

  return h;
}

export const WATER_LEVEL = -0.9;
