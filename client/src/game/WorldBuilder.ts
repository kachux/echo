import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL, WORLD_HALF_SIZE } from '../data/worldData';
import { buildCharacterRig, animateCharacter, applyMood, type CharacterRig } from './CharacterBuilder';
import type { CharacterKey } from '../types';

export interface WorldNpc {
  id: string;
  name: string;
  characterKey?: CharacterKey;
  rig: CharacterRig;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  angle: number;
  speed: number;
  isStoryCharacter: boolean;
}

export interface MovingVehicle {
  group: THREE.Group;
  axis: 'x' | 'z';
  lane: number;
  pos: number;
  speed: number;
  limit: number;
}

export interface MovingBird {
  mesh: THREE.Group;
  cx: number;
  cz: number;
  cy: number;
  radius: number;
  angle: number;
  speed: number;
}

export interface WorldHandles {
  terrain: THREE.Mesh;
  water: THREE.Mesh;
  clouds: THREE.Group;
  stars: THREE.Points;
  missionBeacon: THREE.Group;
  npcs: WorldNpc[];
  vehicles: MovingVehicle[];
  birds: MovingBird[];
  vaultDoorGlow: THREE.Mesh;
  signalRings: THREE.Mesh[];
  lampLights: THREE.Mesh[];
  updateWorld: (dt: number, elapsed: number, timeOfDay: number) => void;
  setMissionBeacon: (x: number, z: number, visible: boolean) => void;
}

export function buildWorld(scene: THREE.Scene): WorldHandles {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // --- 1. Vertex-colored Terrain ---
  const size = WORLD_HALF_SIZE * 2;
  const segs = 112;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = getTerrainHeight(x, z);
    pos.setY(i, h);

    const inCity = Math.hypot(x, z - 4) < 34;
    const inRoad = (Math.abs(x) < 4.5 && Math.abs(z) < 72) || (Math.abs(z - 16) < 4.2 && Math.abs(x) < 62);
    const inForest = x < -25 && z < -10 && z > -68;
    const inVillage = Math.hypot(x + 50, z - 38) < 22;

    if (h < WATER_LEVEL - 0.1) {
      c.setHex(0x16384d); // riverbed
    } else if (h < WATER_LEVEL + 0.45) {
      c.setHex(0x475569); // rocky shoreline
    } else if (inRoad) {
      c.setHex(0x1e2536); // modern dark asphalt
    } else if (inCity) {
      c.setHex(0x1f2b42); // sleek plaza stone
    } else if (h > 10.5) {
      c.setHex(0x64748b); // high mountain stone
    } else if (h > 5.0) {
      c.setHex(0x334155); // ridge slate
    } else if (inForest) {
      c.setHex(0x16382b); // deep moss green
    } else if (inVillage) {
      c.setHex(0x284534); // cozy village grass
    } else {
      c.setHex(0x1d3530); // valley meadow
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.06,
      flatShading: true,
    })
  );
  terrain.receiveShadow = true;
  worldGroup.add(terrain);

  // --- 2. Animated River & Mirror Lake Water ---
  const waterGeo = new THREE.PlaneGeometry(size, 64, 48, 20);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x072d4a,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.82,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(0, WATER_LEVEL, -34);
  worldGroup.add(water);

  // --- 3. Sky Clouds & Twinkling Stars ---
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.24 });
  for (let i = 0; i < 20; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(8 + Math.random() * 6, 2.2, 5 + Math.random() * 4), cloudMat);
      m.position.set((p - 1) * 4.5, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2.5);
      cg.add(m);
    }
    cg.position.set((Math.random() - 0.5) * 220, 42 + Math.random() * 16, (Math.random() - 0.5) * 220);
    clouds.add(cg);
  }
  worldGroup.add(clouds);

  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 185;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = 20 + r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.9, transparent: true, opacity: 0.75 })
  );
  worldGroup.add(stars);

  // --- Helper: City Tower with Glowing Windows ---
  const lampLights: THREE.Mesh[] = [];
  const createWindowTex = (accent: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 64, 128);
    for (let y = 6; y < 124; y += 12) {
      for (let x = 6; x < 58; x += 12) {
        const lit = Math.random() > 0.36;
        ctx.fillStyle = lit ? (Math.random() > 0.8 ? accent : '#dbeafe') : '#1e293b';
        ctx.fillRect(x, y, 7, 7);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const bTexBlue = createWindowTex('#38bdf8');
  const bTexPurple = createWindowTex('#c084fc');
  const bTexWarm = createWindowTex('#fde68a');

  const addTower = (x: number, z: number, w: number, h: number, d: number, tex: THREE.CanvasTexture, neonColor: number) => {
    const y = getTerrainHeight(x, z);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.55,
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    worldGroup.add(m);

    // Rooftop neon trim
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3),
      new THREE.MeshBasicMaterial({ color: neonColor })
    );
    trim.position.set(x, y + h + 0.15, z);
    worldGroup.add(trim);
    lampLights.push(trim);
  };

  // --- 4. Modern City (Meridian Plaza & Skyline) ---
  addTower(-28, 2, 10, 26, 9, bTexBlue, 0x38bdf8);
  addTower(-30, -14, 8, 20, 8, bTexPurple, 0xa855f7);
  addTower(14, -10, 9, 22, 9, bTexBlue, 0x38bdf8);
  addTower(28, -10, 10, 16, 8, bTexWarm, 0xfbbf24);
  addTower(-14, 34, 8, 18, 8, bTexBlue, 0x38bdf8);
  addTower(14, 32, 9, 15, 8, bTexPurple, 0xc084fc);
  addTower(30, 28, 11, 20, 9, bTexBlue, 0x22d3ee);

  // Meridian Plaza Central Monument Ring
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 9.2, 0.35, 32),
    new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.4, metalness: 0.5 })
  );
  plazaBase.position.set(0, getTerrainHeight(0, 18) + 0.1, 18);
  plazaBase.receiveShadow = true;
  worldGroup.add(plazaBase);

  const plazaRing = new THREE.Mesh(
    new THREE.TorusGeometry(6.8, 0.18, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  plazaRing.rotation.x = Math.PI / 2;
  plazaRing.position.set(0, getTerrainHeight(0, 18) + 0.38, 18);
  worldGroup.add(plazaRing);

  // Meridian Signal Tower (-18, -10) — First Story Objective!
  const signalRings: THREE.Mesh[] = [];
  const towerY = getTerrainHeight(-18, -10);
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 3.2, 28, 8),
    new THREE.MeshStandardMaterial({ color: 0x111b30, roughness: 0.28, metalness: 0.72 })
  );
  spire.position.set(-18, towerY + 14, -10);
  spire.castShadow = true;
  worldGroup.add(spire);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(2.6 + i * 0.9, 0.16, 10, 32),
      new THREE.MeshBasicMaterial({ color: i === 1 ? 0x818cf8 : 0x38bdf8 })
    );
    r.rotation.x = Math.PI / 2;
    r.position.set(-18, towerY + 11 + i * 5.2, -10);
    worldGroup.add(r);
    signalRings.push(r);
  }

  // --- 5. Shopping Arcade (24, 6) ---
  const awningColors = [0xe879f9, 0x38bdf8, 0xfbbf24, 0x34d399];
  for (let i = 0; i < 4; i++) {
    const sx = 20 + i * 5.5;
    const sz = 6;
    const sy = getTerrainHeight(sx, sz);
    const shop = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 5.2, 7),
      new THREE.MeshStandardMaterial({ color: 0x18233a, roughness: 0.45, metalness: 0.3 })
    );
    shop.position.set(sx, sy + 2.6, sz);
    shop.castShadow = true;
    worldGroup.add(shop);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.7, 0.28),
      new THREE.MeshBasicMaterial({ color: awningColors[i] })
    );
    sign.position.set(sx, sy + 4.3, sz + 3.6);
    worldGroup.add(sign);
    lampLights.push(sign);
  }

  // --- 6. Harbor Village & Kael's Home (-48, 34) ---
  const addHouse = (x: number, z: number, roofColor: number, isKael = false) => {
    const y = getTerrainHeight(x, z);
    const hg = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(isKael ? 8.5 : 6.4, isKael ? 4.4 : 3.6, isKael ? 7.2 : 5.6),
      new THREE.MeshStandardMaterial({ color: isKael ? 0x2a364e : 0x334155, roughness: 0.75 })
    );
    walls.position.y = isKael ? 2.2 : 1.8;
    walls.castShadow = true;
    walls.receiveShadow = true;
    hg.add(walls);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(isKael ? 6.4 : 4.8, isKael ? 3.2 : 2.6, 4),
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.65 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = isKael ? 5.8 : 4.8;
    roof.castShadow = true;
    hg.add(roof);

    // Warm glowing front windows
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.2, 0.14),
      new THREE.MeshBasicMaterial({ color: isKael ? 0x7dd3fc : 0xfde68a })
    );
    win.position.set(0, 1.9, (isKael ? 3.6 : 2.8) + 0.08);
    hg.add(win);
    lampLights.push(win);

    hg.position.set(x, y, z);
    worldGroup.add(hg);
  };

  addHouse(-54, 42, 0x0ea5e9, true); // Kael's Home
  addHouse(-40, 32, 0x475569);
  addHouse(-46, 22, 0x3b4d63);
  addHouse(-60, 26, 0x52463a);
  addHouse(-38, 46, 0x334155);

  // --- 7. Abandoned Transit Station (-14, 66) ---
  const stY = getTerrainHeight(-14, 66);
  const stPlatform = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.8, 9),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
  );
  stPlatform.position.set(-14, stY + 0.4, 66);
  worldGroup.add(stPlatform);
  const stRoof = new THREE.Mesh(
    new THREE.BoxGeometry(17, 0.5, 7),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 })
  );
  stRoof.position.set(-14, stY + 5.2, 66);
  stRoof.castShadow = true;
  worldGroup.add(stRoof);
  [-21, -14, -7].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 0.6), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    pillar.position.set(px, stY + 2.6, 66);
    worldGroup.add(pillar);
  });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  lantern.position.set(-14, stY + 2.2, 63.5);
  worldGroup.add(lantern);

  // --- 8. Abandoned Research Facility (62, -18) ---
  const labY = getTerrainHeight(62, -18);
  const labMain = new THREE.Mesh(
    new THREE.BoxGeometry(18, 7.5, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e2436, roughness: 0.78, metalness: 0.3 })
  );
  labMain.position.set(62, labY + 3.75, -18);
  labMain.castShadow = true;
  worldGroup.add(labMain);
  const labDome = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2e1f47, roughness: 0.4, metalness: 0.6 })
  );
  labDome.position.set(62, labY + 7.5, -18);
  worldGroup.add(labDome);
  const labGlow = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 3.8, 0.4),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 })
  );
  labGlow.position.set(62, labY + 2.1, -10.9);
  worldGroup.add(labGlow);

  // --- 9. Silver Bridge (0, -28) ---
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.65, 30),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.4 })
  );
  bridgeDeck.position.set(0, 1.35, -28);
  bridgeDeck.receiveShadow = true;
  bridgeDeck.castShadow = true;
  worldGroup.add(bridgeDeck);
  [-12, 12].forEach((dz) => {
    [-4.3, 4.3].forEach((dx) => {
      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 10.5, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.28 })
      );
      pylon.position.set(dx, 6.2, -28 + dz);
      pylon.castShadow = true;
      worldGroup.add(pylon);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      cap.position.set(dx, 11.7, -28 + dz);
      worldGroup.add(cap);
      lampLights.push(cap);
    });
  });

  // --- 10. Mountain Story Landmarks (Iron Ridge, Echo Vault, Memory Overlook) ---
  // Iron Ridge Watchtower (48, -74)
  const ridgeY = getTerrainHeight(48, -74);
  const watchtower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 3.0, 12, 6),
    new THREE.MeshStandardMaterial({ color: 0x2c3446, roughness: 0.65, metalness: 0.4 })
  );
  watchtower.position.set(48, ridgeY + 6, -74);
  watchtower.castShadow = true;
  worldGroup.add(watchtower);
  const ridgeLight = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  ridgeLight.position.set(48, ridgeY + 12.8, -74);
  worldGroup.add(ridgeLight);

  // Hidden Echo Vault (6, -86)
  const vaultY = getTerrainHeight(6, -86);
  const vaultFrame = new THREE.Mesh(
    new THREE.BoxGeometry(10, 8.5, 4.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 })
  );
  vaultFrame.position.set(6, vaultY + 4.2, -88);
  vaultFrame.castShadow = true;
  worldGroup.add(vaultFrame);
  const vaultDoorGlow = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  vaultDoorGlow.position.set(6, vaultY + 3.8, -85.6);
  worldGroup.add(vaultDoorGlow);

  // Memory Overlook Monument (-26, -84)
  const overY = getTerrainHeight(-26, -84);
  const overRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.5, 0.35, 12, 36),
    new THREE.MeshBasicMaterial({ color: 0x818cf8 })
  );
  overRing.position.set(-26, overY + 4.6, -86);
  worldGroup.add(overRing);

  // --- 11. Lyra's Grove Stone Circle (-64, -44) ---
  const groveY = getTerrainHeight(-64, -44);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.8 + (i % 2) * 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
    );
    stone.position.set(-64 + Math.cos(ang) * 5.8, groveY + 1.4, -44 + Math.sin(ang) * 5.8);
    stone.rotation.y = ang;
    stone.castShadow = true;
    worldGroup.add(stone);
  }
  const emeraldCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  emeraldCore.position.set(-64, groveY + 2.1, -44);
  worldGroup.add(emeraldCore);

  // --- 12. Whisper Forest & Scattered Trees (Instanced-friendly simple geometry) ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2d20, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x164e3d, roughness: 0.8, flatShading: true });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x1f6448, roughness: 0.8, flatShading: true });

  const addTree = (x: number, z: number, scale = 1, pine = true) => {
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.3) return;
    const tg = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.34 * scale, 2.8 * scale, 6), trunkMat);
    trunk.position.y = 1.4 * scale;
    trunk.castShadow = true;
    tg.add(trunk);

    if (pine) {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.8 * scale, 6), pineMat);
      c1.position.y = 3.8 * scale;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.25 * scale, 3.0 * scale, 6), pineMat);
      c2.position.y = 5.4 * scale;
      tg.add(c1, c2);
    } else {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * scale, 0), oakMat);
      crown.position.y = 3.8 * scale;
      crown.castShadow = true;
      tg.add(crown);
    }
    tg.position.set(x, y, z);
    worldGroup.add(tg);
  };

  for (let i = 0; i < 110; i++) {
    // Cluster most trees in Whisper Forest & edges, some around village
    const inForest = i < 65;
    const x = inForest ? -95 + Math.random() * 68 : (Math.random() - 0.5) * 195;
    const z = inForest ? -68 + Math.random() * 56 : (Math.random() - 0.5) * 195;
    if (Math.hypot(x, z - 10) < 35) continue; // keep city clear
    if (Math.hypot(x + 64, z + 44) < 8.5) continue; // keep Lyra's grove clear
    if (Math.hypot(x + 54, z - 42) < 9.5) continue; // keep Kael's home clear
    if (Math.hypot(x - 62, z + 18) < 15) continue; // keep lab clear
    if (Math.abs(x) < 6 && Math.abs(z) < 75) continue; // keep main road clear
    addTree(x, z, 0.8 + Math.random() * 0.7, Math.random() > 0.35);
  }

  // Street lamps along Meridian Plaza avenue
  for (let z = -6; z <= 46; z += 14) {
    [-5.5, 5.5].forEach((x) => {
      const y = getTerrainHeight(x, z);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 4.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 })
      );
      pole.position.set(x, y + 2.3, z);
      worldGroup.add(pole);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
      bulb.position.set(x, y + 4.65, z);
      worldGroup.add(bulb);
      lampLights.push(bulb);
    });
  }

  // --- 13. Moving 2026 Electric Hover-Cars ---
  const vehicles: MovingVehicle[] = [];
  const carColors = [0x38bdf8, 0xf8fafc, 0xa855f7, 0xf59e0b, 0x34d399];
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.7, 3.8),
      new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.25, metalness: 0.7 })
    );
    chassis.position.y = 0.65;
    cg.add(chassis);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.55, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 })
    );
    cabin.position.set(0, 1.22, -0.1);
    cg.add(cabin);
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    headlight.position.set(0, 0.68, 1.92);
    cg.add(headlight);
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.12), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    taillight.position.set(0, 0.68, -1.92);
    cg.add(taillight);

    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir = i % 4 < 2 ? 1 : -1;
    const lane = axis === 'x' ? 16 + (dir > 0 ? 1.8 : -1.8) : dir > 0 ? 2.1 : -2.1;
    if (axis === 'x') cg.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    else cg.rotation.y = dir > 0 ? 0 : Math.PI;

    worldGroup.add(cg);
    vehicles.push({
      group: cg,
      axis,
      lane,
      pos: (i - 2.5) * 18,
      speed: dir * (7 + Math.random() * 4),
      limit: axis === 'x' ? 56 : 52,
    });
  }

  // --- 14. Circling Birds & Forest Wildlife ---
  const birds: MovingBird[] = [];
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), wingMat);
    lw.position.x = -0.45;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), wingMat);
    rw.position.x = 0.45;
    bg.add(lw, rw);
    worldGroup.add(bg);
    birds.push({
      mesh: bg,
      cx: (Math.random() - 0.5) * 60,
      cz: -20 + (Math.random() - 0.5) * 60,
      cy: 16 + Math.random() * 14,
      radius: 14 + Math.random() * 18,
      angle: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.28,
    });
  }

  // --- 15. Story Characters & Ambient Living NPCs ---
  const npcs: WorldNpc[] = [];
  const addStoryNpc = (id: string, name: string, key: CharacterKey, x: number, z: number, mood: 'neutral' | 'mysterious' | 'determined' | 'happy') => {
    const rig = buildCharacterRig(key, { label: name });
    applyMood(rig, mood);
    const y = getTerrainHeight(x, z);
    rig.root.position.set(x, y, z);
    worldGroup.add(rig.root);
    npcs.push({ id, name, characterKey: key, rig, homeX: x, homeZ: z, patrolRadius: 1.5, angle: 0, speed: 0.2, isStoryCharacter: true });
  };

  addStoryNpc('npc_lyra', 'Lyra Elwyn', 'lyra', -64, -42, 'neutral');
  addStoryNpc('npc_darius', 'Darius Thorne', 'darius', 2.2, -26, 'determined');
  addStoryNpc('npc_nox', 'Nox Valerian', 'nox', 60, -10, 'mysterious');
  addStoryNpc('npc_ragnar', 'Ragnar Voss', 'ragnar', 46, -71, 'neutral');

  const citizenColors = [0x3b82f6, 0x10b981, 0xf59e0b, 0x6366f1, 0xec4899, 0x64748b];
  const citizenCoords: Array<[string, number, number]> = [
    ['Citizen Maya', 8, 18],
    ['Citizen Ren', -9, 14],
    ['Merchant Eli', 24, 11],
    ['Elder Mira', -48, 36],
    ['Runner Jo', -42, 30],
    ['Student Kai', 10, 4],
  ];
  citizenCoords.forEach(([name, x, z], i) => {
    const rig = buildCharacterRig('npc', { label: name, customOutfit: citizenColors[i % citizenColors.length] });
    rig.root.position.set(x, getTerrainHeight(x, z), z);
    worldGroup.add(rig.root);
    npcs.push({
      id: `citizen_${i}`,
      name,
      rig,
      homeX: x,
      homeZ: z,
      patrolRadius: 3.5 + (i % 3),
      angle: i * 1.1,
      speed: 0.45 + Math.random() * 0.25,
      isStoryCharacter: false,
    });
  });

  // --- 16. Mission Objective Beacon ---
  const missionBeacon = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.9, 28, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 14;
  missionBeacon.add(beam);
  const bRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.16, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  bRing.rotation.x = Math.PI / 2;
  bRing.position.y = 0.3;
  missionBeacon.add(bRing);
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.8, 0),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  diamond.position.y = 3.2;
  missionBeacon.add(diamond);
  worldGroup.add(missionBeacon);

  const setMissionBeacon = (x: number, z: number, visible: boolean) => {
    missionBeacon.visible = visible;
    if (visible) {
      missionBeacon.position.set(x, getTerrainHeight(x, z), z);
    }
  };

  const updateWorld = (dt: number, elapsed: number, timeOfDay: number) => {
    // Animate river shimmer
    water.position.y = WATER_LEVEL + Math.sin(elapsed * 1.1) * 0.08;
    // Rotate signal tower rings
    signalRings.forEach((r, idx) => {
      r.rotation.z = elapsed * (idx % 2 === 0 ? 0.6 : -0.8);
      r.position.y = towerY + 11 + idx * 5.2 + Math.sin(elapsed * 2 + idx) * 0.35;
    });
    // Pulse Emerald Grove crystal & Echo Vault door
    emeraldCore.rotation.y = elapsed * 1.2;
    emeraldCore.position.y = groveY + 2.2 + Math.sin(elapsed * 2.2) * 0.35;
    vaultDoorGlow.rotation.z = elapsed * 0.4;
    overRing.rotation.y = elapsed * 0.3;

    // Beacon pulse
    if (missionBeacon.visible) {
      diamond.rotation.y = elapsed * 2.4;
      diamond.position.y = 3.2 + Math.sin(elapsed * 3.1) * 0.5;
      bRing.scale.setScalar(1 + Math.sin(elapsed * 3.4) * 0.14);
    }

    // Drift clouds gently
    clouds.position.x = Math.sin(elapsed * 0.025) * 28;

    // Night star fade
    const isNight = timeOfDay < 6.2 || timeOfDay > 18.2;
    (stars.material as THREE.PointsMaterial).opacity = isNight ? 0.85 : 0.08;

    // Vehicles
    for (const v of vehicles) {
      v.pos += v.speed * dt;
      if (v.pos > v.limit) v.pos = -v.limit;
      if (v.pos < -v.limit) v.pos = v.limit;
      const vx = v.axis === 'x' ? v.pos : v.lane;
      const vz = v.axis === 'z' ? v.pos : v.lane;
      v.group.position.set(vx, getTerrainHeight(vx, vz) + 0.05, vz);
    }

    // Birds
    for (const b of birds) {
      b.angle += b.speed * dt;
      b.mesh.position.set(
        b.cx + Math.cos(b.angle) * b.radius,
        b.cy + Math.sin(elapsed * 2 + b.angle) * 0.9,
        b.cz + Math.sin(b.angle) * b.radius
      );
      b.mesh.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 10 + b.angle) * 0.48;
      b.mesh.children[0].rotation.z = flap;
      b.mesh.children[1].rotation.z = -flap;
    }

    // NPCs
    for (const npc of npcs) {
      if (npc.isStoryCharacter) {
        animateCharacter(npc.rig, 'idle', elapsed + npc.angle, dt);
      } else {
        npc.angle += npc.speed * dt * 0.35;
        const nx = npc.homeX + Math.cos(npc.angle) * npc.patrolRadius;
        const nz = npc.homeZ + Math.sin(npc.angle) * npc.patrolRadius;
        npc.rig.root.position.set(nx, getTerrainHeight(nx, nz), nz);
        npc.rig.root.rotation.y = -npc.angle;
        animateCharacter(npc.rig, 'walk', elapsed + npc.angle, dt);
      }
    }
  };

  return {
    terrain,
    water,
    clouds,
    stars,
    missionBeacon,
    npcs,
    vehicles,
    birds,
    vaultDoorGlow,
    signalRings,
    lampLights,
    updateWorld,
    setMissionBeacon,
  };
}
