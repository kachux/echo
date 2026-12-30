import * as THREE from 'three';
import { getTerrainHeight, ROAD_WIDTH, WATER_LEVEL, WORLD_HALF_SIZE } from '../data/worldData';
import { createAsphaltTexture, createMarbleTexture, createTerrainDetailTexture } from './ProceduralTextures';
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
  wheels: THREE.Mesh[];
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
  skyUniforms: { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color } };
  updateWorld: (dt: number, elapsed: number, timeOfDay: number) => void;
  setMissionBeacon: (x: number, z: number, visible: boolean) => void;
}

// Reusable sleek 2026 decorated traffic car builder
function buildDecoratedTrafficCar(colorHex: number): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.2, metalness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.14, metalness: 0.9 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const neonMat = new THREE.MeshBasicMaterial({ color: colorHex });

  // Lower sculpted body
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.56, 4.7), bodyMat);
  base.position.y = 0.62;
  base.castShadow = true;
  g.add(base);

  // Racing center stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.59, 4.74), stripeMat);
  stripe.position.y = 0.63;
  g.add(stripe);

  // Aerodynamic cabin glass
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.58, 2.3), darkMat);
  cabin.position.set(0, 1.16, -0.2);
  g.add(cabin);

  // Sleek Rear GT Spoiler Wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.45), darkMat);
  wing.position.set(0, 1.28, -2.12);
  g.add(wing);
  [-0.78, 0.78].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.22), darkMat);
    strut.position.set(sx, 1.08, -2.1);
    g.add(strut);
  });

  // Neon Underglow Strip
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 4.1), neonMat);
  underglow.rotation.x = Math.PI / 2;
  underglow.position.y = 0.14;
  g.add(underglow);

  // Full-width LED Headlight & Taillight Bars
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  head.position.set(0, 0.66, 2.36);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  tail.position.set(0, 0.68, -2.36);
  g.add(head, tail);

  // Dual Glowing Exhaust Pipes
  [-0.52, 0.52].forEach((ex) => {
    const exPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    exPipe.rotation.x = Math.PI / 2;
    exPipe.position.set(ex, 0.42, -2.4);
    g.add(exPipe);
  });

  // Alloy Wheels
  const wheels: THREE.Mesh[] = [];
  const tireGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.32, 12);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.35, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  [[-1.12, 1.48], [1.12, 1.48], [-1.12, -1.48], [1.12, -1.48]].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, 0.39, wz);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    g.add(tire);
    wheels.push(tire);
  });

  return { group: g, wheels };
}

export function buildWorld(scene: THREE.Scene): WorldHandles {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // --- 0. Atmospheric Gradient Sky Dome Shader (huge graphics leap!) ---
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x0b1f48) },
    uHorizon: { value: new THREE.Color(0x3a6fa8) },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(760, 28, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.35 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  worldGroup.add(skyDome);

  // --- 1. Heaven-Level Textured 840x840 Terrain ---
  const size = WORLD_HALF_SIZE * 2;
  const segs = 148;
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

    const inCity = Math.hypot(x, z - 8) < 68;
    const inForest = x < -45 && z < -20 && z > -136;
    const inVillage = Math.hypot(x + 102, z - 74) < 42;

    if (h < WATER_LEVEL - 0.15) {
      c.setHex(0x0c3c5a);
    } else if (h < WATER_LEVEL + 0.55) {
      c.setHex(0x3f546d);
    } else if (inCity) {
      c.setHex(0x162440);
    } else if (h > 18) {
      c.setHex(0xdbeafe); // ethereal snow-kissed peaks
    } else if (h > 10) {
      c.setHex(0x475569);
    } else if (inForest) {
      c.setHex(0x134232);
    } else if (inVillage) {
      c.setHex(0x1e4a38);
    } else {
      c.setHex(0x173a34);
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
      map: createTerrainDetailTexture(),
      roughness: 0.86,
      metalness: 0.06,
      flatShading: true,
    })
  );
  terrain.receiveShadow = true;
  worldGroup.add(terrain);

  // --- 2. Grand Wide Textured Multi-Lane Highways (16m wide!) ---
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: createAsphaltTexture(),
    roughness: 0.58,
    metalness: 0.25,
  });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
  const curbGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const buildHighway = (length: number, axis: 'x' | 'z', centerX: number, centerZ: number) => {
    const hg = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(axis === 'x' ? length : ROAD_WIDTH, 0.16, axis === 'z' ? length : ROAD_WIDTH),
      roadMat
    );
    deck.receiveShadow = true;
    hg.add(deck);

    // Double yellow center divider lines
    [-0.22, 0.22].forEach((offset) => {
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? length : 0.16, 0.18, axis === 'z' ? length : 0.16),
        yellowLineMat
      );
      if (axis === 'x') line.position.z = offset;
      else line.position.x = offset;
      hg.add(line);
    });

    // White dashed lane lines (4 lanes total!)
    const step = 10;
    for (let p = -length / 2 + 6; p < length / 2 - 4; p += step) {
      [-ROAD_WIDTH * 0.25, ROAD_WIDTH * 0.25].forEach((laneOff) => {
        const dash = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? 4.2 : 0.16, 0.18, axis === 'z' ? 4.2 : 0.16),
          whiteLineMat
        );
        if (axis === 'x') dash.position.set(p, 0, laneOff);
        else dash.position.set(laneOff, 0, p);
        hg.add(dash);
      });
    }

    // Glowing electric-blue road curbs on both sides!
    [-ROAD_WIDTH / 2 - 0.3, ROAD_WIDTH / 2 + 0.3].forEach((side) => {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? length : 0.55, 0.28, axis === 'z' ? length : 0.55),
        curbGlowMat
      );
      if (axis === 'x') curb.position.set(0, 0.06, side);
      else curb.position.set(side, 0.06, 0);
      hg.add(curb);
    });

    hg.position.set(centerX, 0.08, centerZ);
    worldGroup.add(hg);
  };

  buildHighway(288, 'z', 0, -4);    // Grand North-South Highway
  buildHighway(280, 'x', 0, 24);    // Grand East-West Boulevard

  // Glowing Highway Streetlamps lining both boulevards for AAA night/sunset ambiance
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7, roughness: 0.35 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
  for (let p = -110; p <= 110; p += 44) {
    if (Math.abs(p - 24) < 16) continue;
    [-9.8, 9.8].forEach((side) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 8.2, 6), poleMat);
      pole.position.set(side, 4.1, p);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.45), bulbMat);
      bulb.position.set(side > 0 ? side - 0.55 : side + 0.55, 8.2, p);
      worldGroup.add(pole, bulb);
    });
  }

  // Overhead Neon Highway Arches (Heaven-level cyberpunk-celestial framing!)
  const archPositions: Array<[number, number, boolean]> = [
    [0, 62, true],
    [0, -14, true],
    [0, -108, true],
    [-58, 24, false],
    [58, 24, false],
  ];
  archPositions.forEach(([ax, az, acrossX], i) => {
    const ag = new THREE.Group();
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(ROAD_WIDTH * 0.58, 0.38, 10, 32, Math.PI),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xa855f7 })
    );
    ag.add(arch);
    ag.position.set(ax, 0.1, az);
    if (!acrossX) ag.rotation.y = Math.PI / 2;
    worldGroup.add(ag);
  });

  // --- 3. Celestial Floating Sky Halo Rings above Meridian Plaza (Heaven Level!) ---
  const celestialRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const hr = new THREE.Mesh(
      new THREE.TorusGeometry(34 + i * 16, 0.45, 12, 72),
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0x7dd3fc : i === 1 ? 0xc084fc : 0xfde68a,
        transparent: true,
        opacity: 0.42 - i * 0.08,
      })
    );
    hr.rotation.x = Math.PI / 2 + (i - 1) * 0.14;
    hr.position.set(0, 68 + i * 11, -18);
    worldGroup.add(hr);
    celestialRings.push(hr);
  }

  // --- 4. Radiant Reflective River & Mirror Lake ---
  const waterGeo = new THREE.PlaneGeometry(size, 130, 56, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.72,
      roughness: 0.08,
      metalness: 0.45,
      transparent: true,
      opacity: 0.85,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    })
  );
  water.position.set(0, WATER_LEVEL, -64);
  worldGroup.add(water);

  // --- 5. Ethereal Clouds & Starfield ---
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22 });
  for (let i = 0; i < 34; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(16 + Math.random() * 14, 2.8, 10 + Math.random() * 8), cloudMat);
      m.position.set((p - 1) * 8, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 4);
      cg.add(m);
    }
    cg.position.set((Math.random() - 0.5) * 440, 76 + Math.random() * 26, (Math.random() - 0.5) * 440);
    clouds.add(cg);
  }
  worldGroup.add(clouds);

  const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.46;
    const r = 520;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = 35 + r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.35, transparent: true, opacity: 0.85 })
  );
  worldGroup.add(stars);

  // --- 6. Illuminated Skyscrapers & Neon Skyline ---
  const lampLights: THREE.Mesh[] = [];
  const createWindowTex = (accent: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#070e1d';
    ctx.fillRect(0, 0, 64, 128);
    for (let y = 5; y < 124; y += 11) {
      for (let x = 5; x < 58; x += 11) {
        const lit = Math.random() > 0.3;
        ctx.fillStyle = lit ? (Math.random() > 0.72 ? accent : '#e0f2fe') : '#13203b';
        ctx.fillRect(x, y, 7, 7);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const bTexBlue = createWindowTex('#38bdf8');
  const bTexPurple = createWindowTex('#c084fc');
  const bTexGold = createWindowTex('#fde68a');

  const addTower = (x: number, z: number, w: number, h: number, d: number, tex: THREE.CanvasTexture, neonColor: number) => {
    const y = getTerrainHeight(x, z);
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.22, metalness: 0.65 })
    );
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    worldGroup.add(m);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5), new THREE.MeshBasicMaterial({ color: neonColor }));
    crown.position.set(x, y + h + 0.2, z);
    worldGroup.add(crown);
    lampLights.push(crown);
  };

  addTower(-52, -4, 14, 48, 12, bTexBlue, 0x38bdf8);
  addTower(-58, -32, 12, 38, 12, bTexPurple, 0xa855f7);
  addTower(32, -18, 14, 44, 12, bTexBlue, 0x22d3ee);
  addTower(58, -24, 15, 34, 12, bTexGold, 0xfbbf24);
  addTower(-32, 58, 13, 32, 12, bTexBlue, 0x38bdf8);
  addTower(32, 58, 14, 30, 12, bTexPurple, 0xc084fc);
  addTower(64, 56, 15, 40, 13, bTexBlue, 0x38bdf8);
  addTower(-64, 52, 13, 28, 12, bTexGold, 0xfde68a);

  // Meridian Plaza Celestial Medallion
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(12.5, 13.5, 0.4, 40),
    new THREE.MeshStandardMaterial({ color: 0x101c34, roughness: 0.3, metalness: 0.6 })
  );
  plazaBase.position.set(0, 0.14, 24);
  worldGroup.add(plazaBase);
  const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.25, 12, 64), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  plazaRing.rotation.x = Math.PI / 2;
  plazaRing.position.set(0, 0.42, 24);
  worldGroup.add(plazaRing);

  // Signal Tower (-34, -16)
  const signalRings: THREE.Mesh[] = [];
  const towerY = getTerrainHeight(-34, -16);
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 4.6, 44, 8),
    new THREE.MeshStandardMaterial({ color: 0x0f1a30, roughness: 0.22, metalness: 0.8 })
  );
  spire.position.set(-34, towerY + 22, -16);
  worldGroup.add(spire);
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(3.8 + i * 1.3, 0.24, 10, 40),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xc084fc })
    );
    r.rotation.x = Math.PI / 2;
    r.position.set(-34, towerY + 14 + i * 7.5, -16);
    worldGroup.add(r);
    signalRings.push(r);
  }

  // Neon Shopping Arcade (48, 14)
  const awningColors = [0xe879f9, 0x38bdf8, 0xfbbf24, 0x34d399];
  for (let i = 0; i < 4; i++) {
    const sx = 34 + i * 9.5;
    const sz = 10;
    const sy = getTerrainHeight(sx, sz);
    const shop = new THREE.Mesh(new THREE.BoxGeometry(7.8, 7.6, 10), new THREE.MeshStandardMaterial({ color: 0x16223a, roughness: 0.35, metalness: 0.4 }));
    shop.position.set(sx, sy + 3.8, sz);
    worldGroup.add(shop);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.9, 0.35), new THREE.MeshBasicMaterial({ color: awningColors[i] }));
    sign.position.set(sx, sy + 6.4, sz + 5.2);
    worldGroup.add(sign);
  }

  // Harbor Village & Kael's Home (-96, 68)
  const addHouse = (x: number, z: number, roofColor: number, isKael = false) => {
    const y = getTerrainHeight(x, z);
    const hg = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(isKael ? 12 : 9, isKael ? 6 : 5, isKael ? 10 : 8),
      new THREE.MeshStandardMaterial({ color: isKael ? 0x263550 : 0x334155, roughness: 0.7 })
    );
    walls.position.y = isKael ? 3 : 2.5;
    hg.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(isKael ? 8.8 : 6.6, isKael ? 4.2 : 3.4, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.6 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = isKael ? 7.8 : 6.5;
    hg.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 0.2), new THREE.MeshBasicMaterial({ color: isKael ? 0x7dd3fc : 0xfde68a }));
    win.position.set(0, 2.8, (isKael ? 5 : 4) + 0.12);
    hg.add(win);
    hg.position.set(x, y, z);
    worldGroup.add(hg);
  };
  // --- KAEL'S GIANT ENTERABLE 2-STORY MODERN GLASS MANSION (-112, 84) ---
  {
    const hx = -112;
    const hz = 84;
    const hy = getTerrainHeight(hx, hz);
    const villa = new THREE.Group();
    villa.position.set(hx, hy, hz);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e2c48, roughness: 0.48, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.65 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.34 });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createMarbleTexture(),
      roughness: 0.22,
      metalness: 0.42,
    });
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const warmGlow = new THREE.MeshBasicMaterial({ color: 0xfde68a });

    // Grand marble floor slab (26m x 24m)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(27, 0.36, 25), floorMat);
    floor.position.y = 0.14;
    floor.receiveShadow = true;
    villa.add(floor);

    // Exterior paved driveway leading East to parked personal Neon Pulse Coupe (-87, 84)
    const driveway = new THREE.Mesh(new THREE.BoxGeometry(19, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x192234, roughness: 0.6 }));
    driveway.position.set(22, 0.08, 0);
    villa.add(driveway);
    [-5.8, 5.8].forEach((dz) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(19, 0.24, 0.35), cyanGlow);
      strip.position.set(22, 0.1, dz);
      villa.add(strip);
    });

    // Segmented Perimeter Walls (matches MANSION_WALL_COLLIDERS; East doorway z=-3.4..+3.4 is OPEN!)
    const hWall = 6.2;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.0, hWall, 24.4), wallMat);
    backWall.position.set(-13, hWall / 2, 0);
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(26, hWall, 1.0), wallMat);
    northWall.position.set(0, hWall / 2, -12);
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(26, hWall, 1.0), wallMat);
    southWall.position.set(0, hWall / 2, 12);
    const frontNorth = new THREE.Mesh(new THREE.BoxGeometry(1.0, hWall, 8.6), wallMat);
    frontNorth.position.set(13, hWall / 2, -7.7);
    const frontSouth = new THREE.Mesh(new THREE.BoxGeometry(1.0, hWall, 8.6), wallMat);
    frontSouth.position.set(13, hWall / 2, 7.7);
    villa.add(backWall, northWall, southWall, frontNorth, frontSouth);

    // Panoramic glass windows along North & South walls
    const winN = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 0.3), glassMat);
    winN.position.set(0, 3.2, -12.1);
    const winS = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 0.3), glassMat);
    winS.position.set(0, 3.2, 12.1);
    villa.add(winN, winS);

    // Grand Glowing Front Entrance Archway (OPEN doorway to walk inside!)
    [-3.5, 3.5].forEach((dz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.9), trimMat);
      col.position.set(13.2, 2.6, dz);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.0, 0.24), cyanGlow);
      glow.position.set(13.65, 2.6, dz);
      villa.add(col, glow);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 8.8), trimMat);
    lintel.position.set(13.4, 5.5, 0);
    const welcomeBar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 7.2), cyanGlow);
    welcomeBar.position.set(14.5, 5.5, 0);
    villa.add(lintel, welcomeBar);

    // Giant Second-Floor Mezzanine & Cantilevered Roof Deck with Glowing Fascia
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(30, 0.9, 28), trimMat);
    roofSlab.position.set(1.0, 6.4, 0);
    villa.add(roofSlab);
    const upperBox = new THREE.Mesh(new THREE.BoxGeometry(16, 4.4, 22), wallMat);
    upperBox.position.set(-4.5, 8.9, 0);
    const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.4, 18), glassMat);
    upperGlass.position.set(3.55, 8.9, 0);
    const topCrown = new THREE.Mesh(new THREE.BoxGeometry(18, 0.65, 24), trimMat);
    topCrown.position.set(-4.0, 11.3, 0);
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.22, 24.2), cyanGlow);
    topTrim.position.set(-4.0, 11.0, 0);
    villa.add(upperBox, upperGlass, topCrown, topTrim);

    // Warm Interior Chandelier PointLight so inside feels cozy & bright!
    const homeLight = new THREE.PointLight(0xfff1d6, 3.2, 34);
    homeLight.position.set(0, 5.2, 0);
    villa.add(homeLight);
    const lampFixture = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, 1.4), warmGlow);
    lampFixture.position.set(0, 5.8, 0);
    villa.add(lampFixture);

    // --- FURNISHED INTERIOR ---
    // 1. Luxury King Bed (world: -120, 77 => local: -8, -7)
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.6, 5.6), trimMat);
    bedFrame.position.set(-8, 0.55, -7);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.55, 5.1), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
    mattress.position.set(-8, 1.05, -7);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.6, 3.2), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.75 }));
    blanket.position.set(-8, 1.06, -5.9);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 0.45), trimMat);
    headboard.position.set(-8, 1.35, -9.8);
    [-10.4, -5.6].forEach((px) => {
      const pLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.75, 10), warmGlow);
      pLamp.position.set(px, 1.15, -9.2);
      villa.add(pLamp);
    });
    villa.add(bedFrame, mattress, blanket, headboard);

    // 2. Plush Lounge Sofa & Coffee Table (world: -115, 89 => local: -3, +5)
    const rug = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.08, 7.2), new THREE.MeshStandardMaterial({ color: 0x162447, roughness: 0.9 }));
    rug.position.set(-3, 0.36, 5);
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 2.4), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 }));
    sofaBase.position.set(-3, 0.8, 7.4);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.2, 0.65), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
    sofaBack.position.set(-3, 1.5, 8.3);
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.8), glassMat);
    table.position.set(-3, 0.65, 4.4);
    villa.add(rug, sofaBase, sofaBack, table);

    // 3. Giant Glowing Wall TV / ECHO Monitor on Back Wall
    const tv = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.0, 6.4), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
    tv.position.set(-12.3, 3.2, 5.0);
    villa.add(tv);

    // 4. Kitchen Island / Bistro Bar (world: -108, 76 => local: +4, -8)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.35, 2.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 }));
    counter.position.set(4, 0.98, -8);
    const cTop = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 2.45), cyanGlow);
    cTop.position.set(4, 1.72, -8);
    villa.add(counter, cTop);

    // 5. Wardrobe & Hero Terminal Closet (world: -108, 91 => local: +4, +7)
    const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.0, 1.4), trimMat);
    wardrobe.position.set(4, 2.3, 9.6);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 0.14), glassMat);
    mirror.position.set(4, 2.3, 8.88);
    villa.add(wardrobe, mirror);

    // 6. Real WALKABLE 12-Step Interior Staircase + 2nd-Floor Mezzanine Glass Balcony Deck!
    const stairSteps = 12;
    for (let s = 0; s < stairSteps; s++) {
      const frac = s / (stairSteps - 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 0.88), trimMat);
      step.position.set(-10.2, 0.55 + frac * 6.2, 2.3 - frac * 8.6);
      step.receiveShadow = true;
      const led = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.08, 0.08), cyanGlow);
      led.position.set(-10.2, 0.42 + frac * 6.2, 2.75 - frac * 8.6);
      villa.add(step, led);
    }
    // Walkable 2nd-floor Mezzanine Balcony Floor + Glass Guardrail
    const balconyFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.4, 5.6), floorMat);
    balconyFloor.position.set(-4.4, 6.72, -8.8);
    balconyFloor.receiveShadow = true;
    const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(15.8, 1.25, 0.16), glassMat);
    balconyRail.position.set(-4.4, 7.55, -6.05);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.14, 0.22), cyanGlow);
    railTop.position.set(-4.4, 8.2, -6.05);
    // Decorative Balcony Telescope facing East over Harbor Village & City
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.5, 8), cyanGlow);
    scope.rotation.z = -1.1;
    scope.position.set(2.0, 8.1, -9.5);
    villa.add(balconyFloor, balconyRail, railTop, scope);

    worldGroup.add(villa);
  }
  addHouse(-82, 62, 0x475569);
  addHouse(-92, 46, 0x3b4d63);
  addHouse(-122, 54, 0x52463a);
  addHouse(-78, 86, 0x334155);

  // Old Station (-28, 132)
  const stY = getTerrainHeight(-28, 132);
  const stRoof = new THREE.Mesh(new THREE.BoxGeometry(28, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  stRoof.position.set(-28, stY + 7.2, 132);
  worldGroup.add(stRoof);
  [-38, -28, -18].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7.2, 0.9), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    pil.position.set(px, stY + 3.6, 132);
    worldGroup.add(pil);
  });

  // Echo Lab (124, -32)
  const labY = getTerrainHeight(124, -32);
  const labMain = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 22), new THREE.MeshStandardMaterial({ color: 0x1b233a, roughness: 0.5, metalness: 0.45 }));
  labMain.position.set(124, labY + 6, -32);
  worldGroup.add(labMain);
  const labDome = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b2160, roughness: 0.25, metalness: 0.75 }));
  labDome.position.set(124, labY + 12, -32);
  worldGroup.add(labDome);

  // Grand Silver Suspension Bridge (0, -56) — 18m WIDE!
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.9, 64), new THREE.MeshStandardMaterial({ color: 0x2a374d, roughness: 0.45, metalness: 0.5 }));
  bridgeDeck.position.set(0, 1.65, -56);
  worldGroup.add(bridgeDeck);
  [-24, 24].forEach((dz) => {
    [-8.6, 8.6].forEach((dx) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 20, 1.4), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.2 }));
      pylon.position.set(dx, 10.6, -56 + dz);
      worldGroup.add(pylon);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      cap.position.set(dx, 21.2, -56 + dz);
      worldGroup.add(cap);
    });
  });

  // Iron Ridge Watchtower (96, -148)
  const ridgeY = getTerrainHeight(96, -148);
  const watchtower = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5.2, 22, 8), new THREE.MeshStandardMaterial({ color: 0x273248, roughness: 0.5, metalness: 0.5 }));
  watchtower.position.set(96, ridgeY + 11, -148);
  worldGroup.add(watchtower);
  const ridgeLight = new THREE.Mesh(new THREE.SphereGeometry(1.8, 12, 10), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  ridgeLight.position.set(96, ridgeY + 23.2, -148);
  worldGroup.add(ridgeLight);

  // Hidden Echo Vault (12, -172)
  const vaultY = getTerrainHeight(12, -172);
  const vaultFrame = new THREE.Mesh(new THREE.BoxGeometry(18, 15, 7), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 }));
  vaultFrame.position.set(12, vaultY + 7.5, -176);
  worldGroup.add(vaultFrame);
  const vaultDoorGlow = new THREE.Mesh(new THREE.CircleGeometry(5.6, 32), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
  vaultDoorGlow.position.set(12, vaultY + 6.8, -172);
  worldGroup.add(vaultDoorGlow);

  // Memory Overlook Monument (-56, -168)
  const overY = getTerrainHeight(-56, -168);
  const overRing = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.55, 12, 48), new THREE.MeshBasicMaterial({ color: 0xc084fc }));
  overRing.position.set(-56, overY + 8.6, -170);
  worldGroup.add(overRing);

  // Lyra's Grove (-128, -92)
  const groveY = getTerrainHeight(-128, -92);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4.4, 1.4), new THREE.MeshStandardMaterial({ color: 0x64748b }));
    stone.position.set(-128 + Math.cos(ang) * 10, groveY + 2.2, -92 + Math.sin(ang) * 10);
    stone.rotation.y = ang;
    worldGroup.add(stone);
  }
  const emeraldCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  emeraldCore.position.set(-128, groveY + 3.8, -92);
  worldGroup.add(emeraldCore);

  // Lush Whisper Forest & Valley Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2d20, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x115e49, roughness: 0.8, flatShading: true });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x1c6f52, roughness: 0.8, flatShading: true });
  // Scatter vast free-land scenic trees & rocks far outside the city
  for (let i = 0; i < 185; i++) {
    const inForest = i < 105;
    const x = inForest ? -220 + Math.random() * 165 : (Math.random() - 0.5) * 760;
    const z = inForest ? -160 + Math.random() * 130 : (Math.random() - 0.5) * 760;
    if (Math.hypot(x, z - 8) < 68) continue;
    if (Math.abs(x) < 14 || Math.abs(z - 24) < 14) continue;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.4) continue;
    const s = 1.1 + Math.random() * 1.15;
    const tg = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.46 * s, 3.8 * s, 6), trunkMat);
    tr.position.y = 1.9 * s;
    tg.add(tr);
    if (Math.random() > 0.35) {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 5.2 * s, 6), pineMat);
      c1.position.y = 5.4 * s;
      tg.add(c1);
    } else {
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5 * s, 0), oakMat);
      cr.position.y = 5.2 * s;
      tg.add(cr);
    }
    tg.position.set(x, y, z);
    worldGroup.add(tg);
  }

  // --- 7. Decorated 2026 Ambient Highway Traffic ---
  const vehicles: MovingVehicle[] = [];
  const carColors = [0x38bdf8, 0xa855f7, 0xfbbf24, 0x34d399, 0xf43f5e, 0xf8fafc, 0x22d3ee, 0x818cf8];
  for (let i = 0; i < 10; i++) {
    const built = buildDecoratedTrafficCar(carColors[i % carColors.length]);
    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir = i % 4 < 2 ? 1 : -1;
    const lane = axis === 'x' ? 24 + (dir > 0 ? 4.2 : -4.2) : dir > 0 ? 4.2 : -4.2;
    built.group.rotation.y = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI;
    worldGroup.add(built.group);
    vehicles.push({
      group: built.group,
      axis,
      lane,
      pos: (i - 4.5) * 44,
      speed: dir * (13 + Math.random() * 8),
      limit: axis === 'x' ? 128 : 132,
      wheels: built.wheels,
    });
  }

  // Birds
  const birds: MovingBird[] = [];
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), wingMat);
    lw.position.x = -0.7;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), wingMat);
    rw.position.x = 0.7;
    bg.add(lw, rw);
    worldGroup.add(bg);
    birds.push({
      mesh: bg,
      cx: (Math.random() - 0.5) * 180,
      cz: -40 + (Math.random() - 0.5) * 180,
      cy: 26 + Math.random() * 24,
      radius: 22 + Math.random() * 28,
      angle: Math.random() * Math.PI * 2,
      speed: 0.25 + Math.random() * 0.22,
    });
  }

  // Story Characters & Living Citizens
  const npcs: WorldNpc[] = [];
  const addStoryNpc = (id: string, name: string, key: CharacterKey, x: number, z: number, mood: 'neutral' | 'mysterious' | 'determined' | 'happy') => {
    const rig = buildCharacterRig(key, { label: name });
    applyMood(rig, mood);
    rig.root.position.set(x, getTerrainHeight(x, z), z);
    worldGroup.add(rig.root);
    npcs.push({ id, name, characterKey: key, rig, homeX: x, homeZ: z, patrolRadius: 1.5, angle: 0, speed: 0.2, isStoryCharacter: true });
  };
  addStoryNpc('npc_lyra', 'Lyra', 'lyra', -128, -90, 'neutral');
  addStoryNpc('npc_darius', 'Darius', 'darius', 6.5, -52, 'determined');
  addStoryNpc('npc_nox', 'Nox', 'nox', 120, -18, 'mysterious');
  addStoryNpc('npc_ragnar', 'Ragnar', 'ragnar', 92, -142, 'neutral');

  const citizenColors = [0x38bdf8, 0x34d399, 0xfbbf24, 0xa855f7, 0xf472b6, 0x94a3b8];
  const citizens: Array<[string, number, number]> = [
    ['Maya', 14, 24],
    ['Ren', -14, 20],
    ['Eli', 48, 22],
    ['Mira', -96, 72],
    ['Jo', -88, 60],
    ['Kai', 16, 4],
  ];
  citizens.forEach(([name, x, z], i) => {
    const rig = buildCharacterRig('npc', { label: name, customOutfit: citizenColors[i % citizenColors.length] });
    rig.root.position.set(x, getTerrainHeight(x, z), z);
    worldGroup.add(rig.root);
    npcs.push({ id: `citizen_${i}`, name, rig, homeX: x, homeZ: z, patrolRadius: 5, angle: i * 1.1, speed: 0.35, isStoryCharacter: false });
  });

  // Grand Golden Mission Beacon Pillar
  const missionBeacon = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.4, 65, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 32.5;
  missionBeacon.add(beam);
  const bRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.24, 10, 40), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  bRing.rotation.x = Math.PI / 2;
  bRing.position.y = 0.4;
  missionBeacon.add(bRing);
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  diamond.position.y = 5.2;
  missionBeacon.add(diamond);
  worldGroup.add(missionBeacon);

  const setMissionBeacon = (x: number, z: number, visible: boolean) => {
    missionBeacon.visible = visible;
    if (visible) missionBeacon.position.set(x, getTerrainHeight(x, z), z);
  };

  // Glowing Sun & Moon Orbs orbiting across the sky!
  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(14, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  const moonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(11, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  worldGroup.add(sunOrb, moonOrb);

  const updateWorld = (dt: number, elapsed: number, timeOfDay: number) => {
    const sunAng = ((timeOfDay - 6) / 24) * Math.PI * 2;
    sunOrb.position.set(Math.cos(sunAng) * 320, Math.sin(sunAng) * 260, -140);
    sunOrb.visible = sunOrb.position.y > -20;
    moonOrb.position.set(-Math.cos(sunAng) * 320, -Math.sin(sunAng) * 260, -140);
    moonOrb.visible = moonOrb.position.y > -20;
    water.position.y = WATER_LEVEL + Math.sin(elapsed * 0.9) * 0.1;
    celestialRings.forEach((r, idx) => {
      r.rotation.z = elapsed * (idx % 2 === 0 ? 0.08 : -0.06);
    });
    signalRings.forEach((r, idx) => {
      r.rotation.z = elapsed * (idx % 2 === 0 ? 0.45 : -0.55);
      r.position.y = towerY + 14 + idx * 7.5 + Math.sin(elapsed * 1.4 + idx) * 0.5;
    });
    emeraldCore.rotation.y = elapsed * 0.85;
    vaultDoorGlow.rotation.z = elapsed * 0.3;
    overRing.rotation.y = elapsed * 0.22;

    if (missionBeacon.visible) {
      diamond.rotation.y = elapsed * 1.8;
      diamond.position.y = 5.2 + Math.sin(elapsed * 2.4) * 0.8;
      bRing.scale.setScalar(1 + Math.sin(elapsed * 2.6) * 0.15);
    }

    clouds.position.x = Math.sin(elapsed * 0.015) * 48;
    const isNight = timeOfDay < 6.4 || timeOfDay > 18.0;
    (stars.material as THREE.PointsMaterial).opacity = isNight ? 0.92 : 0.12;

    for (const v of vehicles) {
      v.pos += v.speed * dt;
      if (v.pos > v.limit) v.pos = -v.limit;
      if (v.pos < -v.limit) v.pos = v.limit;
      const vx = v.axis === 'x' ? v.pos : v.lane;
      const vz = v.axis === 'z' ? v.pos : v.lane;
      v.group.position.set(vx, Math.max(0.18, getTerrainHeight(vx, vz) + 0.14), vz);
      v.wheels.forEach((w) => {
        w.rotation.x += v.speed * dt * 1.4;
      });
    }

    for (const b of birds) {
      b.angle += b.speed * dt;
      b.mesh.position.set(b.cx + Math.cos(b.angle) * b.radius, b.cy + Math.sin(elapsed * 1.6 + b.angle) * 1.2, b.cz + Math.sin(b.angle) * b.radius);
      b.mesh.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 8 + b.angle) * 0.44;
      b.mesh.children[0].rotation.z = flap;
      b.mesh.children[1].rotation.z = -flap;
    }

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
    skyUniforms,
    updateWorld,
    setMissionBeacon,
  };
}
