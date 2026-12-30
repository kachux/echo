import * as THREE from 'three';
import type { CharacterKey, CharacterMood } from '../types';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'interact'
  | 'ability'
  | 'dance'
  | 'sit'
  | 'talk'
  | 'defeat'
  | 'drive';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  torso: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  mouth: THREE.Mesh;
  scarfOrCape?: THREE.Mesh;
  accentGlow: THREE.Mesh;
  blinkTimer: number;
  mood: CharacterMood;
  nameSprite?: THREE.Sprite;
  characterKey: string;
}

interface Palette {
  skin: number;
  hair: number;
  eye: number;
  outfit: number;
  pants: number;
  accent: number;
  trim: number;
  boots: number;
  scale?: number;
  hasCape?: boolean;
  hairStyle: 'kael' | 'lyra' | 'darius' | 'nox' | 'ragnar' | 'npc';
}

const PALETTES: Record<CharacterKey, Palette> = {
  kael: {
    skin: 0xf1ccb5,
    hair: 0x0b0f1c,
    eye: 0x0ea5e9,
    outfit: 0x16213a,
    pants: 0x0f172a,
    accent: 0x38bdf8,
    trim: 0xe2e8f0,
    boots: 0x090d16,
    scale: 1.0,
    hasCape: true,
    hairStyle: 'kael',
  },
  lyra: {
    skin: 0xf4d4c2,
    hair: 0xe2e8f0,
    eye: 0x10b981,
    outfit: 0x14533c,
    pants: 0x0f2e24,
    accent: 0x34d399,
    trim: 0xd1fae5,
    boots: 0x1f2937,
    scale: 0.94,
    hasCape: true,
    hairStyle: 'lyra',
  },
  darius: {
    skin: 0xdca988,
    hair: 0x4b2e1e,
    eye: 0xf59e0b,
    outfit: 0x45351a,
    pants: 0x1c1917,
    accent: 0xf59e0b,
    trim: 0xfde68a,
    boots: 0x18130e,
    scale: 1.1,
    hairStyle: 'darius',
  },
  nox: {
    skin: 0xece3dc,
    hair: 0xf8fafc,
    eye: 0xa855f7,
    outfit: 0x0b0914,
    pants: 0x07060d,
    accent: 0xa855f7,
    trim: 0xe879f9,
    boots: 0x090512,
    scale: 1.02,
    hasCape: true,
    hairStyle: 'nox',
  },
  ragnar: {
    skin: 0xdcb49a,
    hair: 0xcbd5e1,
    eye: 0x60a5fa,
    outfit: 0x111827,
    pants: 0x0b0f19,
    accent: 0x38bdf8,
    trim: 0x94a3b8,
    boots: 0x090d16,
    scale: 1.08,
    hasCape: true,
    hairStyle: 'ragnar',
  },
};

function makeNameSprite(label: string, colorHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(5, 10, 26, 0.78)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  const rx = 18;
  const ry = 14;
  const rw = 220;
  const rh = 36;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 18);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 21px Oxanium, Inter, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 16), 128, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.58, 1);
  sprite.position.set(0, 2.75, 0);
  return sprite;
}

export function buildCharacterRig(
  key: CharacterKey | 'npc',
  opts?: { label?: string; customOutfit?: number; customHair?: number; accentHex?: string }
): CharacterRig {
  const p: Palette =
    key === 'npc'
      ? {
          skin: 0xe3b89a,
          hair: opts?.customHair ?? 0x2b2623,
          eye: 0x334155,
          outfit: opts?.customOutfit ?? 0x25406b,
          pants: 0x1e293b,
          accent: 0x64748b,
          trim: 0xcbd5e1,
          boots: 0x111827,
          scale: 0.96,
          hairStyle: 'npc',
        }
      : PALETTES[key];

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(p.scale ?? 1);

  const skinMat = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.5, metalness: 0.12 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: p.outfit, roughness: 0.52, metalness: 0.18 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: p.pants, roughness: 0.68 });
  const bootMat = new THREE.MeshStandardMaterial({ color: p.boots, roughness: 0.45, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: p.accent,
    emissive: p.accent,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.35, metalness: 0.5 });

  // Torso (modern adventure jacket)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.36), outfitMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // High collar & trim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 12), outfitMat);
  collar.position.set(0, 1.66, 0);
  body.add(collar);

  // Glowing chest emblem / seam
  const accentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.04), accentMat);
  accentGlow.position.set(0, 1.26, 0.185);
  body.add(accentGlow);

  // Belt with silver clasp
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.39), bootMat);
  belt.position.set(0, 0.87, 0);
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.05), trimMat);
  buckle.position.set(0, 0.87, 0.2);
  body.add(buckle);

  // Optional Scarf / Coat tail / Cape
  let scarfOrCape: THREE.Mesh | undefined;
  if (p.hasCape) {
    scarfOrCape = new THREE.Mesh(
      new THREE.BoxGeometry(key === 'kael' ? 0.34 : 0.62, key === 'kael' ? 0.68 : 0.82, 0.06),
      new THREE.MeshStandardMaterial({ color: p.outfit, roughness: 0.6, side: THREE.DoubleSide })
    );
    scarfOrCape.position.set(0, key === 'kael' ? 1.28 : 1.04, -0.22);
    scarfOrCape.rotation.x = 0.12;
    scarfOrCape.castShadow = true;
    body.add(scarfOrCape);
  }

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.93, 0);
  body.add(head);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.46), skinMat);
  headMesh.castShadow = true;
  head.add(headMesh);

  // Eyes (with emissive tint for unique hero look)
  const eyeMat = new THREE.MeshBasicMaterial({ color: p.eye });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  const leftWhite = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.08), eyeWhiteMat);
  leftWhite.position.set(-0.11, 0.03, 0.233);
  head.add(leftWhite);
  const leftEye = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.068), eyeMat);
  leftEye.position.set(-0.11, 0.03, 0.236);
  head.add(leftEye);

  const rightWhite = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.08), eyeWhiteMat);
  rightWhite.position.set(0.11, 0.03, 0.233);
  head.add(rightWhite);
  const rightEye = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.068), eyeMat);
  rightEye.position.set(0.11, 0.03, 0.236);
  head.add(rightEye);

  // Eyebrows
  const browMat = new THREE.MeshBasicMaterial({ color: p.hair });
  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.02), browMat);
  leftBrow.position.set(-0.11, 0.1, 0.238);
  head.add(leftBrow);

  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.02), browMat);
  rightBrow.position.set(0.11, 0.1, 0.238);
  head.add(rightBrow);

  // Mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.026, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x8f5646 })
  );
  mouth.position.set(0, -0.11, 0.238);
  head.add(mouth);

  // Distinct Hair Silhouette
  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.22, 0.52), hairMat);
  hairCap.position.set(0, 0.2, -0.01);
  hairCap.castShadow = true;
  head.add(hairCap);

  const hairBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, p.hairStyle === 'lyra' ? 0.68 : 0.36, 0.14),
    hairMat
  );
  hairBack.position.set(0, p.hairStyle === 'lyra' ? -0.12 : 0.03, -0.22);
  head.add(hairBack);

  if (p.hairStyle === 'kael') {
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 5), hairMat);
      spike.position.set(i * 0.1, 0.34, 0.06 - Math.abs(i) * 0.04);
      spike.rotation.set(0.45, 0, i * -0.28);
      head.add(spike);
    }
    const bangL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.06), hairMat);
    bangL.position.set(-0.19, 0.08, 0.23);
    head.add(bangL);
  } else if (p.hairStyle === 'nox') {
    const bangR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.08), hairMat);
    bangR.position.set(0.15, 0.04, 0.23);
    bangR.rotation.z = -0.18;
    head.add(bangR);
  } else if (p.hairStyle === 'darius') {
    // Broad shoulder armor plates
    [-0.44, 0.44].forEach((sx) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.42), accentMat);
      pad.position.set(sx, 1.56, 0);
      body.add(pad);
    });
  } else if (p.hairStyle === 'ragnar') {
    // Wise silver side swept hair & subtle goatee
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.05), hairMat);
    beard.position.set(0, -0.2, 0.22);
    head.add(beard);
  }

  // Arms
  const makeArm = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.56, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), outfitMat);
    sleeve.position.y = -0.26;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), skinMat);
    hand.position.y = -0.6;
    pivot.add(hand);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.05, 0.25), accentMat);
    cuff.position.y = -0.49;
    pivot.add(cuff);
    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-0.46);
  const rightArm = makeArm(0.46);

  // Legs
  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.62, 0.28), pantsMat);
    thigh.position.y = -0.31;
    thigh.castShadow = true;
    pivot.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.36), bootMat);
    boot.position.set(0, -0.71, 0.04);
    boot.castShadow = true;
    pivot.add(boot);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);

  let nameSprite: THREE.Sprite | undefined;
  if (opts?.label) {
    nameSprite = makeNameSprite(opts.label, opts.accentHex || (key === 'npc' ? '#94a3b8' : '#' + p.accent.toString(16).padStart(6, '0')));
    root.add(nameSprite);
  }

  return {
    root,
    body,
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftBrow,
    rightBrow,
    leftEye,
    rightEye,
    mouth,
    scarfOrCape,
    accentGlow,
    blinkTimer: 1.5 + Math.random() * 3,
    mood: 'determined',
    nameSprite,
    characterKey: key,
  };
}

export function applyMood(rig: CharacterRig, mood: CharacterMood) {
  rig.mood = mood;
  // Default reset
  rig.leftBrow.rotation.z = 0;
  rig.rightBrow.rotation.z = 0;
  rig.leftBrow.position.y = 0.1;
  rig.rightBrow.position.y = 0.1;
  rig.mouth.scale.set(1, 1, 1);
  rig.mouth.position.y = -0.11;

  if (mood === 'determined') {
    rig.leftBrow.rotation.z = -0.18;
    rig.rightBrow.rotation.z = 0.18;
    rig.mouth.scale.set(0.85, 0.9, 1);
  } else if (mood === 'angry') {
    rig.leftBrow.rotation.z = -0.34;
    rig.rightBrow.rotation.z = 0.34;
    rig.leftBrow.position.y = 0.085;
    rig.rightBrow.position.y = 0.085;
    rig.mouth.scale.set(1.1, 1.4, 1);
  } else if (mood === 'sad') {
    rig.leftBrow.rotation.z = 0.28;
    rig.rightBrow.rotation.z = -0.28;
    rig.mouth.scale.set(0.85, 1.2, 1);
    rig.mouth.position.y = -0.13;
  } else if (mood === 'surprised') {
    rig.leftBrow.position.y = 0.14;
    rig.rightBrow.position.y = 0.14;
    rig.mouth.scale.set(0.65, 2.3, 1);
  } else if (mood === 'happy') {
    rig.leftBrow.position.y = 0.12;
    rig.rightBrow.position.y = 0.12;
    rig.mouth.scale.set(1.4, 1.6, 1);
  } else if (mood === 'mysterious') {
    rig.leftBrow.rotation.z = -0.1;
    rig.rightBrow.rotation.z = 0.24;
    rig.mouth.scale.set(0.9, 0.85, 1);
  }
}

export function animateCharacter(rig: CharacterRig, anim: AnimState, elapsed: number, dt: number, isSpeaking = false) {
  // Natural eye blinking
  rig.blinkTimer -= dt;
  const blinkClosed = rig.blinkTimer <= 0 && rig.blinkTimer > -0.14;
  if (rig.blinkTimer <= -0.14) rig.blinkTimer = 2.8 + Math.random() * 3.4;
  const eyeSy = anim === 'defeat' ? 0.08 : blinkClosed ? 0.12 : rig.mood === 'surprised' ? 1.22 : 1;
  rig.leftEye.scale.y = eyeSy;
  rig.rightEye.scale.y = eyeSy;

  // Lip-sync mouth modulation during voice dialogue
  if (isSpeaking || anim === 'talk') {
    const lipOpen = 0.8 + Math.abs(Math.sin(elapsed * 9.5)) * 1.9;
    rig.mouth.scale.y = THREE.MathUtils.lerp(rig.mouth.scale.y, lipOpen, Math.min(1, dt * 14));
  }

  // Smooth target transforms (slower, weightier natural pacing)
  let bodyY = 0;
  let bodyRotZ = 0;
  let bodyRotY = 0;
  let bodyRotX = 0;
  let lArmX = 0, lArmZ = -0.07;
  let rArmX = 0, rArmZ = 0.07;
  let lLegX = 0, lLegZ = 0;
  let rLegX = 0, rLegZ = 0;
  let headX = 0, headY = 0, headZ = 0;

  if (anim === 'idle') {
    bodyY = Math.sin(elapsed * 1.5) * 0.025;
    lArmX = Math.sin(elapsed * 1.05) * 0.04;
    rArmX = -Math.sin(elapsed * 1.05) * 0.04;
    headX = Math.sin(elapsed * 0.7) * 0.025;
    headY = Math.sin(elapsed * 0.42) * 0.08;
  } else if (anim === 'walk' || anim === 'run' || anim === 'sprint') {
    // Slower, smoother, more cinematic locomotion cadence
    const freq = anim === 'sprint' ? 8.6 : anim === 'run' ? 6.2 : 3.9;
    const amp = anim === 'sprint' ? 0.78 : anim === 'run' ? 0.56 : 0.34;
    const s = Math.sin(elapsed * freq);
    bodyY = Math.abs(s) * (anim === 'sprint' ? 0.11 : anim === 'run' ? 0.065 : 0.032);
    bodyRotX = anim === 'sprint' ? 0.14 : anim === 'run' ? 0.075 : 0.025;
    lLegX = s * amp;
    rLegX = -s * amp;
    lArmX = -s * amp * 0.72;
    rArmX = s * amp * 0.72;
    headX = -bodyRotX * 0.45;
  } else if (anim === 'jump') {
    bodyY = 0.06;
    lArmX = -1.75; lArmZ = -0.25;
    rArmX = -1.75; rArmZ = 0.25;
    lLegX = -0.28; rLegX = 0.36;
  } else if (anim === 'fall') {
    bodyY = 0.08;
    bodyRotX = 0.1;
    lArmX = -1.1 + Math.sin(elapsed * 4) * 0.18; lArmZ = -0.5;
    rArmX = -1.1 - Math.sin(elapsed * 4) * 0.18; rArmZ = 0.5;
    lLegX = 0.18; rLegX = -0.22;
  } else if (anim === 'land') {
    bodyY = -0.14;
    bodyRotX = 0.14;
    lLegX = 0.26; rLegX = 0.26;
    lArmX = 0.35; lArmZ = -0.22;
    rArmX = 0.35; rArmZ = 0.22;
  } else if (anim === 'sit' || anim === 'drive') {
    bodyY = anim === 'sit' ? -0.36 : -0.3;
    lLegX = -1.45; rLegX = -1.45;
    if (anim === 'drive') {
      lArmX = -0.92; rArmX = -0.92;
      lArmZ = -0.18; rArmZ = 0.18;
    } else {
      lArmX = -0.38; rArmX = -0.38;
      headY = Math.sin(elapsed * 0.4) * 0.12;
    }
  } else if (anim === 'talk') {
    bodyY = Math.sin(elapsed * 1.8) * 0.02;
    rArmX = -0.75 + Math.sin(elapsed * 3.1) * 0.22;
    rArmZ = 0.14 + Math.cos(elapsed * 2.4) * 0.08;
    lArmX = -0.25 + Math.cos(elapsed * 2.3) * 0.12;
    headX = Math.sin(elapsed * 2.2) * 0.06;
    headY = Math.sin(elapsed * 1.4) * 0.12;
  } else if (anim === 'ability') {
    bodyY = 0.1 + Math.sin(elapsed * 7) * 0.03;
    lArmX = -1.35; lArmZ = -0.52;
    rArmX = -1.35; rArmZ = 0.52;
    lLegX = -0.14; rLegX = 0.14;
  } else if (anim === 'interact') {
    rArmX = -0.95 + Math.sin(elapsed * 4.2) * 0.16;
    bodyRotX = 0.08;
  } else if (anim === 'defeat') {
    // Slow non-graphic cinematic defeat slump (WASTED)
    bodyY = -0.48;
    bodyRotX = -1.18;
    bodyRotZ = 0.12;
    lArmX = -0.2; lArmZ = -0.45;
    rArmX = -0.3; rArmZ = 0.52;
    lLegX = 0.15; rLegX = -0.12;
    headX = -0.25;
  } else if (anim === 'dance') {
    // Smooth, joyful, rhythmic victory celebration dance
    const beat = elapsed * 4.6;
    bodyY = Math.abs(Math.sin(beat)) * 0.22;
    bodyRotZ = Math.sin(beat * 0.5) * 0.11;
    bodyRotY = Math.sin(beat * 0.5) * 0.42;
    lArmX = -2.1 + Math.sin(beat) * 0.48; lArmZ = -0.48 + Math.cos(beat) * 0.25;
    rArmX = -2.1 - Math.sin(beat) * 0.48; rArmZ = 0.48 - Math.cos(beat) * 0.25;
    lLegX = Math.sin(beat) * 0.36; lLegZ = Math.max(0, Math.sin(beat)) * 0.14;
    rLegX = -Math.sin(beat) * 0.36; rLegZ = -Math.max(0, -Math.sin(beat)) * 0.14;
    headX = Math.sin(beat * 0.5) * 0.1; headY = Math.cos(beat * 0.5) * 0.16;
  }

  const damp = Math.min(1, dt * (anim === 'defeat' ? 3.2 : anim === 'dance' ? 6.5 : 7.5));
  rig.body.position.y = THREE.MathUtils.lerp(rig.body.position.y, bodyY, damp);
  rig.body.rotation.x = THREE.MathUtils.lerp(rig.body.rotation.x, bodyRotX, damp);
  rig.body.rotation.z = THREE.MathUtils.lerp(rig.body.rotation.z, bodyRotZ, damp);
  rig.body.rotation.y = THREE.MathUtils.lerp(rig.body.rotation.y, bodyRotY, damp);

  rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, lArmX, damp);
  rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, lArmZ, damp);
  rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, rArmX, damp);
  rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, rArmZ, damp);

  rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, lLegX, damp);
  rig.leftLeg.rotation.z = THREE.MathUtils.lerp(rig.leftLeg.rotation.z, lLegZ, damp);
  rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, rLegX, damp);
  rig.rightLeg.rotation.z = THREE.MathUtils.lerp(rig.rightLeg.rotation.z, rLegZ, damp);

  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, headX, damp);
  rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, headY, damp);
  rig.head.rotation.z = THREE.MathUtils.lerp(rig.head.rotation.z, headZ, damp);

  if (rig.scarfOrCape) {
    const wave = anim === 'sprint' ? 0.52 : anim === 'run' ? 0.34 : anim === 'dance' ? 0.42 : 0.14;
    rig.scarfOrCape.rotation.x = THREE.MathUtils.lerp(rig.scarfOrCape.rotation.x, wave + Math.sin(elapsed * 3.8) * 0.08, damp);
  }
}
