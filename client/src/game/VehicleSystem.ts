import * as THREE from 'three';
import { VEHICLE_CATALOG } from '../data/gameplayData';
import { getTerrainHeight, WATER_LEVEL, WORLD_HALF_SIZE } from '../data/worldData';

export interface DrivableVehicle {
  key: string;
  name: string;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  cabinMesh: THREE.Mesh;
  leftHeadlight: THREE.Mesh;
  rightHeadlight: THREE.Mesh;
  lightbarRed?: THREE.Mesh;
  lightbarBlue?: THREE.Mesh;
  underglow?: THREE.Mesh;
  wheels: THREE.Mesh[];
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  health: number;
  maxHealth: number;
  topSpeed: number;
  accel: number;
  baseColor: THREE.Color;
  isPolice?: boolean;
  smokeTimer: number;
}

export interface ObstacleCollider {
  x: number;
  z: number;
  r: number;
}

export interface WallBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Solid colliders aligned to expanded 840x840 world (NOTE: Kael's mansion at -112,84 uses WALL_BOX_COLLIDERS so the front door is OPEN to walk inside!)
export const STATIC_WORLD_COLLIDERS: ObstacleCollider[] = [
  { x: -52, z: -4, r: 9.2 },
  { x: -58, z: -32, r: 8.2 },
  { x: 32, z: -18, r: 8.8 },
  { x: 58, z: -24, r: 8.8 },
  { x: -32, z: 58, r: 8.2 },
  { x: 32, z: 58, r: 8.2 },
  { x: 64, z: 56, r: 9.2 },
  { x: -64, z: 52, r: 8.2 },
  { x: -34, z: -16, r: 5.2 },
  { x: -82, z: 62, r: 5.5 },
  { x: -92, z: 46, r: 5.5 },
  { x: -122, z: 54, r: 5.5 },
  { x: -78, z: 86, r: 5.5 },
  { x: 124, z: -32, r: 14 },
  { x: 96, z: -148, r: 5.6 },
];

// Segmented walls for Kael's Giant Enterable Mansion (-112, 84) with wide open front doorway at East wall (x=-99, z=80.6..87.4)
export const MANSION_WALL_COLLIDERS: WallBoxCollider[] = [
  { minX: -125.6, maxX: -124.2, minZ: 71.5, maxZ: 96.5 }, // Back (West) wall
  { minX: -125.6, maxX: -98.4, minZ: 71.4, maxZ: 72.8 },  // North wall
  { minX: -125.6, maxX: -98.4, minZ: 95.2, maxZ: 96.6 },  // South wall
  { minX: -99.8, maxX: -98.4, minZ: 71.5, maxZ: 80.6 },   // East Front-North wall
  { minX: -99.8, maxX: -98.4, minZ: 87.4, maxZ: 96.5 },   // East Front-South wall
];

export class VehicleSystem {
  private group = new THREE.Group();
  vehicles: DrivableVehicle[] = [];
  policeUnits: DrivableVehicle[] = [];

  // Spawn Kael's personal custom supercar right outside his giant villa's driveway!
  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    // Kael's personal starter supercar parked on the driveway facing East (-86, 84)
    this.spawnVehicle('neon_coupe', -87, 84, Math.PI * 0.5);
    this.spawnVehicle('echo_sedan', 14, 24, Math.PI * 0.5);
    this.spawnVehicle('valley_suv', -14, 20, Math.PI);
    this.spawnVehicle('cargo_truck', 44, 18, Math.PI * -0.5);
    const p1 = this.spawnVehicle('police_cruiser', 42, -6, Math.PI * 0.5, true);
    this.policeUnits.push(p1);
  }

  spawnVehicle(key: string, x: number, z: number, rotY = 0, isPolice = false): DrivableVehicle {
    const def = VEHICLE_CATALOG.find((v) => v.key === key) ?? VEHICLE_CATALOG[0];
    const g = new THREE.Group();

    const baseColor = new THREE.Color(isPolice ? '#f8fafc' : def.colorHex);
    const neonAccent = isPolice ? 0x3b82f6 : new THREE.Color(def.colorHex).getHex();
    // Sculpted lower body + attractive metallic clearcoat sheen + flared fenders
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      roughness: 0.14,
      metalness: 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x070c18, roughness: 0.22, metalness: 0.85 });
    const cabinMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a1326,
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });

    const isBig = def.category === 'suv' || def.category === 'truck';
    const w = isBig ? 2.55 : 2.3;
    const h = isBig ? 0.92 : 0.62;
    const l = isBig ? 5.3 : 4.85;

    // Lower sculpted body chassis
    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
    bodyMesh.position.y = 0.72;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    g.add(bodyMesh);

    // Wide license plate + front diffuser grille
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    plate.position.set(0, 0.48, -l * 0.5 - 0.06);
    g.add(plate);

    // Side skirts + front splitter
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, 0.65), trimMat);
    splitter.position.set(0, 0.4, l * 0.5 - 0.08);
    g.add(splitter);

    // Twin racing stripes
    const stripeMat = new THREE.MeshBasicMaterial({ color: isPolice ? 0x0f172a : 0xf8fafc });
    [-0.24, 0.24].forEach((sx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, h + 0.04, l + 0.04), stripeMat);
      st.position.set(sx, 0.73, 0);
      g.add(st);
    });

    // Aerodynamic cabin glass
    const cabinMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, isBig ? 0.78 : 0.6, l * 0.52), cabinMat);
    cabinMesh.position.set(0, 0.72 + h * 0.5 + (isBig ? 0.36 : 0.28), -0.22);
    cabinMesh.castShadow = true;
    g.add(cabinMesh);

    // Side Mirrors
    [-w * 0.54, w * 0.54].forEach((mx) => {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.22), bodyMat);
      mir.position.set(mx, 1.15, l * 0.18);
      g.add(mir);
    });

    // Neon Underglow Strip (Heaven-level glow!)
    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.88, l * 0.86),
      new THREE.MeshBasicMaterial({ color: neonAccent, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    underglow.rotation.x = Math.PI / 2;
    underglow.position.y = 0.16;
    g.add(underglow);

    // Full-width LED Headlights
    const leftHeadlight = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    leftHeadlight.position.set(-w * 0.3, 0.74, l * 0.5 + 0.04);
    const rightHeadlight = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    rightHeadlight.position.set(w * 0.3, 0.74, l * 0.5 + 0.04);
    g.add(leftHeadlight, rightHeadlight);

    // Full-width glowing taillight bar
    const tail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.14, 0.12), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    tail.position.set(0, 0.76, -l * 0.5 - 0.04);
    g.add(tail);

    // Dual glowing exhaust tips
    [-0.55, 0.55].forEach((ex) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, 0.44, -l * 0.5 - 0.08);
      g.add(tip);
    });

    // Category-specific decoration
    if (!isBig && !isPolice) {
      // GT Rear Spoiler Wing
      const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.09, 0.52), trimMat);
      wing.position.set(0, 1.38, -l * 0.44);
      g.add(wing);
      [-w * 0.34, w * 0.34].forEach((sx) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.24), trimMat);
        strut.position.set(sx, 1.15, -l * 0.44);
        g.add(strut);
      });
    } else if (isBig) {
      // Roof rack rails
      [-w * 0.32, w * 0.32].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, l * 0.46), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
        rail.position.set(rx, 1.98, -0.2);
        g.add(rail);
      });
    }

    // Police lightbar + bullbar
    let lightbarRed: THREE.Mesh | undefined;
    let lightbarBlue: THREE.Mesh | undefined;
    if (isPolice || def.category === 'police') {
      lightbarRed = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.36), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      lightbarRed.position.set(-0.4, 1.82, -0.15);
      lightbarBlue = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.36), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      lightbarBlue.position.set(0.4, 1.82, -0.15);
      const bullbar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.38, 0.2), trimMat);
      bullbar.position.set(0, 0.62, l * 0.5 + 0.16);
      g.add(lightbarRed, lightbarBlue, bullbar);
    }

    // Alloy Wheels with glowing brake rims
    const wheels: THREE.Mesh[] = [];
    const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.39, 8);
    rimGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x070a12, roughness: 0.85 });
    const rimMat = new THREE.MeshBasicMaterial({ color: neonAccent });

    [[-w * 0.5, l * 0.32], [w * 0.5, l * 0.32], [-w * 0.5, -l * 0.32], [w * 0.5, -l * 0.32]].forEach(([wx, wz]) => {
      const wm = new THREE.Mesh(tireGeo, tireMat);
      wm.position.set(wx, 0.42, wz);
      wm.add(new THREE.Mesh(rimGeo, rimMat));
      g.add(wm);
      wheels.push(wm);
    });

    const y = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(x, z));
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);

    const v: DrivableVehicle = {
      key: isPolice ? `police_${Date.now()}` : key,
      name: isPolice ? 'Meridian Patrol' : def.name,
      group: g,
      bodyMesh,
      cabinMesh,
      leftHeadlight,
      rightHeadlight,
      lightbarRed,
      lightbarBlue,
      underglow,
      wheels,
      x,
      y,
      z,
      rotY,
      speed: 0,
      health: def.maxHealth,
      maxHealth: def.maxHealth,
      topSpeed: def.topSpeed * 1.25, // faster cruising on the giant grand highway!
      accel: def.accel * 1.2,
      baseColor,
      isPolice,
      smokeTimer: 0,
    };

    if (!isPolice) {
      const idx = this.vehicles.findIndex((x) => x.key === key);
      if (idx >= 0) {
        this.group.remove(this.vehicles[idx].group);
        this.vehicles.splice(idx, 1);
      }
      this.vehicles.push(v);
    }
    return v;
  }

  getNearestVehicle(pos: THREE.Vector3, maxDist = 6.2): DrivableVehicle | null {
    let best: DrivableVehicle | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(pos.x - v.x, pos.z - v.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  applyVisualDamage(v: DrivableVehicle) {
    const ratio = Math.max(0, v.health / v.maxHealth);
    const bodyMat = v.bodyMesh.material as THREE.MeshStandardMaterial;
    const cabinMat = v.cabinMesh.material as THREE.MeshStandardMaterial;
    bodyMat.color.copy(v.baseColor).multiplyScalar(0.38 + ratio * 0.62);
    bodyMat.roughness = 0.18 + (1 - ratio) * 0.68;
    (v.leftHeadlight.material as THREE.MeshBasicMaterial).color.setHex(ratio < 0.6 ? 0x334155 : 0xe0f2fe);
    (v.rightHeadlight.material as THREE.MeshBasicMaterial).color.setHex(ratio < 0.28 ? 0x1e293b : ratio < 0.5 ? 0x94a3b8 : 0xe0f2fe);
    cabinMat.color.setHex(ratio < 0.45 ? 0x475569 : 0x0a1326);
    cabinMat.opacity = ratio < 0.45 ? 0.55 : 0.9;
    v.bodyMesh.rotation.z = ratio < 0.4 ? (0.4 - ratio) * 0.16 : 0;
    if (v.underglow) (v.underglow.material as THREE.MeshBasicMaterial).opacity = ratio * 0.72;
  }

  driveVehicle(
    v: DrivableVehicle,
    throttle: number,
    steer: number,
    dt: number,
    extraColliders: ObstacleCollider[],
    onCollision: (impactSpeed: number, carDmg: number, playerDmg: number) => void,
    onSmoke: (pos: THREE.Vector3, dark: boolean) => void
  ) {
    if (v.health <= 0) {
      v.speed *= Math.max(0, 1 - dt * 5);
    } else {
      if (Math.abs(throttle) > 0.08) v.speed += throttle * v.accel * dt;
      else v.speed *= Math.max(0, 1 - dt * 2.1);
      v.speed = THREE.MathUtils.clamp(v.speed, -v.topSpeed * 0.45, v.topSpeed);
      if (Math.abs(v.speed) > 0.6) {
        const dir = v.speed > 0 ? 1 : -1;
        v.rotY -= steer * dir * 2.15 * dt;
      }
    }

    const nextX = v.x + Math.sin(v.rotY) * v.speed * dt;
    const nextZ = v.z + Math.cos(v.rotY) * v.speed * dt;
    const lim = WORLD_HALF_SIZE - 14;
    let collided = false;
    const hitSpeed = Math.abs(v.speed);

    if (Math.abs(nextX) > lim || Math.abs(nextZ) > lim) {
      collided = true;
      v.speed *= -0.35;
    } else {
      const all = [...STATIC_WORLD_COLLIDERS, ...extraColliders];
      for (const other of this.vehicles) {
        if (other !== v) all.push({ x: other.x, z: other.z, r: 2.8 });
      }
      for (const c of all) {
        if (Math.hypot(nextX - c.x, nextZ - c.z) < c.r + 2.0) {
          collided = true;
          v.speed *= -0.35;
          break;
        }
      }
    }

    if (collided && hitSpeed > 4.5) {
      const carDmg = Math.round(Math.min(34, (hitSpeed - 4) * 1.4));
      const playerDmg = hitSpeed > 13 ? Math.round((hitSpeed - 12) * 0.8) : 0;
      v.health = Math.max(0, v.health - carDmg);
      this.applyVisualDamage(v);
      onCollision(hitSpeed, carDmg, playerDmg);
    } else if (!collided) {
      v.x = nextX;
      v.z = nextZ;
    }

    v.y = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(v.x, v.z));
    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.y = v.rotY;
    v.wheels.forEach((w) => { w.rotation.x += v.speed * dt * 1.6; });

    const ratio = v.health / v.maxHealth;
    if (ratio < 0.55) {
      v.smokeTimer -= dt;
      if (v.smokeTimer <= 0) {
        v.smokeTimer = ratio < 0.25 ? 0.15 : 0.28;
        onSmoke(new THREE.Vector3(v.x + Math.sin(v.rotY) * 1.6, v.y + 1.2, v.z + Math.cos(v.rotY) * 1.6), ratio < 0.25);
      }
    }
  }

  updatePoliceAndIdle(dt: number, elapsed: number, playerPos: THREE.Vector3, wantedLevel: number, onCatchAttempt: (dist: number) => void) {
    for (const p of this.policeUnits) {
      if (p.lightbarRed && p.lightbarBlue) {
        const flash = Math.sin(elapsed * 14) > 0;
        (p.lightbarRed.material as THREE.MeshBasicMaterial).color.setHex(wantedLevel > 0 && flash ? 0xff2222 : 0x450a0a);
        (p.lightbarBlue.material as THREE.MeshBasicMaterial).color.setHex(wantedLevel > 0 && !flash ? 0x3b82f6 : 0x0c1b3a);
      }
      if (wantedLevel >= 1) {
        const dx = playerPos.x - p.x;
        const dz = playerPos.z - p.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - p.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.rotY += diff * Math.min(1, dt * 3.0);
        const chaseSpeed = wantedLevel >= 4 ? 19 : wantedLevel >= 3 ? 15 : wantedLevel >= 2 ? 11 : 6.5;
        if (dist > 5.5) {
          p.x += Math.sin(p.rotY) * chaseSpeed * dt;
          p.z += Math.cos(p.rotY) * chaseSpeed * dt;
          p.y = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(p.x, p.z));
        }
        p.group.position.set(p.x, p.y, p.z);
        p.group.rotation.y = p.rotY;
        onCatchAttempt(dist);
      }
    }
  }

  repairVehicle(key: string) {
    const v = this.vehicles.find((x) => x.key === key);
    if (!v) return;
    v.health = v.maxHealth;
    this.applyVisualDamage(v);
  }
}
