import * as THREE from 'three';

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
}

interface ExpandingRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

export class VfxManager {
  private group = new THREE.Group();
  private particles: BurstParticle[] = [];
  private rings: ExpandingRing[] = [];
  private particlePool: THREE.Mesh[] = [];
  private ringPool: THREE.Mesh[] = [];
  private rainPoints: THREE.Points | null = null;
  private fireflies: THREE.Points | null = null;
  private auraMesh: THREE.Mesh | null = null;
  private auraTimer = 0;

  private readonly pGeo = new THREE.OctahedronGeometry(0.16, 0);
  private readonly rGeo = new THREE.RingGeometry(0.6, 0.92, 40);

  constructor(scene: THREE.Scene) {
    this.rGeo.rotateX(-Math.PI / 2);
    scene.add(this.group);

    // Pre-allocate small pools for mobile performance
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(
        this.pGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 1 })
      );
      m.visible = false;
      this.group.add(m);
      this.particlePool.push(m);
    }

    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        this.rGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        })
      );
      m.visible = false;
      this.group.add(m);
      this.ringPool.push(m);
    }

    this.initAmbientParticles();
    this.initAura();
  }

  private initAmbientParticles() {
    // Fireflies / floating Aether motes
    const fCount = 160;
    const fPos = new Float32Array(fCount * 3);
    for (let i = 0; i < fCount; i++) {
      fPos[i * 3] = (Math.random() - 0.5) * 190;
      fPos[i * 3 + 1] = 1 + Math.random() * 14;
      fPos[i * 3 + 2] = (Math.random() - 0.5) * 190;
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.fireflies = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        color: 0x7dd3fc,
        size: 0.42,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    this.group.add(this.fireflies);

    // Rain system (toggled by weather)
    const rCount = 550;
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 90;
      rPos[i * 3 + 1] = Math.random() * 35;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainPoints = new THREE.Points(
      rGeo,
      new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.22,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    this.rainPoints.visible = false;
    this.group.add(this.rainPoints);
  }

  private initAura() {
    this.auraMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 24, 18),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
        depthWrite: false,
      })
    );
    this.auraMesh.visible = false;
    this.group.add(this.auraMesh);
  }

  private getParticle(): THREE.Mesh | null {
    return this.particlePool.find((m) => !m.visible) ?? null;
  }

  private getRing(): THREE.Mesh | null {
    return this.ringPool.find((m) => !m.visible) ?? null;
  }

  spawnRing(pos: THREE.Vector3, colorHex: number, maxScale = 12, duration = 0.85) {
    const mesh = this.getRing();
    if (!mesh) return;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.92;
    mesh.position.set(pos.x, pos.y + 0.35, pos.z);
    mesh.scale.set(0.4, 0.4, 0.4);
    mesh.visible = true;
    this.rings.push({ mesh, life: 0, maxLife: duration, maxScale });
  }

  spawnBurst(pos: THREE.Vector3, colorHex: number, count = 20, speed = 7, gravity = 9, upBoost = 4) {
    for (let i = 0; i < count; i++) {
      const mesh = this.getParticle();
      if (!mesh) break;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      mesh.position.set(pos.x, pos.y + 1.0, pos.z);
      const scale0 = 0.7 + Math.random() * 1.1;
      mesh.scale.setScalar(scale0);
      mesh.visible = true;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.8) * speed;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, upBoost + Math.random() * 5, Math.sin(ang) * spd),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.65,
        gravity,
        scale0,
      });
    }
  }

  triggerPulse(pos: THREE.Vector3, colorHex = 0x38bdf8) {
    this.spawnRing(pos, colorHex, 15, 0.9);
    this.spawnRing(new THREE.Vector3(pos.x, pos.y + 0.5, pos.z), 0x818cf8, 10, 0.75);
    this.spawnBurst(pos, colorHex, 24, 8, 2, 2.5);
  }

  triggerDash(pos: THREE.Vector3) {
    this.spawnBurst(pos, 0x7dd3fc, 14, 4.5, 0.5, 0.5);
  }

  triggerAura(duration = 3.5) {
    this.auraTimer = duration;
    if (this.auraMesh) this.auraMesh.visible = true;
  }

  triggerAncientSense(pos: THREE.Vector3) {
    this.spawnRing(pos, 0xa855f7, 28, 1.4);
    this.spawnRing(pos, 0x38bdf8, 20, 1.1);
  }

  spawnSmoke(pos: THREE.Vector3, dark = false) {
    const mesh = this.getParticle();
    if (!mesh) return;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(dark ? 0x1f2937 : 0x94a3b8);
    mat.opacity = dark ? 0.72 : 0.45;
    mesh.position.set(pos.x + (Math.random() - 0.5) * 0.5, pos.y, pos.z + (Math.random() - 0.5) * 0.5);
    const scale0 = dark ? 1.85 : 1.35;
    mesh.scale.setScalar(scale0);
    mesh.visible = true;
    this.particles.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.8),
      life: 0,
      maxLife: 1.05,
      gravity: -0.6,
      scale0,
    });
  }

  triggerFightSpark(pos: THREE.Vector3, colorHex = 0xfbbf24) {
    this.spawnRing(pos, colorHex, 6.5, 0.42);
    this.spawnBurst(pos, colorHex, 16, 8.5, 6, 3.2);
  }

  triggerSplash(pos: THREE.Vector3) {
    this.spawnRing(pos, 0x7dd3fc, 5.5, 0.6);
    this.spawnBurst(pos, 0xbae6fd, 12, 4.5, 11, 4.2);
  }

  triggerTurboTrail(pos: THREE.Vector3) {
    this.spawnBurst(pos, 0x38bdf8, 3, 2.2, 0.5, 0.2);
  }

  triggerCelebration(pos: THREE.Vector3) {
    const palette = [0x38bdf8, 0xfbbf24, 0x34d399, 0xa855f7, 0xf472b6];
    this.spawnRing(pos, 0x38bdf8, 14, 1.1);
    this.spawnRing(pos, 0xfbbf24, 18, 1.35);
    palette.forEach((c, idx) => {
      window.setTimeout(() => {
        this.spawnBurst(pos, c, 14, 6.5, 6.5, 7.5);
      }, idx * 120);
    });
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3, weather: 'clear' | 'rain' | 'mist') {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * t);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.mesh.visible = false;
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const s = 0.6 + (1 - Math.pow(1 - t, 3)) * r.maxScale;
      r.mesh.scale.set(s, s, s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }

    // Aura shield around player
    if (this.auraMesh && this.auraTimer > 0) {
      this.auraTimer -= dt;
      this.auraMesh.position.set(playerPos.x, playerPos.y + 1.15, playerPos.z);
      this.auraMesh.rotation.y += dt * 1.4;
      const pulse = 1 + Math.sin(elapsed * 7) * 0.06;
      this.auraMesh.scale.setScalar(pulse);
      if (this.auraTimer <= 0) this.auraMesh.visible = false;
    }

    // Ambient fireflies gently bobbing
    if (this.fireflies) {
      this.fireflies.position.y = Math.sin(elapsed * 0.65) * 0.7;
      (this.fireflies.material as THREE.PointsMaterial).opacity = weather === 'rain' ? 0.25 : 0.62 + Math.sin(elapsed * 1.5) * 0.14;
    }

    // Rain following player
    if (this.rainPoints) {
      this.rainPoints.visible = weather === 'rain';
      if (this.rainPoints.visible) {
        this.rainPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
        const attr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) - dt * 28;
          if (y < -2) y = 32;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    }
  }
}
