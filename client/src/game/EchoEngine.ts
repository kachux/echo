import * as THREE from 'three';
import { getTerrainHeight, getWalkableFloorHeight, isOnVillaBalcony, getVillaBalconyHeight, WATER_LEVEL, WORLD_HALF_SIZE, WORLD_LOCATIONS } from '../data/worldData';
import { WORLD_INTERACTABLES } from '../data/gameplayData';
import { buildCharacterRig, animateCharacter, applyMood, type AnimState, type CharacterRig } from './CharacterBuilder';
import { buildWorld, type WorldHandles } from './WorldBuilder';
import { VfxManager } from './VfxManager';
import { BuildManager } from './BuildManager';
import { VehicleSystem, STATIC_WORLD_COLLIDERS, MANSION_WALL_COLLIDERS, type DrivableVehicle } from './VehicleSystem';
import type { CharacterKey, CharacterMood, GameSettings, MissionDef, PlacedBuilding, PlayerSnapshot, RemotePlayer } from '../types';
import { audioEngine } from '../audio/AudioEngine';

export interface EchoEngineCallbacks {
  onSnapshot?: (snap: PlayerSnapshot) => void;
  onDiscoverLocation?: (locationKey: string, locationName: string) => void;
  onMissionTrigger?: (missionKey: string) => void;
  onInteractNpc?: (npcId: string, characterKey?: CharacterKey) => void;
  onWorldInteract?: (kind: 'cafe' | 'garage' | 'shop_door' | 'elevator' | 'bed' | 'home_meal' | 'wardrobe' | 'balcony') => void;
  onAbilityUsed?: (ability: 'pulse' | 'dash' | 'aura' | 'sense', x: number, y: number, z: number) => void;
  onCinematicShot?: (shotIndex: number) => void;
  onCinematicComplete?: () => void;
  onMoveBroadcast?: (x: number, y: number, z: number, rotY: number, anim: string, mood: string) => void;
  onDamageEvent?: (label: string, color: string) => void;
  onWasted?: () => void;
  onArrested?: () => void;
  onWantedChange?: (level: number) => void;
  onBuildingPlaced?: (b: PlacedBuilding) => void;
  onBuildingRemoved?: (objectKey: string) => void;
  onVehicleDamage?: (vehicleKey: string, health: number, x: number, z: number) => void;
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
  private builder: BuildManager;
  private vehicleSys: VehicleSystem;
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
  private engineSoundTimer = 0;
  private sirenTimer = 0;
  private policeCatchTimer = 0;
  private lastSafePos = new THREE.Vector3(-94, 0, 84);

  // Player starts right outside the open glass entrance of Kael's Giant Villa facing his driveway & supercar!
  private pos = new THREE.Vector3(-94, 0, 84);
  private vel = new THREE.Vector3();
  private rotY = Math.PI * -0.5;
  private isGrounded = true;
  private fallStartY = 0;
  private health = 100;
  private oxygen = 100;
  private inWater = false;
  private wasInWater = false;
  private energy = 100;
  private isDead = false;
  private isSitting = false;
  private isSpeaking = false;
  private damageFlash = 0;
  private regenDelay = 0;
  private shakeTimer = 0;
  private shakeMag = 0;
  private elevatorTargetY: number | null = null;

  // Vehicle & Wanted state
  private currentVehicle: DrivableVehicle | null = null;
  private wantedLevel = 0;
  private buildMode = false;

  // Anim state
  private anim: AnimState = 'idle';
  private danceTimer = 0;
  private abilityAnimTimer = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3();
  private landTimer = 0;

  // Camera
  private camYaw = Math.PI * -0.5;
  private camPitch = 0.26;
  private camDist = 9.4;
  private camPreset = 0; // 0: Normal, 1: Close, 2: Wide Cinematic
  private mode: 'menu' | 'cinematic' | 'playing' | 'celebration' | 'dialogue' | 'wasted' = 'menu';
  private cinematicTime = 0;
  private cinematicShot = -1;
  private dialogueFocus: { x: number; y: number; z: number; distance?: number; height?: number } | null = null;

  // Environment
  private timeOfDay = 18.8;
  private weather: 'clear' | 'rain' | 'mist' = 'clear';
  private discovered = new Set<string>(['meridian_plaza']);
  private activeMission: MissionDef | null = null;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private driveThrottle = 0;
  private driveSteer = 0;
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
    this.scene.background = new THREE.Color(0x09142b);
    this.fog = new THREE.FogExp2(0x0d1b38, 0.0034);
    this.scene.fog = this.fog;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.2, 980);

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

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.6);
    rim.position.set(-40, 28, -50);
    this.scene.add(rim);

    this.world = buildWorld(this.scene);
    this.vfx = new VfxManager(this.scene);
    this.builder = new BuildManager(this.scene);
    this.vehicleSys = new VehicleSystem(this.scene);

    this.playerRig = buildCharacterRig('kael');
    applyMood(this.playerRig, 'determined');
    this.pos.y = getTerrainHeight(this.pos.x, this.pos.z);
    this.lastSafePos.copy(this.pos);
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
    if (this.mode !== 'playing' || this.isDead) return;

    if (this.buildMode) {
      if (code === 'KeyQ') this.builder.rotatePreview(-Math.PI / 4);
      else if (code === 'KeyR') this.builder.rotatePreview(Math.PI / 4);
      else if (code === 'Enter' || code === 'KeyE') this.confirmBuildPlacement();
      else if (code === 'Backspace' || code === 'Delete') this.deleteNearestBuilding();
      return;
    }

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
    } else if (code === 'KeyH' && this.currentVehicle) {
      audioEngine.playHorn();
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
    const sens = 0.005 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.08, 1.05);
  }

  setJoystick(x: number, y: number) {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  setDriveInput(throttle: number, steer: number) {
    this.driveThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
    this.driveSteer = THREE.MathUtils.clamp(steer, -1, 1);
  }

  skipTimeOfDay() {
    // Jump smoothly between Morning (08:00), Day (13:00), Sunset (18:15), and Night (23:00)
    if (this.timeOfDay < 10) this.timeOfDay = 13.0;
    else if (this.timeOfDay < 16) this.timeOfDay = 18.25;
    else if (this.timeOfDay < 20.5) this.timeOfDay = 23.0;
    else this.timeOfDay = 7.75;
  }

  setTouchSprint(active: boolean) {
    this.touchSprint = active;
  }

  setSpeaking(speaking: boolean) {
    this.isSpeaking = speaking;
  }

  applyGraphicsSettings(settings: GameSettings) {
    this.settings = settings;
    // Smart adaptive DPR cap reduces lag & stutters dramatically on mobile/many players
    const dprCap = settings.graphicsQuality === 'low' ? 0.9 : settings.graphicsQuality === 'medium' ? 1.15 : settings.graphicsQuality === 'high' ? 1.4 : 1.75;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap) * settings.resolutionScale;
    this.renderer.setPixelRatio(Math.max(0.5, dpr));
    this.renderer.shadowMap.enabled = settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = settings.graphicsQuality === 'ultra' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
  }

  setMode(mode: 'menu' | 'cinematic' | 'playing' | 'celebration' | 'dialogue' | 'wasted') {
    this.mode = mode;
    if (mode === 'cinematic') {
      this.cinematicTime = 0;
      this.cinematicShot = -1;
      applyMood(this.playerRig, 'mysterious');
    } else if (mode === 'celebration') {
      this.danceTimer = 5.2;
      applyMood(this.playerRig, 'happy');
      this.vfx.triggerCelebration(this.pos);
    } else if (mode === 'wasted') {
      this.isDead = true;
      this.currentVehicle = null;
      this.playerRig.root.visible = true;
      applyMood(this.playerRig, 'sad');
      audioEngine.playWasted();
    } else if (mode === 'playing') {
      this.dialogueFocus = null;
      this.isDead = false;
      applyMood(this.playerRig, 'determined');
    }
  }

  setDialogueFocus(focus: { x: number; y: number; z: number; distance?: number; height?: number } | null) {
    this.dialogueFocus = focus;
  }

  setWeather(weather: 'clear' | 'rain' | 'mist') {
    this.weather = weather;
  }

  cycleCameraPreset(): string {
    this.camPreset = (this.camPreset + 1) % 3;
    if (this.camPreset === 0) { this.camDist = 9.4; this.camPitch = 0.26; return 'Normal Cam'; }
    if (this.camPreset === 1) { this.camDist = 6.2; this.camPitch = 0.2; return 'Close Cam'; }
    this.camDist = 14.5; this.camPitch = 0.36; return 'Wide Cam';
  }

  cycleWeather(): 'clear' | 'rain' | 'mist' {
    const next: 'clear' | 'rain' | 'mist' = this.weather === 'clear' ? 'rain' : this.weather === 'rain' ? 'mist' : 'clear';
    this.weather = next;
    return next;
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
    if (this.currentVehicle) {
      this.currentVehicle = null;
      this.playerRig.root.visible = true;
    }
    this.isSitting = false;
    this.elevatorTargetY = null;
    const y = getTerrainHeight(x, z);
    this.pos.set(x, y, z);
    this.lastSafePos.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.playerRig.root.position.copy(this.pos);
  }

  setHealth(val: number) {
    this.health = Math.max(0, Math.min(100, val));
  }

  healPlayer(amount: number) {
    this.health = Math.min(100, this.health + amount);
    this.callbacks.onDamageEvent?.(`+${amount} HP`, '#34d399');
  }

  takeDamage(amount: number, reason: string) {
    if (this.isDead || amount <= 0) return;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = 1.0;
    this.regenDelay = 6.5;
    this.shakeTimer = 0.28;
    this.shakeMag = Math.min(0.65, amount * 0.025);
    audioEngine.playHurt();
    this.callbacks.onDamageEvent?.(`-${amount} HP • ${reason}`, '#f87171');
    if (this.health <= 0) {
      this.setMode('wasted');
      this.callbacks.onWasted?.();
    }
  }

  respawn(toCheckpoint = false) {
    this.isDead = false;
    this.health = 100;
    this.oxygen = 100;
    this.energy = 100;
    this.damageFlash = 0;
    this.currentVehicle = null;
    this.playerRig.root.visible = true;
    this.isSitting = false;
    if (toCheckpoint) {
      this.pos.copy(this.lastSafePos);
    } else {
      this.setPlayerPosition(-94, 84); // Kael's Villa doorway!
    }
    this.setMode('playing');
  }

  setWantedLevel(level: number) {
    const clamped = Math.max(0, Math.min(5, level));
    if (clamped !== this.wantedLevel) {
      this.wantedLevel = clamped;
      this.callbacks.onWantedChange?.(clamped);
    }
  }

  // Arcade non-graphic action combat (slap / kick / sci-fi energy blaster!)
  performFight(kind: 'slap' | 'kick' | 'blaster') {
    if (this.isDead || this.currentVehicle) return;
    this.isSitting = false;
    this.abilityAnimTimer = kind === 'kick' ? 0.52 : 0.36;
    audioEngine.playFightHit(kind);

    const strikeX = this.pos.x + Math.sin(this.rotY) * (kind === 'blaster' ? 6.5 : 2.8);
    const strikeZ = this.pos.z + Math.cos(this.rotY) * (kind === 'blaster' ? 6.5 : 2.8);
    const sparkPos = new THREE.Vector3(strikeX, this.pos.y + 1.0, strikeZ);
    const col = kind === 'blaster' ? 0x38bdf8 : kind === 'kick' ? 0xf59e0b : 0xf472b6;
    this.vfx.triggerFightSpark(sparkPos, col);
    this.shakeTimer = 0.16;
    this.shakeMag = kind === 'kick' ? 0.35 : 0.2;

    // Knockback reaction on nearby non-story NPCs + raises Crime Stars!
    let hitAny = false;
    for (const npc of this.world.npcs) {
      if (npc.isStoryCharacter) continue;
      const d = Math.hypot(npc.rig.root.position.x - strikeX, npc.rig.root.position.z - strikeZ);
      if (d < (kind === 'blaster' ? 4.8 : 3.6)) {
        hitAny = true;
        npc.homeX += Math.sin(this.rotY) * 3.8;
        npc.homeZ += Math.cos(this.rotY) * 3.8;
        applyMood(npc.rig, 'surprised');
        this.callbacks.onDamageEvent?.(kind === 'blaster' ? 'ZAP! +1 ★' : kind === 'kick' ? 'KICK! +1 ★' : 'SLAP! +1 ★', '#fbbf24');
      }
    }
    if (hitAny) {
      this.setWantedLevel(Math.min(5, this.wantedLevel + 1));
    }
  }

  // --- Sandbox Building API ---
  setBuildMode(enabled: boolean, kind: string | null) {
    this.buildMode = enabled;
    this.builder.setBuildMode(enabled, kind);
  }

  rotateBuildPreview(delta = Math.PI / 4) {
    this.builder.rotatePreview(delta);
  }

  confirmBuildPlacement(): PlacedBuilding | null {
    const placed = this.builder.confirmPlacement();
    if (placed) {
      audioEngine.playBuildPlace();
      this.vfx.spawnBurst(new THREE.Vector3(placed.posX, placed.posY, placed.posZ), 0x34d399, 12, 4, 5, 3);
      this.callbacks.onBuildingPlaced?.(placed);
    }
    return placed;
  }

  deleteNearestBuilding(): string | null {
    const key = this.builder.deleteNearest(this.pos);
    if (key) {
      audioEngine.playUiClick();
      this.callbacks.onBuildingRemoved?.(key);
    }
    return key;
  }

  loadBuildings(list: PlacedBuilding[]) {
    this.builder.loadAll(list);
  }

  addRemoteBuilding(b: PlacedBuilding) {
    this.builder.addObject(b);
  }

  removeRemoteBuilding(objectKey: string) {
    this.builder.removeObject(objectKey);
  }

  // --- Vehicles API ---
  spawnOwnedVehicle(vehicleKey: string) {
    const px = this.pos.x + Math.sin(this.rotY) * 5.2;
    const pz = this.pos.z + Math.cos(this.rotY) * 5.2;
    const v = this.vehicleSys.spawnVehicle(vehicleKey, px, pz, this.rotY);
    this.vfx.spawnRing(new THREE.Vector3(px, getTerrainHeight(px, pz), pz), 0x38bdf8, 10, 0.75);
    return v;
  }

  // One-tap Ride Car button: hop straight into nearest car or summon one right beside you!
  rideNearestOrSummonCar() {
    if (this.currentVehicle) {
      this.interact();
      return;
    }
    const near = this.vehicleSys.getNearestVehicle(this.pos, 18);
    if (near) {
      this.currentVehicle = near;
      this.playerRig.root.visible = false;
      audioEngine.playDoor();
      return;
    }
    const spawned = this.spawnOwnedVehicle('echo_sedan');
    this.currentVehicle = spawned;
    this.playerRig.root.visible = false;
    audioEngine.playDoor();
  }

  repairCurrentOrNearestVehicle(): string | null {
    const v = this.currentVehicle ?? this.vehicleSys.getNearestVehicle(this.pos, 10) ?? this.vehicleSys.vehicles[0];
    if (!v) return null;
    this.vehicleSys.repairVehicle(v.key);
    this.vfx.spawnBurst(new THREE.Vector3(v.x, v.y + 1, v.z), 0x34d399, 18, 5, 5, 4);
    audioEngine.playCash();
    return v.key;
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
    if (this.currentVehicle || this.isDead) return;
    if (this.isSitting) {
      this.isSitting = false;
      return;
    }
    if (!this.isGrounded) return;
    this.vel.y = 10.6;
    this.fallStartY = this.pos.y;
    this.isGrounded = false;
    audioEngine.playJump();
  }

  useAbility(kind: 'pulse' | 'dash' | 'aura' | 'sense') {
    if (this.isDead || this.currentVehicle) return;
    const cost = kind === 'pulse' ? 20 : kind === 'dash' ? 18 : kind === 'aura' ? 28 : 12;
    if (this.energy < cost) return;
    this.energy = Math.max(0, this.energy - cost);
    this.abilityAnimTimer = 0.65;
    this.isSitting = false;
    audioEngine.playAbility(kind);

    if (kind === 'pulse') {
      this.vfx.triggerPulse(this.pos, 0x38bdf8);
      if (this.activeMission) {
        const d = Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ);
        if (d <= this.activeMission.targetRadius + 6) {
          this.callbacks.onMissionTrigger?.(this.activeMission.key);
        }
      }
      // Fictional arcade action event: pulsing strongly near city NPCs can raise wanted level!
      for (const npc of this.world.npcs) {
        if (!npc.isStoryCharacter && Math.hypot(this.pos.x - npc.rig.root.position.x, this.pos.z - npc.rig.root.position.z) < 7.5) {
          this.setWantedLevel(Math.min(4, this.wantedLevel + 1));
          this.callbacks.onDamageEvent?.(`WANTED LEVEL ${Math.min(4, this.wantedLevel)}`, '#f59e0b');
          break;
        }
      }
    } else if (kind === 'dash') {
      this.dashTimer = 0.28;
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
    if (this.isDead) return;
    // Exit vehicle
    if (this.currentVehicle) {
      const v = this.currentVehicle;
      this.currentVehicle = null;
      this.pos.set(v.x - Math.cos(v.rotY) * 2.5, getTerrainHeight(v.x, v.z), v.z + Math.sin(v.rotY) * 2.5);
      this.playerRig.root.visible = true;
      audioEngine.playDoor();
      return;
    }

    // Stand up if seated
    if (this.isSitting) {
      this.isSitting = false;
      return;
    }

    // 1. Active mission target
    if (this.activeMission) {
      const dist = Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ);
      if (dist <= this.activeMission.targetRadius + 3) {
        this.callbacks.onMissionTrigger?.(this.activeMission.key);
        return;
      }
    }

    // 2. Interactive doors & placed furniture
    if (this.builder.toggleNearestDoor(this.pos)) {
      audioEngine.playDoor();
      return;
    }
    const bNear = this.builder.getNearestInteractable(this.pos);
    if (bNear?.kind === 'sofa') {
      this.isSitting = true;
      return;
    }

    // 3. Nearby drivable vehicle
    const veh = this.vehicleSys.getNearestVehicle(this.pos, 4.8);
    if (veh) {
      this.currentVehicle = veh;
      this.playerRig.root.visible = false;
      audioEngine.playDoor();
      return;
    }

    // 4. World interactables (benches, bistro, garage, shop, elevator)
    for (const wi of WORLD_INTERACTABLES) {
      if (Math.hypot(this.pos.x - wi.x, this.pos.z - wi.z) < wi.radius) {
        if (wi.kind === 'bench') {
          this.isSitting = true;
          return;
        }
        if (wi.kind === 'elevator') {
          audioEngine.playElevator();
          const ground = getTerrainHeight(wi.x, wi.z);
          this.elevatorTargetY = this.pos.y > ground + 6 ? ground : ground + (wi.targetY ?? 15);
          return;
        }
        this.callbacks.onWorldInteract?.(wi.kind);
        return;
      }
    }

    // 5. Story NPCs
    for (const npc of this.world.npcs) {
      if (!npc.isStoryCharacter) continue;
      if (Math.hypot(this.pos.x - npc.rig.root.position.x, this.pos.z - npc.rig.root.position.z) < 6.5) {
        this.callbacks.onInteractNpc?.(npc.id, npc.characterKey);
        return;
      }
    }
  }

  triggerCelebration() {
    this.danceTimer = 5.2;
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
    // Calm, natural time flow (~6 real minutes per full 24h cycle!)
    if (this.mode === 'playing') {
      this.timeOfDay = (this.timeOfDay + dt * 0.065) % 24;
    }
    const ang = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(ang);
    this.sunLight.position.set(Math.cos(ang) * 120, Math.max(14, sunElev * 110 + 26), 60);

    const sky = new THREE.Color();
    const top = new THREE.Color();
    const sunCol = new THREE.Color();
    if (sunElev > 0.35) {
      // Bright crisp Morning / Daytime sky gradient
      sky.setHex(0x8ec5fc);
      top.setHex(0x1d4ed8);
      sunCol.setHex(0xfffbeb);
      this.sunLight.intensity = 2.45;
      this.hemiLight.intensity = 1.25;
      this.fog.density = this.weather === 'mist' ? 0.0062 : 0.0017;
    } else if (sunElev > 0.05) {
      // Warm golden-peach Dawn / Sunset gradient!
      const t = (sunElev - 0.05) / 0.3;
      sky.setHex(0xfb923c).lerp(new THREE.Color(0x93c5fd), t * 0.4);
      top.setHex(0x312e81).lerp(new THREE.Color(0x1d4ed8), t * 0.5);
      sunCol.setHex(0xfdba74);
      this.sunLight.intensity = 1.75;
      this.hemiLight.intensity = 0.95;
      this.fog.density = this.weather === 'mist' ? 0.0068 : 0.0021;
    } else if (sunElev > -0.18) {
      // Dusk twilight indigo-violet gradient
      sky.setHex(0x6366f1);
      top.setHex(0x0f172a);
      sunCol.setHex(0x93c5fd);
      this.sunLight.intensity = 1.05;
      this.hemiLight.intensity = 0.72;
      this.fog.density = this.weather === 'mist' ? 0.0076 : 0.0025;
    } else {
      // Deep cosmic Night Aurora gradient
      sky.setHex(0x162b5c);
      top.setHex(0x020617);
      sunCol.setHex(0x7dd3fc);
      this.sunLight.intensity = 0.62;
      this.hemiLight.intensity = 0.56;
      this.fog.density = this.weather === 'mist' ? 0.0085 : 0.0028;
    }
    this.sunLight.color.copy(sunCol);
    if (this.weather === 'rain') { sky.multiplyScalar(0.68); top.multiplyScalar(0.65); }
    this.world.skyUniforms.uHorizon.value.copy(sky);
    this.world.skyUniforms.uTop.value.copy(top);
    this.scene.background = top;
    this.fog.color.copy(sky);
  }

  private updateCinematic(dt: number) {
    this.cinematicTime += dt;
    const t = this.cinematicTime;
    let shot = 0;

    if (t < 5.0) {
      shot = 0;
      const p = t / 5.0;
      this.camera.position.set(-90 + p * 72, 62 - p * 24, 96 - p * 42);
      this.camera.lookAt(-6, 12, -8);
    } else if (t < 9.5) {
      shot = 1;
      const p = (t - 5.0) / 4.5;
      this.camera.position.set(-36 + p * 84, 34, -8 + p * -24);
      this.camera.lookAt(12, 6, -108);
    } else if (t < 13.8) {
      shot = 2;
      const p = (t - 9.5) / 4.3;
      this.pos.set(0, getTerrainHeight(0, 24), 24);
      this.playerRig.root.position.copy(this.pos);
      this.playerRig.root.rotation.y = Math.PI * 0.88;
      this.camera.position.set(-5.0 + p * 9.5, this.pos.y + 2.6, this.pos.z + 5.8);
      this.camera.lookAt(this.pos.x, this.pos.y + 1.65, this.pos.z);
    } else if (t < 17.5) {
      shot = 3;
      const p = (t - 13.8) / 3.7;
      this.camera.position.set(-121 + p * 4, getTerrainHeight(-128, -90) + 3.2, -82 - p * 2);
      this.camera.lookAt(-128, getTerrainHeight(-128, -90) + 1.6, -90);
    } else if (t < 21.0) {
      shot = 4;
      const p = (t - 17.5) / 3.5;
      this.camera.position.set(13 - p * 5, 5.2, -44);
      this.camera.lookAt(6.5, 3.2, -52);
    } else if (t < 24.5) {
      shot = 5;
      const p = (t - 21.0) / 3.5;
      this.camera.position.set(113 + p * 4, getTerrainHeight(120, -18) + 3.2, -10);
      this.camera.lookAt(120, getTerrainHeight(120, -18) + 1.6, -18);
    } else if (t < 28.0) {
      shot = 6;
      const ry = getTerrainHeight(92, -142);
      this.camera.position.set(84, ry + 4.0, -134);
      this.camera.lookAt(92, ry + 1.8, -142);
    } else if (t < 33.0) {
      shot = 7;
      const p = (t - 28.0) / 5.0;
      this.camera.position.set(0, this.pos.y + 6.5 + p * 8, this.pos.z + 14 + p * 18);
      this.camera.lookAt(0, this.pos.y + 10, -48);
    } else {
      this.callbacks.onCinematicComplete?.();
      return;
    }

    if (shot !== this.cinematicShot) {
      this.cinematicShot = shot;
      this.callbacks.onCinematicShot?.(shot);
    }
  }

  private updatePlaying(dt: number) {
    this.energy = Math.min(100, this.energy + dt * 11);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);

    // Gentle passive recovery after avoiding damage
    if (this.regenDelay > 0) this.regenDelay -= dt;
    else if (this.health < 100 && this.health > 0) this.health = Math.min(100, this.health + dt * 1.4);

    // Gather input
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

    // --- Driving Mode (combines dedicated mobile pedals/steering + keyboard!) ---
    if (this.currentVehicle) {
      const v = this.currentVehicle;
      const throttle = Math.abs(this.driveThrottle) > 0.05 ? this.driveThrottle : -moveZ;
      const steer = Math.abs(this.driveSteer) > 0.05 ? this.driveSteer : moveX;
      this.vehicleSys.driveVehicle(
        v,
        throttle,
        steer,
        dt,
        this.builder.getSolidColliders(),
        (impactSpeed, carDmg, playerDmg) => {
          audioEngine.playCollision(Math.min(1, impactSpeed / 22));
          this.shakeTimer = 0.3;
          this.shakeMag = Math.min(0.8, impactSpeed * 0.032);
          this.vfx.spawnBurst(new THREE.Vector3(v.x, v.y + 1, v.z), 0xfbbf24, 14, 5, 8, 3);
          this.callbacks.onDamageEvent?.(`-${carDmg} CAR HP`, '#fbbf24');
          this.callbacks.onVehicleDamage?.(v.key, v.health, v.x, v.z);
          if (playerDmg > 0) this.takeDamage(playerDmg, 'CRASH');
          if (impactSpeed > 15 && this.wantedLevel < 2) {
            this.setWantedLevel(this.wantedLevel + 1);
          }
        },
        (sp, dark) => this.vfx.spawnSmoke(sp, dark)
      );

      this.pos.set(v.x, v.y, v.z);
      this.rotY = v.rotY;
      this.camYaw = THREE.MathUtils.lerp(this.camYaw, v.rotY + Math.PI, Math.min(1, dt * 3.0));

      // Turbo neon exhaust trail when driving fast!
      if (Math.abs(v.speed) > 14) {
        this.vfx.triggerTurboTrail(new THREE.Vector3(v.x - Math.sin(v.rotY) * 2.4, v.y + 0.45, v.z - Math.cos(v.rotY) * 2.4));
      }

      this.engineSoundTimer -= dt;
      if (this.engineSoundTimer <= 0 && Math.abs(v.speed) > 1.5) {
        this.engineSoundTimer = 0.14;
        audioEngine.playEngineTick(Math.abs(v.speed) / v.topSpeed);
      }
    } else if (this.elevatorTargetY !== null) {
      // Smooth Signal Tower Elevator Ride
      this.pos.y = THREE.MathUtils.lerp(this.pos.y, this.elevatorTargetY, Math.min(1, dt * 2.2));
      if (Math.abs(this.pos.y - this.elevatorTargetY) < 0.18) {
        this.pos.y = this.elevatorTargetY;
        this.elevatorTargetY = null;
      }
      this.anim = 'idle';
    } else {
      // --- On-Foot Movement (Auto-sprint when pushing white joystick past 90%!) ---
      const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint || mag > 0.9) && mag > 0.2;
      const moveSpeed = sprinting ? 11.2 : mag > 0.65 ? 7.6 : 4.2;

      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        this.pos.x += this.dashDir.x * 20 * dt;
        this.pos.z += this.dashDir.z * 20 * dt;
      } else if (mag > 0.08 && this.danceTimer <= 0 && !this.isSitting) {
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
        this.rotY += diff * Math.min(1, dt * 7.5);

        if (this.isGrounded) {
          this.footstepTimer -= dt;
          if (this.footstepTimer <= 0) {
            audioEngine.playFootstep(sprinting);
            this.footstepTimer = sprinting ? 0.34 : mag > 0.65 ? 0.46 : 0.62;
          }
        }
      }

      const lim = WORLD_HALF_SIZE - 12;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -lim, lim);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -lim, lim);

      // Solid Building Wall Collisions (circle buildings + segmented mansion walls with open doorway!)
      const solidObstacles = [...STATIC_WORLD_COLLIDERS, ...this.builder.getSolidColliders()];
      for (const ob of solidObstacles) {
        const dx = this.pos.x - ob.x;
        const dz = this.pos.z - ob.z;
        const dist = Math.hypot(dx, dz);
        const minDist = ob.r + 0.72;
        if (dist < minDist) {
          if (dist > 0.001) {
            this.pos.x = ob.x + (dx / dist) * minDist;
            this.pos.z = ob.z + (dz / dist) * minDist;
          } else {
            this.pos.x = ob.x + minDist;
          }
        }
      }
      // Segmented wall box collision for Kael's Giant Mansion (leaves East doorway completely open!)
      const pad = 0.65;
      for (const w of MANSION_WALL_COLLIDERS) {
        if (
          this.pos.x > w.minX - pad &&
          this.pos.x < w.maxX + pad &&
          this.pos.z > w.minZ - pad &&
          this.pos.z < w.maxZ + pad
        ) {
          const dLeft = Math.abs(this.pos.x - (w.minX - pad));
          const dRight = Math.abs((w.maxX + pad) - this.pos.x);
          const dTop = Math.abs(this.pos.z - (w.minZ - pad));
          const dBot = Math.abs((w.maxZ + pad) - this.pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) this.pos.x = w.minX - pad;
          else if (m === dRight) this.pos.x = w.maxX + pad;
          else if (m === dTop) this.pos.z = w.minZ - pad;
          else this.pos.z = w.maxZ + pad;
        }
      }

      const wasGrounded = this.isGrounded;
      this.vel.y -= 24 * dt;
      this.pos.y += this.vel.y * dt;

      const rawTerrainY = getTerrainHeight(this.pos.x, this.pos.z);
      let groundY = getWalkableFloorHeight(this.pos.x, this.pos.z);
      // Stay cleanly on 2nd-floor Villa mezzanine balcony when walking off the top of the stairs!
      if (isOnVillaBalcony(this.pos.x, this.pos.z) && this.pos.y >= getVillaBalconyHeight() - 2.6) {
        groundY = Math.max(groundY, getVillaBalconyHeight());
      }

      // Deep River Sinking & Oxygen / Drowning Mechanic!
      this.inWater = rawTerrainY < WATER_LEVEL - 0.15;
      if (this.inWater) {
        if (!this.wasInWater) {
          audioEngine.playSplash();
          this.vfx.triggerSplash(new THREE.Vector3(this.pos.x, WATER_LEVEL, this.pos.z));
        }
        // Sink slowly toward riverbed if deep, recover oxygen when above water
        const depth = WATER_LEVEL - rawTerrainY;
        if (depth > 0.65) {
          this.oxygen = Math.max(0, this.oxygen - dt * 13.5);
          if (this.oxygen <= 0) {
            this.takeDamage(Math.round(dt * 28 + 1), 'DROWNED');
          }
        } else {
          this.oxygen = Math.min(100, this.oxygen + dt * 20);
        }
        // Allow sinking deeper below water surface for dramatic underwater danger
        groundY = Math.max(rawTerrainY, WATER_LEVEL - 1.35);
      } else {
        this.oxygen = Math.min(100, this.oxygen + dt * 32);
      }
      this.wasInWater = this.inWater;

      // Car-roof ride / surfing on moving highway traffic cars!
      for (const tv of this.world.vehicles) {
        const vx = tv.group.position.x;
        const vz = tv.group.position.z;
        if (Math.hypot(this.pos.x - vx, this.pos.z - vz) < 2.6 && this.pos.y >= tv.group.position.y + 0.6) {
          groundY = Math.max(groundY, tv.group.position.y + 1.48);
          if (tv.axis === 'x') this.pos.x += tv.speed * dt;
          else this.pos.z += tv.speed * dt;
        }
      }

      if (this.pos.y <= groundY) {
        if (!wasGrounded) {
          const drop = this.fallStartY - groundY;
          if (drop > 6.5) {
            this.takeDamage(Math.round((drop - 5) * 6), 'FALL');
          }
          if (this.vel.y < -4) this.landTimer = 0.24;
        }
        this.pos.y = groundY;
        this.vel.y = 0;
        this.isGrounded = true;
      }

      if (this.danceTimer > 0) {
        this.danceTimer -= dt;
        this.anim = 'dance';
      } else if (this.abilityAnimTimer > 0) {
        this.abilityAnimTimer -= dt;
        this.anim = 'ability';
      } else if (this.isSitting) {
        this.anim = 'sit';
      } else if (!this.isGrounded) {
        this.anim = this.vel.y < -2 ? 'fall' : 'jump';
      } else if (this.landTimer > 0) {
        this.landTimer -= dt;
        this.anim = 'land';
      } else if (mag > 0.08) {
        this.anim = sprinting ? 'sprint' : mag > 0.65 ? 'run' : 'walk';
      } else {
        this.anim = 'idle';
      }
    }

    this.playerRig.root.position.copy(this.pos);
    this.playerRig.root.rotation.y = this.rotY;
    animateCharacter(this.playerRig, this.anim, this.elapsed, dt, this.isSpeaking);

    // Update sandbox build preview
    this.builder.updatePreview(this.pos, this.rotY);

    // Update police AI chase & siren
    if (this.wantedLevel > 0) {
      this.sirenTimer -= dt;
      if (this.sirenTimer <= 0) {
        this.sirenTimer = this.wantedLevel >= 3 ? 0.95 : 1.75;
        audioEngine.playPoliceSiren();
      }
    }
    this.vehicleSys.updatePoliceAndIdle(dt, this.elapsed, this.pos, this.wantedLevel, (dist) => {
      const slow = !this.currentVehicle || Math.abs(this.currentVehicle.speed) < 3.5;
      if (dist < 6.2 && slow && this.wantedLevel >= 1) {
        this.policeCatchTimer += dt;
        if (this.policeCatchTimer > 1.6) {
          this.policeCatchTimer = 0;
          audioEngine.playArrest();
          this.setWantedLevel(0);
          this.currentVehicle = null;
          this.playerRig.root.visible = true;
          this.callbacks.onArrested?.();
        }
      } else {
        this.policeCatchTimer = Math.max(0, this.policeCatchTimer - dt * 0.5);
      }
    });

    // Location discovery & mission auto-check
    for (const loc of WORLD_LOCATIONS) {
      if (!this.discovered.has(loc.key)) {
        if (Math.hypot(this.pos.x - loc.x, this.pos.z - loc.z) < loc.radius) {
          this.discovered.add(loc.key);
          this.lastSafePos.set(loc.x, getTerrainHeight(loc.x, loc.z), loc.z);
          audioEngine.playDiscover();
          this.callbacks.onDiscoverLocation?.(loc.key, loc.name);
        }
      }
    }

    if (this.activeMission && !this.activeMission.requireAbility) {
      if (Math.hypot(this.pos.x - this.activeMission.targetX, this.pos.z - this.activeMission.targetZ) < this.activeMission.targetRadius * 0.72) {
        this.callbacks.onMissionTrigger?.(this.activeMission.key);
      }
    }

    // Camera follow (with optional smooth shake!)
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
    if (this.shakeTimer > 0) this.shakeTimer -= dt;

    if (this.danceTimer > 0) {
      const orbitAng = this.elapsed * 0.6;
      this.camera.position.lerp(
        new THREE.Vector3(this.pos.x + Math.sin(orbitAng) * 5.2, this.pos.y + 2.5, this.pos.z + Math.cos(orbitAng) * 5.2),
        Math.min(1, dt * 3.5)
      );
      this.camera.lookAt(this.pos.x, this.pos.y + 1.5, this.pos.z);
    } else {
      const dist = this.currentVehicle ? 11.4 : this.camDist;
      const cx = this.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
      const cz = this.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;
      const groundAtCam = getTerrainHeight(cx, cz);
      const cy = Math.max(groundAtCam + 1.4, this.pos.y + (this.currentVehicle ? 3.2 : 2.1) + Math.sin(this.camPitch) * dist);
      this.camera.position.lerp(new THREE.Vector3(cx + shakeX, cy + shakeY, cz), Math.min(1, dt * 8.5));
      this.camera.lookAt(this.pos.x, this.pos.y + 1.65, this.pos.z);
    }

    // Broadcast movement (~12 Hz)
    this.broadcastTimer += dt;
    if (this.broadcastTimer >= 0.085) {
      this.broadcastTimer = 0;
      this.callbacks.onMoveBroadcast?.(this.pos.x, this.pos.y, this.pos.z, this.rotY, this.anim, this.playerRig.mood);
    }
  }

  private getNearbyPrompt(): { label?: string; type?: PlayerSnapshot['nearbyType']; id?: string } {
    if (this.currentVehicle) {
      return { label: `Exit ${this.currentVehicle.name} (E)`, type: 'vehicle', id: this.currentVehicle.key };
    }
    if (this.isSitting) {
      return { label: 'Stand Up (E / Jump)', type: 'interact' };
    }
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
    const bNear = this.builder.getNearestInteractable(this.pos);
    if (bNear) return { label: bNear.label, type: bNear.kind === 'door' ? 'door' : 'interact', id: bNear.key };

    const veh = this.vehicleSys.getNearestVehicle(this.pos, 4.8);
    if (veh) return { label: `Drive ${veh.name} (E)`, type: 'vehicle', id: veh.key };

    for (const wi of WORLD_INTERACTABLES) {
      if (Math.hypot(this.pos.x - wi.x, this.pos.z - wi.z) < wi.radius) {
        return { label: wi.label, type: 'interact', id: wi.id };
      }
    }

    for (const npc of this.world.npcs) {
      if (!npc.isStoryCharacter) continue;
      if (Math.hypot(this.pos.x - npc.rig.root.position.x, this.pos.z - npc.rig.root.position.z) < 6.5) {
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
    this.builder.update(dt);
    this.vfx.update(dt, this.elapsed, this.pos, this.weather);

    for (const entry of this.remoteRigs.values()) {
      entry.rig.root.position.lerp(entry.targetPos, Math.min(1, dt * 8));
      entry.rig.root.rotation.y = THREE.MathUtils.lerp(entry.rig.root.rotation.y, entry.targetRotY, Math.min(1, dt * 8));
      animateCharacter(entry.rig, entry.anim, this.elapsed, dt);
    }

    if (this.mode === 'cinematic') {
      this.updateCinematic(dt);
    } else if (this.mode === 'menu') {
      const px = this.pos.x, py = this.pos.y, pz = this.pos.z;
      this.camera.position.set(px + Math.sin(this.elapsed * 0.16) * 5.8, py + 2.8 + Math.sin(this.elapsed * 0.28) * 0.3, pz + 6.4);
      this.camera.lookAt(px, py + 1.6, pz - 1);
      animateCharacter(this.playerRig, 'idle', this.elapsed, dt);
    } else if (this.mode === 'wasted') {
      // Dramatic slow defeat camera pullback
      animateCharacter(this.playerRig, 'defeat', this.elapsed, dt);
      const orbitAng = this.elapsed * 0.22;
      this.camera.position.lerp(
        new THREE.Vector3(this.pos.x + Math.sin(orbitAng) * 7.5, this.pos.y + 4.8, this.pos.z + Math.cos(orbitAng) * 7.5),
        Math.min(1, dt * 1.8)
      );
      this.camera.lookAt(this.pos.x, this.pos.y + 0.6, this.pos.z);
    } else if (this.mode === 'celebration') {
      this.danceTimer -= dt;
      animateCharacter(this.playerRig, 'dance', this.elapsed, dt);
      const orbitAng = this.elapsed * 0.55;
      this.camera.position.lerp(
        new THREE.Vector3(this.pos.x + Math.sin(orbitAng) * 5.2, this.pos.y + 2.5, this.pos.z + Math.cos(orbitAng) * 5.2),
        Math.min(1, dt * 3.5)
      );
      this.camera.lookAt(this.pos.x, this.pos.y + 1.5, this.pos.z);
    } else if (this.mode === 'dialogue') {
      animateCharacter(this.playerRig, this.isSpeaking ? 'talk' : 'idle', this.elapsed, dt, this.isSpeaking);
      if (this.dialogueFocus) {
        const d = this.dialogueFocus.distance ?? 5.5;
        const h = this.dialogueFocus.height ?? 2.3;
        this.camera.position.lerp(
          new THREE.Vector3(this.dialogueFocus.x + Math.sin(this.elapsed * 0.24) * 1.4, this.dialogueFocus.y + h, this.dialogueFocus.z + d),
          Math.min(1, dt * 2.8)
        );
        this.camera.lookAt(this.dialogueFocus.x, this.dialogueFocus.y + 1.5, this.dialogueFocus.z);
      }
    } else {
      this.updatePlaying(dt);
    }

    this.renderer.render(this.scene, this.camera);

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
        inVehicle: Boolean(this.currentVehicle),
        vehicleName: this.currentVehicle?.name,
        vehicleHealth: this.currentVehicle ? Math.round(this.currentVehicle.health) : undefined,
        vehicleMaxHealth: this.currentVehicle?.maxHealth,
        vehicleSpeed: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 4.2) : undefined,
        vehicleDisabled: this.currentVehicle ? this.currentVehicle.health <= 0 : false,
        wantedLevel: this.wantedLevel,
        oxygen: Math.round(this.oxygen),
        inWater: this.inWater,
        isSitting: this.isSitting,
        isRecovering: this.regenDelay <= 0 && this.health < 100 && this.health > 0,
        buildMode: this.buildMode,
        isDead: this.isDead,
        damageFlash: this.damageFlash,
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
