import * as THREE from 'three';
import { BUILD_CATALOG } from '../data/gameplayData';
import { getTerrainHeight } from '../data/worldData';
import type { PlacedBuilding } from '../types';

export interface BuiltEntry {
  data: PlacedBuilding;
  group: THREE.Group;
  doorPivot?: THREE.Group;
}

export class BuildManager {
  private group = new THREE.Group();
  private entries = new Map<string, BuiltEntry>();
  private previewMesh: THREE.Group | null = null;
  private previewKind: string | null = null;
  private previewRotY = 0;
  private previewPos = new THREE.Vector3();
  private enabled = false;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  private createMesh(kind: string, colorHex: string, isPreview = false): { group: THREE.Group; doorPivot?: THREE.Group } {
    const g = new THREE.Group();
    const col = new THREE.Color(colorHex);
    const baseMat = isPreview
      ? new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45, wireframe: false })
      : new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.18 });
    const glassMat = isPreview
      ? baseMat
      : new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.52, roughness: 0.1, metalness: 0.8 });
    let doorPivot: THREE.Group | undefined;

    if (kind === 'house_shell') {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.25, 6), baseMat);
      floor.position.y = 0.12;
      const back = new THREE.Mesh(new THREE.BoxGeometry(7, 3.8, 0.35), baseMat);
      back.position.set(0, 2.0, -2.85);
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 6), baseMat);
      left.position.set(-3.35, 2.0, 0);
      const right = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 6), baseMat);
      right.position.set(3.35, 2.0, 0);
      const fL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.8, 0.35), baseMat);
      fL.position.set(-2.4, 2.0, 2.85);
      const fR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.8, 0.35), baseMat);
      fR.position.set(2.4, 2.0, 2.85);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 0.35), baseMat);
      lintel.position.set(0, 3.4, 2.85);
      g.add(floor, back, left, right, fL, fR, lintel);
    } else if (kind === 'wall') {
      const w = new THREE.Mesh(new THREE.BoxGeometry(4, 3.2, 0.45), baseMat);
      w.position.y = 1.6;
      w.castShadow = !isPreview;
      w.receiveShadow = !isPreview;
      g.add(w);
    } else if (kind === 'window_wall') {
      const bot = new THREE.Mesh(new THREE.BoxGeometry(4, 1.0, 0.45), baseMat);
      bot.position.y = 0.5;
      const top = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, 0.45), baseMat);
      top.position.y = 2.9;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 0.14), glassMat);
      pane.position.y = 1.8;
      g.add(bot, top, pane);
    } else if (kind === 'door') {
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.36), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      frameL.position.set(-1.05, 1.5, 0);
      const frameR = frameL.clone();
      frameR.position.x = 1.05;
      const frameT = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 0.36), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      frameT.position.set(0, 2.95, 0);
      doorPivot = new THREE.Group();
      doorPivot.position.set(-0.92, 0, 0);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.8, 0.16), baseMat);
      leaf.position.set(0.92, 1.42, 0);
      doorPivot.add(leaf);
      g.add(frameL, frameR, frameT, doorPivot);
    } else if (kind === 'roof') {
      const r = new THREE.Mesh(new THREE.ConeGeometry(5.3, 2.4, 4), baseMat);
      r.rotation.y = Math.PI / 4;
      r.position.y = 1.2;
      r.castShadow = !isPreview;
      g.add(r);
    } else if (kind === 'sofa') {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.0), baseMat);
      seat.position.y = 0.35;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.28), baseMat);
      back.position.set(0, 0.72, -0.38);
      g.add(seat, back);
    } else if (kind === 'table') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.4), baseMat);
      top.position.y = 0.85;
      g.add(top);
      [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), baseMat);
        leg.position.set(lx, 0.42, lz);
        g.add(leg);
      });
    } else if (kind === 'bed') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 2.7), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x334155 }));
      frame.position.y = 0.24;
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.32, 2.2), baseMat);
      blanket.position.set(0, 0.55, 0.15);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.55), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      pillow.position.set(0, 0.62, -0.95);
      g.add(frame, blanket, pillow);
    } else if (kind === 'lamp') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 8), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x334155 }));
      pole.position.y = 1.1;
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.48, 12), isPreview ? baseMat : new THREE.MeshBasicMaterial({ color: col }));
      shade.position.y = 2.25;
      g.add(pole, shade);
    } else if (kind === 'garden_tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.2, 6), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x452c1e }));
      trunk.position.y = 1.1;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), baseMat);
      crown.position.y = 3.2;
      g.add(trunk, crown);
    } else if (kind === 'flower_bed') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 1.8), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x573b26 }));
      box.position.y = 0.22;
      g.add(box);
      for (let i = -2; i <= 2; i++) {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), baseMat);
        bush.position.set(i * 0.48, 0.56, (i % 2) * 0.28 - 0.1);
        g.add(bush);
      }
    } else if (kind === 'neon_sign') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.22), isPreview ? baseMat : new THREE.MeshBasicMaterial({ color: col }));
      sign.position.y = 1.8;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.6, 0.16), isPreview ? baseMat : new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      post.position.y = 0.8;
      g.add(sign, post);
    }

    return { group: g, doorPivot };
  }

  setBuildMode(enabled: boolean, kind: string | null) {
    this.enabled = enabled;
    if (this.previewMesh) {
      this.group.remove(this.previewMesh);
      this.previewMesh = null;
      this.previewKind = null;
    }
    if (enabled && kind) {
      const item = BUILD_CATALOG.find((i) => i.kind === kind);
      if (item) {
        const built = this.createMesh(item.kind, item.colorHex, true);
        this.previewMesh = built.group;
        this.previewKind = item.kind;
        this.group.add(this.previewMesh);
      }
    }
  }

  rotatePreview(delta = Math.PI / 4) {
    this.previewRotY += delta;
  }

  updatePreview(playerPos: THREE.Vector3, playerRotY: number) {
    if (!this.enabled || !this.previewMesh) return;
    const dist = 5.6;
    const px = playerPos.x + Math.sin(playerRotY) * dist;
    const pz = playerPos.z + Math.cos(playerRotY) * dist;
    const py = getTerrainHeight(px, pz);
    this.previewPos.set(px, py, pz);
    this.previewMesh.position.copy(this.previewPos);
    this.previewMesh.rotation.y = this.previewRotY;
  }

  confirmPlacement(): PlacedBuilding | null {
    if (!this.enabled || !this.previewKind) return null;
    const item = BUILD_CATALOG.find((i) => i.kind === this.previewKind);
    if (!item) return null;

    const data: PlacedBuilding = {
      objectKey: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: item.kind,
      label: item.label,
      posX: Number(this.previewPos.x.toFixed(2)),
      posY: Number(this.previewPos.y.toFixed(2)),
      posZ: Number(this.previewPos.z.toFixed(2)),
      rotY: Number(this.previewRotY.toFixed(3)),
      colorHex: item.colorHex,
      isOpen: false,
    };
    this.addObject(data);
    return data;
  }

  addObject(data: PlacedBuilding) {
    if (this.entries.has(data.objectKey)) return;
    const built = this.createMesh(data.kind, data.colorHex, false);
    built.group.position.set(data.posX, data.posY, data.posZ);
    built.group.rotation.y = data.rotY;
    this.group.add(built.group);
    this.entries.set(data.objectKey, { data, group: built.group, doorPivot: built.doorPivot });
  }

  removeObject(objectKey: string): boolean {
    const entry = this.entries.get(objectKey);
    if (!entry) return false;
    this.group.remove(entry.group);
    this.entries.delete(objectKey);
    return true;
  }

  deleteNearest(pos: THREE.Vector3, maxDist = 8.5): string | null {
    let bestKey: string | null = null;
    let bestD = maxDist;
    for (const [k, entry] of this.entries) {
      const d = Math.hypot(pos.x - entry.data.posX, pos.z - entry.data.posZ);
      if (d < bestD) {
        bestD = d;
        bestKey = k;
      }
    }
    if (bestKey) {
      this.removeObject(bestKey);
    }
    return bestKey;
  }

  loadAll(list: PlacedBuilding[]) {
    for (const k of Array.from(this.entries.keys())) {
      this.removeObject(k);
    }
    list.forEach((b) => this.addObject(b));
  }

  toggleNearestDoor(pos: THREE.Vector3): boolean {
    for (const entry of this.entries.values()) {
      if (entry.data.kind !== 'door' || !entry.doorPivot) continue;
      const d = Math.hypot(pos.x - entry.data.posX, pos.z - entry.data.posZ);
      if (d < 4.5) {
        entry.data.isOpen = !entry.data.isOpen;
        return true;
      }
    }
    return false;
  }

  getNearestInteractable(pos: THREE.Vector3): { label: string; kind: 'door' | 'sofa'; key: string } | null {
    for (const entry of this.entries.values()) {
      const d = Math.hypot(pos.x - entry.data.posX, pos.z - entry.data.posZ);
      if (entry.data.kind === 'door' && d < 4.2) {
        return { label: `${entry.data.isOpen ? 'Close' : 'Open'} Door (E)`, kind: 'door', key: entry.data.objectKey };
      }
      if (entry.data.kind === 'sofa' && d < 3.0) {
        return { label: 'Sit on Sofa (E)', kind: 'sofa', key: entry.data.objectKey };
      }
    }
    return null;
  }

  getAllData(): PlacedBuilding[] {
    return Array.from(this.entries.values()).map((e) => e.data);
  }

  getSolidColliders(): Array<{ x: number; z: number; r: number }> {
    const out: Array<{ x: number; z: number; r: number }> = [];
    for (const e of this.entries.values()) {
      if (e.data.kind === 'wall' || e.data.kind === 'window_wall' || e.data.kind === 'house_shell' || e.data.kind === 'garden_tree') {
        out.push({ x: e.data.posX, z: e.data.posZ, r: e.data.kind === 'house_shell' ? 3.2 : 1.7 });
      }
    }
    return out;
  }

  update(dt: number) {
    // Smoothly animate interactive doors opening/closing
    for (const entry of this.entries.values()) {
      if (entry.doorPivot) {
        const target = entry.data.isOpen ? Math.PI * 0.56 : 0;
        entry.doorPivot.rotation.y = THREE.MathUtils.lerp(entry.doorPivot.rotation.y, target, Math.min(1, dt * 6));
      }
    }
  }
}
