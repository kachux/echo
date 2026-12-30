import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL, WORLD_HALF_SIZE, WORLD_LOCATIONS } from '../data/worldData';
import { buildCharacterRig, animateCharacter, applyMood, type AnimState, type CharacterRig } from './CharacterBuilder';
import { buildWorld, type WorldHandles } from './WorldBuilder';
import { VfxManager } from './VfxManager';
import type { CharacterKey, CharacterMood, GameSettings, MissionDef, PlayerSnapshot, RemotePlayer } from '../types';
import { audioEngine } from '../audio/AudioEngine';

export interface EchoEngineCallbacks {
  onSnapshot?: (snap: PlayerSnapshot) => void;
  onDiscoverLocation?: (locationKey: string, locationName: string) => void;
  onMissionTrigger?: (missionKey: string) => void;
  onInteractNpc?: (npcId: string, characterKey?: CharacterKey) => void;
  onAbilityUsed?: (ability: 'pulse' | 'dash' | 'aura' | 'sense', x: number, y: number, z: number) => void;
  onCinematicShot?: (shotIndex: number) => void;
  onCinematicComplete?: () => void;
  onMoveBroadcast?: (x: number, y: number, z: number, rotY: number, anim: string, mood: string) => void;
}

export class EchoEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private world: WorldHandles;
  private vfx: VfxManager;
  private playerRig: CharacterRig;
  private remoteRigs = new Map<string, { rig: CharacterRig; targetPos: THREE.Vector3; targetRotY: number; anim: AnimState }>();

  private rafId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private frameCounter = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private snapshotTimer = 0;
  private broadcastTimer = 0;
  private footstepTimer = 0;

  // Player physics state
  private pos = new THREE.Vector3(0, 0, 18);
  private vel = new THREE.Vector3();
  private rotY = Math.PI;
  private isGrounded = true;
  private health = 100;
  private energy = 100;
  private anim: AnimState = 'idle';
  private danceTimer = 0;
  private abilityAnimTimer = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3();
  private landTimer = 0;

  // Camera
  private camYaw = Math.PI;
  private camPitch = 0.28;
  private camDist = 9.2;
  private mode: 'menu' | 'cinematic' | 'playing' | 'celebration' | 'dialogue' = 'menu';
  private cinematicTime = 0;
  private cinematicShot = -1;
  private dialogueFocus: { x: number; y: number; z: number; distance?: number; height?: number } | null = null;

  // Environment
  private timeOfDay = 18.8; // Golden-blue twilight for gorgeous 2026 look
  private weather: 'clear' | 'rain' | 'mist' = 'clear';
  private discovered = new Set<string>(['meridian_plaza']);
  private activeMission: MissionDef | null = null;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchSprint = false;
  private pointerDown = false;
  private lastPtrX = 0;
  private lastPtrY = 0;

  private settings: GameSettings;
  private callbacks: EchoEngineCallbacks;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EchoEngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070d20);
    this.fog = new THREE.FogExp2(0x0b1530, 0.0082);
    this.scene.fog = this.fog;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.2, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(w, h);
    this.applyGraphicsSettings(settings);
    container.appendChild(this.renderer.domElement);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x1a263b, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(45, 72, 38);
    this.sunLight.castShadow = settings.graphicsQuality !== 'low';
    this.sunLight.shadow.mapSize.set(settings.graphicsQuality === 'ultra' ? 2048 : 1024, settings.graphicsQuality === 'ultra' ? 2048 : 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const sc = 85;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Subtle cool rim light
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.6);
    rim.position.set(-40, 28, -50);
    this.scene.add(rim);

    // Build World, VFX, and Kael!
    this.world = buildWorld(this.scene);
    this.vfx = new VfxManager(this.scene);

    this.playerRig = buildCharacterRig('kael');
    applyMood(this.playerRig, 'determined');
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z);
    this.playerRig.root.position.copy(this.pos);
    this.scene.add(this.playerRig.root);

    this.bindEvents();
    this.loop();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const code = e.code;
    this.keys.add(code);
    if (this.mode !== 'playing') return;

    if (code === 'Space') {
      e.preventDefault();
      this.jump();
    } else if (code === 'KeyE') {
      this.interact();
    } else if (code === 'KeyQ') {
      this.useAbility('pulse');
    } else if (code === 'KeyR') {
      this.useAbility('dash');
    } else if (code === 'KeyF') {
      this.useAbility('aura');
    } else if (code === 'KeyV') {
      this.useAbility('sense');
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    this.pointerDown = true;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.pointerDown || this.mode !== 'playing') return;
    const dx = e.clientX - this.lastPtrX;
    const dy = e.clientY - this.lastPtrY;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
    this.rotateCamera(dx, dy);
  };

  private handlePointerUp = () => {
    this.pointerDown = false;
  };

  rotateCamera(dx: number, dy: number) {
    const sens = 0.0052 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.08, 1.05);
  }

  setJoystick(x: number, y: number) {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  setTouchSprint(active: boolean) {
    this.touchSprint = active;
  }

  applyGraphicsSettings(settings: GameSettings) {
    this.settings = settings;
    const dprCap = settings.graphicsQuality === 'low' ? 1 : settings.graphicsQuality === 'medium' ? 1.35 : settings.graphicsQuality === 'high' ? 1.75 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap) * settings.resolutionScale;
    this.renderer.setPixelRatio(Math.max(0.5, dpr));
    this.renderer.shadowMap.enabled = settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = settings.graphicsQuality === 'ultra' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
  }

  setMode(mode: 'menu' | 'cinematic' | 'playing' | 'celebration' | 'dialogue') {
    this.mode = mode;
    if (mode === 'cinematic') {
      this.cinematicTime = 0;
      this.cinematicShot = -1;
      applyMood(this.playerRig, 'mysterious');
    } else if (mode === 'celebration') {
      this.danceTimer = 4.6;
      applyMood(this.playerRig, 'happy');
      this.vfx.triggerCelebration(this.pos);
    } else if (mode === 'playing') {
      this.dialogueFocus = null;
      applyMood(this.playerRig, 'determined');
    }
  }

  setDialogueFocus(focus: { x: number; y: number; z: number; distance?: number; height?: number } | null) {
    this.dialogueFocus = focus;
  }

  setWeather(weather: 'clear' | 'rain' | 'mist') {
    this.weather = weather;
  }

  setTimeOfDay(hour: number) {
    this.timeOfDay = ((hour % 24) + 24) % 24;
  }

  setPlayerCharacter(key: CharacterKey) {
    if (this.playerRig.characterKey === key) return;
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildCharacterRig(key);
    this.playerRig.root.position.copy(this.pos);
    this.playerRig.root.rotation.y = this.rotY;
    this.scene.add(this.playerRig.root);
  }

  setPlayerPosition(x: number, z: number) {
    this.pos.set(x, getTerrainHeight(x, z), z);
    this.vel.set(0, 0, 0);
    this.playerRig.root.position.copy(this.pos);
  }

  setDiscoveredLocations(keys: string[]) {
    this.discovered = new Set(keys);
  }

  setActiveMission(mission: MissionDef | null) {
    this.activeMission = mission;
    if (mission) {
      this.world.setMissionBeacon(mission.targetX, mission.targetZ, true);
    } else {
      this.world.setMissionBeacon(0, 0, false);
    }
  }

  jump() {
    if (!this.isGrounded) return;
    this.vel.y = 10.6;
    this.isGrounded = false;
    audioEngine.playJump();
  }

  useAbility(kind: 'pulse' | 'dash' | 'aura' | 'sense') {
    const cost = kind === 'pulse' ? 20 : kind === 'dash' ? 18 : kind === 'aura' ? 28 : 12;
    if (this.energy < cost) return;
    this.energy = Math.max(0, this.energy - cost);
    this.abilityAnimTimer = 0.5;
    audioEngine.playAbility(kind);

    if (kind === 'pulse') {
      this.vfx.triggerPulse(this.pos, 0x38bdf8);
      // Check if active mission requires Aether Pulse at target!
      if (this.activeMission) {
        const d = Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ);
        if (d <= this.activeMission.targetRadius + 5) {
          this.callbacks.onMissionTrigger?.(this.activeMission.key);
        }
      }
    } else if (kind === 'dash') {
      this.dashTimer = 0.24;
      this.dashDir.set(Math.sin(this.rotY), 0, Math.cos(this.rotY));
      this.vfx.triggerDash(this.pos);
    } else if (kind === 'aura') {
      this.vfx.triggerAura(4.0);
    } else if (kind === 'sense') {
      this.vfx.triggerAncientSense(this.pos);
    }

    this.callbacks.onAbilityUsed?.(kind, this.pos.x, this.pos.y, this.pos.z);
  }

  interact() {
    // Priority 1: Active mission target
    if (this.activeMission) {
      const dist = Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ);
      if (dist <= this.activeMission.targetRadius + 3) {
        this.callbacks.onMissionTrigger?.(this.activeMission.key);
        return;
      }
    }

    // Priority 2: Nearby Story NPC
    for (const npc of this.world.npcs) {
      if (!npc.isStoryCharacter) continue;
      const d = Math.hypot(this.pos.x - npc.rig.root.position.x, this.pos.z - npc.rig.root.position.z);
      if (d < 6.5) {
        this.callbacks.onInteractNpc?.(npc.id, npc.characterKey);
        return;
      }
    }
  }

  triggerCelebration() {
    this.danceTimer = 4.6;
    applyMood(this.playerRig, 'happy');
    this.vfx.triggerCelebration(this.pos);
  }

  // --- Multiplayer Remote Players ---
  syncRemotePlayers(players: RemotePlayer[], selfUserId?: string) {
    const keep = new Set<string>();
    for (const p of players) {
      if (p.userId === selfUserId) continue;
      keep.add(p.userId);
      let entry = this.remoteRigs.get(p.userId);
      if (!entry) {
        const rig = buildCharacterRig(p.characterKey || 'kael', { label: p.displayName || p.username });
        rig.root.position.set(p.x, p.y, p.z);
        this.scene.add(rig.root);
        entry = { rig, targetPos: new THREE.Vector3(p.x, p.y, p.z), targetRotY: p.rotY, anim: 'idle' };
        this.remoteRigs.set(p.userId, entry);
      }
      entry.targetPos.set(p.x, p.y, p.z);
      entry.targetRotY = p.rotY;
      entry.anim = (p.anim as AnimState) || 'idle';
      applyMood(entry.rig, (p.mood as CharacterMood) || 'neutral');
    }
    for (const [id, entry] of this.remoteRigs) {
      if (!keep.has(id)) {
        this.scene.remove(entry.rig.root);
        this.remoteRigs.delete(id);
      }
    }
  }

  triggerRemoteAbility(x: number, y: number, z: number, ability: string) {
    const p = new THREE.Vector3(x, y, z);
    if (ability === 'pulse') this.vfx.triggerPulse(p, 0xa855f7);
    else if (ability === 'sense') this.vfx.triggerAncientSense(p);
    else this.vfx.triggerDash(p);
  }

  clearRemotePlayers() {
    for (const entry of this.remoteRigs.values()) {
      this.scene.remove(entry.rig.root);
    }
    this.remoteRigs.clear();
  }

  private updateDayNight(dt: number) {
    if (this.mode === 'playing') {
      this.timeOfDay = (this.timeOfDay + dt * 0.03) % 24;
    }
    const ang = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(ang);
    this.sunLight.position.set(Math.cos(ang) * 90, Math.max(12, sunElev * 85 + 22), 45);

    const sky = new THREE.Color();
    if (sunElev > 0.25) {
      sky.setHex(0x132b54); // Crisp 2026 twilight-day
      this.sunLight.intensity = 2.0;
      this.hemiLight.intensity = 0.95;
      this.fog.density = this.weather === 'mist' ? 0.017 : 0.0068;
    } else if (sunElev > -0.1) {
      sky.setHex(0x1b1d3d); // Dusk amber-violet
      this.sunLight.intensity = 1.15;
      this.hemiLight.intensity = 0.7;
      this.fog.density = this.weather === 'mist' ? 0.018 : 0.008;
    } else {
      sky.setHex(0x050a1b); // Deep atmospheric night
      this.sunLight.intensity = 0.52;
      this.hemiLight.intensity = 0.5;
      this.fog.density = this.weather === 'mist' ? 0.019 : 0.009;
    }

    if (this.weather === 'rain') sky.multiplyScalar(0.75);
    this.scene.background = sky;
    this.fog.color.copy(sky);
  }

  private updateCinematic(dt: number) {
    this.cinematicTime += dt;
    const t = this.cinematicTime;
    let shot = 0;

    if (t < 4.5) {
      shot = 0; // Reveal 2026 modern city skyline from high sky
      const p = t / 4.5;
      this.camera.position.set(-48 + p * 36, 36 - p * 14, 52 - p * 22);
      this.camera.lookAt(-6, 8, -4);
    } else if (t < 8.5) {
      shot = 1; // Sweep across Silver Bridge, River, Mountains & Forest
      const p = (t - 4.5) / 4;
      this.camera.position.set(-18 + p * 44, 18, -5 + p * -12);
      this.camera.lookAt(6, 3, -52);
    } else if (t < 12.5) {
      shot = 2; // Hero reveal: Kael standing alone in Meridian Plaza
      const p = (t - 8.5) / 4;
      this.pos.set(0, getTerrainHeight(0, 18), 18);
      this.playerRig.root.position.copy(this.pos);
      this.playerRig.root.rotation.y = Math.PI * 0.88;
      this.camera.position.set(-4.5 + p * 8.5, this.pos.y + 2.4, this.pos.z + 5.2);
      this.camera.lookAt(this.pos.x, this.pos.y + 1.65, this.pos.z);
    } else if (t < 15.8) {
      shot = 3; // Lyra in Whisper Forest glow
      const p = (t - 12.5) / 3.3;
      this.camera.position.set(-60 + p * 3, getTerrainHeight(-64, -42) + 2.8, -36 - p * 1.5);
      this.camera.lookAt(-64, getTerrainHeight(-64, -42) + 1.5, -42);
    } else if (t < 18.8) {
      shot = 4; // Darius on Silver Bridge
      const p = (t - 15.8) / 3;
      this.camera.position.set(6.5 - p * 3, 4.4, -20);
      this.camera.lookAt(2.2, 2.8, -26);
    } else if (t < 21.8) {
      shot = 5; // Nox at Abandoned Facility
      const p = (t - 18.8) / 3;
      this.camera.position.set(56 + p * 3, getTerrainHeight(60, -10) + 3.0, -3.5);
      this.camera.lookAt(60, getTerrainHeight(60, -10) + 1.6, -10);
    } else if (t < 24.8) {
      shot = 6; // Ragnar at Iron Ridge overlooking Hidden Vault
      const ry = getTerrainHeight(46, -71);
      this.camera.position.set(41, ry + 3.5, -64);
      this.camera.lookAt(46, ry + 1.8, -71);
    } else if (t < 29.5) {
      shot = 7; // Dramatic Title Reveal behind Kael
      const p = (t - 24.8) / 4.7;
      this.camera.position.set(0, this.pos.y + 5.2 + p * 4, this.pos.z + 11 + p * 10);
      this.camera.lookAt(0, this.pos.y + 4, -28);
    } else {
      this.callbacks.onCinematicComplete?.();
      return;
    }

    if (shot !== this.cinematicShot) {
      this.cinematicShot = shot;
      this.callbacks.onCinematicShot?.(shot);
    }
  }

  private updateMenuCamera(elapsed: number) {
    const px = this.pos.x;
    const py = this.pos.y;
    const pz = this.pos.z;
    this.camera.position.set(px + Math.sin(elapsed * 0.22) * 5.8, py + 2.8 + Math.sin(elapsed * 0.35) * 0.35, pz + 6.4);
    this.camera.lookAt(px, py + 1.6, pz - 1);
    animateCharacter(this.playerRig, 'idle', elapsed, 0.016);
  }

  private updatePlaying(dt: number) {
    // Energy regeneration
    this.energy = Math.min(100, this.energy + dt * 11);

    // Combine keyboard + mobile virtual joystick
    let moveX = this.joyX;
    let moveZ = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && mag > 0.2;
    const moveSpeed = sprinting ? 14.5 : mag > 0.65 ? 9.6 : 5.4;

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.pos.x += this.dashDir.x * 26 * dt;
      this.pos.z += this.dashDir.z * 26 * dt;
    } else if (mag > 0.08 && this.danceTimer <= 0) {
      // Camera-relative movement direction
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const wx = rightX * moveX + forwardX * -moveZ;
      const wz = rightZ * moveX + forwardZ * -moveZ;

      this.pos.x += wx * moveSpeed * dt;
      this.pos.z += wz * moveSpeed * dt;

      const targetYaw = Math.atan2(wx, wz);
      let diff = targetYaw - this.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.rotY += diff * Math.min(1, dt * 11);

      if (this.isGrounded) {
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          audioEngine.playFootstep(sprinting);
          this.footstepTimer = sprinting ? 0.26 : mag > 0.65 ? 0.36 : 0.48;
        }
      }
    }

    // World bounds clamp
    const lim = WORLD_HALF_SIZE - 8;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -lim, lim);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -lim, lim);

    // Gravity & ground collision
    const wasGrounded = this.isGrounded;
    this.vel.y -= 26 * dt;
    this.pos.y += this.vel.y * dt;
    const groundY = Math.max(WATER_LEVEL + 0.02, getTerrainHeight(this.pos.x, this.pos.z));
    if (this.pos.y <= groundY) {
      this.pos.y = groundY;
      if (!wasGrounded && this.vel.y < -5) {
        this.landTimer = 0.16;
      }
      this.vel.y = 0;
      this.isGrounded = true;
    }

    // Select character animation state
    if (this.danceTimer > 0) {
      this.danceTimer -= dt;
      this.anim = 'dance';
    } else if (this.abilityAnimTimer > 0) {
      this.abilityAnimTimer -= dt;
      this.anim = 'ability';
    } else if (!this.isGrounded) {
      this.anim = 'jump';
    } else if (this.landTimer > 0) {
      this.landTimer -= dt;
      this.anim = 'land';
    } else if (mag > 0.08) {
      this.anim = sprinting ? 'sprint' : mag > 0.65 ? 'run' : 'walk';
    } else {
      this.anim = 'idle';
    }

    this.playerRig.root.position.copy(this.pos);
    this.playerRig.root.rotation.y = this.rotY;
    animateCharacter(this.playerRig, this.anim, this.elapsed, dt);

    // Location discovery & mission auto-check
    for (const loc of WORLD_LOCATIONS) {
      if (!this.discovered.has(loc.key)) {
        const d = Math.hypot(this.pos.x - loc.x, this.pos.z - loc.z);
        if (d < loc.radius) {
          this.discovered.add(loc.key);
          audioEngine.playDiscover();
          this.callbacks.onDiscoverLocation?.(loc.key, loc.name);
        }
      }
    }

    // Auto-complete mission when reaching target if no special ability required
    if (this.activeMission && !this.activeMission.requireAbility) {
      const dm = Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ);
      if (dm < this.activeMission.targetRadius * 0.72) {
        this.callbacks.onMissionTrigger?.(this.activeMission.key);
      }
    }

    // Smooth third-person orbit camera (or showcase camera during victory dance!)
    if (this.danceTimer > 0) {
      const orbitAng = this.elapsed * 0.75;
      this.camera.position.lerp(
        new THREE.Vector3(this.pos.x + Math.sin(orbitAng) * 5.2, this.pos.y + 2.5, this.pos.z + Math.cos(orbitAng) * 5.2),
        Math.min(1, dt * 4)
      );
      this.camera.lookAt(this.pos.x, this.pos.y + 1.5, this.pos.z);
    } else {
      const cx = this.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      const cz = this.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
      const groundAtCam = getTerrainHeight(cx, cz);
      const cy = Math.max(groundAtCam + 1.4, this.pos.y + 2.0 + Math.sin(this.camPitch) * this.camDist);
      this.camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 10));
      this.camera.lookAt(this.pos.x, this.pos.y + 1.65, this.pos.z);
    }

    // Broadcast movement for Socket.IO multiplayer (~12 Hz)
    this.broadcastTimer += dt;
    if (this.broadcastTimer >= 0.085) {
      this.broadcastTimer = 0;
      this.callbacks.onMoveBroadcast?.(this.pos.x, this.pos.y, this.pos.z, this.rotY, this.anim, this.playerRig.mood);
    }
  }

  private getNearbyPrompt(): { label?: string; type?: 'mission' | 'npc' | 'location'; id?: string } {
    if (this.activeMission) {
      const d = Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ);
      if (d < this.activeMission.targetRadius + 4) {
        return {
          label: this.activeMission.requireAbility ? `Use Aether Pulse (Q) — ${this.activeMission.title}` : `Interact (E) — ${this.activeMission.title}`,
          type: 'mission',
          id: this.activeMission.key,
        };
      }
    }
    for (const npc of this.world.npcs) {
      if (!npc.isStoryCharacter) continue;
      const d = Math.hypot(this.pos.x - npc.rig.root.position.x, this.pos.z - npc.rig.root.position.z);
      if (d < 6.5) {
        return { label: `Talk to ${npc.name} (E)`, type: 'npc', id: npc.id };
      }
    }
    return {};
  }

  private loop = () => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.frameCounter++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.frameCounter / this.fpsAccum);
      this.frameCounter = 0;
      this.fpsAccum = 0;
    }

    this.updateDayNight(dt);
    this.world.updateWorld(dt, this.elapsed, this.timeOfDay);
    this.vfx.update(dt, this.elapsed, this.pos, this.weather);

    // Smooth remote players
    for (const entry of this.remoteRigs.values()) {
      entry.rig.root.position.lerp(entry.targetPos, Math.min(1, dt * 10));
      entry.rig.root.rotation.y = THREE.MathUtils.lerp(entry.rig.root.rotation.y, entry.targetRotY, Math.min(1, dt * 10));
      animateCharacter(entry.rig, entry.anim, this.elapsed, dt);
    }

    if (this.mode === 'cinematic') {
      this.updateCinematic(dt);
    } else if (this.mode === 'menu') {
      this.updateMenuCamera(this.elapsed);
    } else if (this.mode === 'celebration') {
      this.danceTimer -= dt;
      animateCharacter(this.playerRig, 'dance', this.elapsed, dt);
      const orbitAng = this.elapsed * 0.85;
      this.camera.position.lerp(
        new THREE.Vector3(this.pos.x + Math.sin(orbitAng) * 5.0, this.pos.y + 2.4, this.pos.z + Math.cos(orbitAng) * 5.0),
        Math.min(1, dt * 4)
      );
      this.camera.lookAt(this.pos.x, this.pos.y + 1.5, this.pos.z);
    } else if (this.mode === 'dialogue') {
      animateCharacter(this.playerRig, 'idle', this.elapsed, dt);
      if (this.dialogueFocus) {
        const d = this.dialogueFocus.distance ?? 5.5;
        const h = this.dialogueFocus.height ?? 2.3;
        this.camera.position.lerp(new THREE.Vector3(this.dialogueFocus.x + Math.sin(this.elapsed * 0.3) * 1.4, this.dialogueFocus.y + h, this.dialogueFocus.z + d), Math.min(1, dt * 3.5));
        this.camera.lookAt(this.dialogueFocus.x, this.dialogueFocus.y + 1.5, this.dialogueFocus.z);
      }
    } else {
      this.updatePlaying(dt);
    }

    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot ~10 Hz
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.1) {
      this.snapshotTimer = 0;
      const near = this.getNearbyPrompt();
      this.callbacks.onSnapshot?.({
        x: this.pos.x,
        y: this.pos.y,
        z: this.pos.z,
        rotY: this.rotY,
        health: Math.round(this.health),
        energy: Math.round(this.energy),
        speed: Math.hypot(this.joyX, this.joyY),
        isGrounded: this.isGrounded,
        isSprinting: this.anim === 'sprint',
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        nearbyLabel: near.label,
        nearbyType: near.type,
        nearbyId: near.id,
        fps: this.currentFps,
      });
    }
  };

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
