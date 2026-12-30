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

// Key solid architecture colliders matching WorldBuilder.ts
export const STATIC_WORLD_COLLIDERS: ObstacleCollider[] = [
  { x: -28, z: 2, r: 6.2 },
  { x: -30, z: -14, r: 5.2 },
  { x: 14, z: -10, r: 5.6 },
  { x: 28, z: -10, r: 5.6 },
  { x: -14, z: 34, r: 5.2 },
  { x: 14, z: 32, r: 5.2 },
  { x: 30, z: 28, r: 6.2 },
  { x: -18, z: -10, r: 3.6 }, // Signal tower spire
  { x: -54, z: 42, r: 4.8 }, // Kael's home
  { x: -40, z: 32, r: 3.8 },
  { x: -46, z: 22, r: 3.8 },
  { x: -60, z: 26, r: 3.8 },
  { x: 62, z: -18, r: 8.8 }, // Abandoned lab
  { x: 48, z: -74, r: 3.5 }, // Iron ridge tower
  { x: 20, z: 6, r: 3.6 },
  { x: 25.5, z: 6, r: 3.6 },
  { x: 31, z: 6, r: 3.6 },
  { x: 36.5, z: 6, r: 3.6 },
];

export class VehicleSystem {
  private group = new THREE.Group();
  vehicles: DrivableVehicle[] = [];
  policeUnits: DrivableVehicle[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    // Spawn starter Meridian EV Sedan right near Meridian Plaza + extra showcase car
    this.spawnVehicle('echo_sedan', 5.2, 14, Math.PI);
    this.spawnVehicle('valley_suv', -46, 36, Math.PI * 0.5);
    // Spawn patrol police cruiser for the arcade wanted-level system
    const p1 = this.spawnVehicle('police_cruiser', 22, -2, Math.PI * 0.5, true);
    this.policeUnits.push(p1);
  }

  spawnVehicle(key: string, x: number, z: number, rotY = 0, isPolice = false): DrivableVehicle {
    const def = VEHICLE_CATALOG.find((v) => v.key === key) ?? VEHICLE_CATALOG[0];
    const g = new THREE.Group();

    const baseColor = new THREE.Color(isPolice ? '#f8fafc' : def.colorHex);
    const bodyMat = new THREE.MeshStandardMaterial({ color: baseColor.clone(), roughness: 0.28, metalness: 0.65 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.85, transparent: true, opacity: 0.92 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });

    const isBig = def.category === 'suv' || def.category === 'truck';
    const w = isBig ? 2.25 : 2.0;
    const h = isBig ? 0.92 : 0.72;
    const l = isBig ? 4.7 : 4.2;

    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
    bodyMesh.position.y = 0.72;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    g.add(bodyMesh);

    const cabinMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.62, l * 0.52), cabinMat);
    cabinMesh.position.set(0, 0.72 + h * 0.5 + 0.28, -0.15);
    cabinMesh.castShadow = true;
    g.add(cabinMesh);

    const leftHeadlight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.12), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    leftHeadlight.position.set(-w * 0.3, 0.76, l * 0.5 + 0.04);
    const rightHeadlight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.12), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    rightHeadlight.position.set(w * 0.3, 0.76, l * 0.5 + 0.04);
    g.add(leftHeadlight, rightHeadlight);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.15, 0.1), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    tail.position.set(0, 0.76, -l * 0.5 - 0.04);
    g.add(tail);

    let lightbarRed: THREE.Mesh | undefined;
    let lightbarBlue: THREE.Mesh | undefined;
    if (isPolice || def.category === 'police') {
      lightbarRed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.32), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      lightbarRed.position.set(-0.35, 1.9, -0.1);
      lightbarBlue = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.32), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      lightbarBlue.position.set(0.35, 1.9, -0.1);
      g.add(lightbarRed, lightbarBlue);
    }

    const wheels: THREE.Mesh[] = [];
    const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 12);
    wGeo.rotateZ(Math.PI / 2);
    [[-w * 0.5, l * 0.32], [w * 0.5, l * 0.32], [-w * 0.5, -l * 0.32], [w * 0.5, -l * 0.32]].forEach(([wx, wz]) => {
      const wm = new THREE.Mesh(wGeo, wheelMat);
      wm.position.set(wx, 0.38, wz);
      g.add(wm);
      wheels.push(wm);
    });

    const y = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(x, z));
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);

    const v: DrivableVehicle = {
      key: isPolice ? `police_${Date.now()}` : key,
      name: isPolice ? 'Meridian Police Unit' : def.name,
      group: g,
      bodyMesh,
      cabinMesh,
      leftHeadlight,
      rightHeadlight,
      lightbarRed,
      lightbarBlue,
      wheels,
      x,
      y,
      z,
      rotY,
      speed: 0,
      health: def.maxHealth,
      maxHealth: def.maxHealth,
      topSpeed: def.topSpeed,
      accel: def.accel,
      baseColor,
      isPolice,
      smokeTimer: 0,
    };

    if (!isPolice) {
      // Replace existing non-police copy of same key if already spawned
      const idx = this.vehicles.findIndex((x) => x.key === key);
      if (idx >= 0) {
        this.group.remove(this.vehicles[idx].group);
        this.vehicles.splice(idx, 1);
      }
      this.vehicles.push(v);
    }
    return v;
  }

  getNearestVehicle(pos: THREE.Vector3, maxDist = 4.6): DrivableVehicle | null {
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

    // Darken/scorch panels slightly as damage mounts
    bodyMat.color.copy(v.baseColor).multiplyScalar(0.4 + ratio * 0.6);
    bodyMat.roughness = 0.28 + (1 - ratio) * 0.62;

    // Headlights crack/break progressively
    (v.leftHeadlight.material as THREE.MeshBasicMaterial).color.setHex(ratio < 0.6 ? 0x334155 : 0xe0f2fe);
    (v.rightHeadlight.material as THREE.MeshBasicMaterial).color.setHex(ratio < 0.28 ? 0x1e293b : ratio < 0.5 ? 0x94a3b8 : 0xe0f2fe);

    // Cracked darkened windows
    cabinMat.color.setHex(ratio < 0.45 ? 0x475569 : 0x0f172a);
    cabinMat.opacity = ratio < 0.45 ? 0.55 : 0.92;

    // Subtle chassis tilt deformation when heavily damaged
    v.bodyMesh.rotation.z = ratio < 0.4 ? (0.4 - ratio) * 0.16 : 0;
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
      if (Math.abs(throttle) > 0.08) {
        v.speed += throttle * v.accel * dt;
      } else {
        v.speed *= Math.max(0, 1 - dt * 2.2);
      }
      v.speed = THREE.MathUtils.clamp(v.speed, -v.topSpeed * 0.45, v.topSpeed);

      if (Math.abs(v.speed) > 0.6) {
        const dir = v.speed > 0 ? 1 : -1;
        v.rotY -= steer * dir * 2.15 * dt;
      }
    }

    const nextX = v.x + Math.sin(v.rotY) * v.speed * dt;
    const nextZ = v.z + Math.cos(v.rotY) * v.speed * dt;

    // Bounds check
    const lim = WORLD_HALF_SIZE - 10;
    let collided = false;
    let hitSpeed = Math.abs(v.speed);

    if (Math.abs(nextX) > lim || Math.abs(nextZ) > lim) {
      collided = true;
      v.speed *= -0.35;
    } else {
      // Check solid world + building + other vehicles
      const all = [...STATIC_WORLD_COLLIDERS, ...extraColliders];
      for (const other of this.vehicles) {
        if (other !== v) all.push({ x: other.x, z: other.z, r: 2.4 });
      }
      for (const c of all) {
        const d = Math.hypot(nextX - c.x, nextZ - c.z);
        if (d < c.r + 1.85) {
          collided = true;
          v.speed *= -0.35;
          break;
        }
      }
    }

    if (collided && hitSpeed > 4.2) {
      const carDmg = Math.round(Math.min(34, (hitSpeed - 3.5) * 1.65));
      const playerDmg = hitSpeed > 11 ? Math.round((hitSpeed - 10) * 0.9) : 0;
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

    // Spin wheels smoothly
    v.wheels.forEach((w) => {
      w.rotation.x += v.speed * dt * 1.8;
    });

    // Smoke plumes when damaged (< 55%)
    const ratio = v.health / v.maxHealth;
    if (ratio < 0.55) {
      v.smokeTimer -= dt;
      if (v.smokeTimer <= 0) {
        v.smokeTimer = ratio < 0.25 ? 0.16 : 0.3;
        onSmoke(new THREE.Vector3(v.x + Math.sin(v.rotY) * 1.4, v.y + 1.2, v.z + Math.cos(v.rotY) * 1.4), ratio < 0.25);
      }
    }
  }

  updatePoliceAndIdle(dt: number, elapsed: number, playerPos: THREE.Vector3, wantedLevel: number, onCatchAttempt: (dist: number) => void) {
    for (const p of this.policeUnits) {
      // Flash police lightbar when wanted > 0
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

        const chaseSpeed = wantedLevel >= 4 ? 14.5 : wantedLevel >= 3 ? 11.8 : wantedLevel >= 2 ? 8.5 : 5.2;
        if (dist > 4.8) {
          p.x += Math.sin(p.rotY) * chaseSpeed * dt;
          p.z += Math.cos(p.rotY) * chaseSpeed * dt;
          p.y = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(p.x, p.z));
        }
        p.group.position.set(p.x, p.y, p.z);
        p.group.rotation.y = p.rotY;
        onCatchAttempt(dist);
      }
    }

    // Smoke on parked damaged vehicles too
    for (const v of this.vehicles) {
      if (v.health < v.maxHealth * 0.55) {
        v.smokeTimer -= dt;
        if (v.smokeTimer <= 0) {
          v.smokeTimer = 0.45;
          // gently drift handled by engine
        }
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
