export type GameMode = 'STORY' | 'MULTIPLAYER' | 'OFFLINE';

export type CharacterKey = 'kael' | 'lyra' | 'darius' | 'nox' | 'ragnar';

export type CharacterMood = 'neutral' | 'determined' | 'happy' | 'sad' | 'surprised' | 'angry' | 'mysterious';

export type AppScreen =
  | 'permission'
  | 'loading'
  | 'cinematic'
  | 'menu'
  | 'playing';

export interface CharacterInfo {
  key: CharacterKey;
  name: string;
  fullName: string;
  age: number;
  role: string;
  personality: string;
  appearance: string;
  background: string;
  primaryAbility: string;
  secondaryAbility: string;
  colorHex: string;
  accentHex: string;
  relationships: Record<string, string>;
  homeLocationKey: string;
  signatureQuote: string;
}

export interface WorldLocation {
  key: string;
  name: string;
  category: 'city' | 'village' | 'forest' | 'mountain' | 'water' | 'abandoned' | 'shopping' | 'bridge' | 'hidden' | 'story';
  description: string;
  x: number;
  z: number;
  radius: number;
  lockedUntilMission?: string;
  color: string;
}

export type MissionCategory = 'MAIN' | 'SIDE' | 'EXPLORATION' | 'CHARACTER' | 'MULTIPLAYER' | 'OFFLINE';
export type MissionStatus = 'LOCKED' | 'AVAILABLE' | 'ACTIVE' | 'COMPLETED';

export interface MissionDef {
  key: string;
  title: string;
  description: string;
  objective: string;
  category: MissionCategory;
  mode: GameMode;
  locationKey: string;
  locationName: string;
  targetX: number;
  targetZ: number;
  targetRadius: number;
  characterKey?: CharacterKey;
  orderIndex: number;
  rewardXp: number;
  rewardShards: number;
  rewardItemKey?: string;
  rewardItemName?: string;
  prerequisite?: string;
  requireAbility?: 'pulse' | 'dash' | 'aura' | 'sense';
  status?: MissionStatus;
}

export interface DialogueLine {
  speaker: string;
  speakerKey?: CharacterKey | 'arin' | 'narrator';
  mood?: CharacterMood;
  text: string;
}

export interface DialogueChoice {
  label: string;
  value: string;
  replyLines: DialogueLine[];
}

export interface DialogueScene {
  id: string;
  title: string;
  lines: DialogueLine[];
  choices?: DialogueChoice[];
  cameraFocus?: { x: number; y: number; z: number; distance?: number; height?: number };
  weather?: 'clear' | 'rain' | 'mist';
  timeOfDay?: number;
}

export interface GameSettings {
  graphicsQuality: 'low' | 'medium' | 'high' | 'ultra';
  resolutionScale: number;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  joystickSensitivity: number;
  joystickSize: number;
  buttonScale: number;
  leftHanded: boolean;
  subtitlesEnabled: boolean;
  voiceEnabled: boolean;
  language: string;
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  bio: string;
  avatarCharacterKey: CharacterKey;
  level: number;
  xp: number;
  echoShards: number;
  totalPlaySeconds: number;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  profile: PlayerProfile;
}

export interface InventoryItemData {
  itemKey: string;
  name: string;
  description: string;
  category: string;
  quantity: number;
  acquiredAt?: string;
}

export interface RemotePlayer {
  userId: string;
  username: string;
  displayName: string;
  characterKey: CharacterKey;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: string;
  mood: CharacterMood;
}

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  text: string;
  sentAt: string;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  status: string;
  maxPlayers: number;
  memberCount: number;
  hostName: string;
  activeMissionKey?: string | null;
}

export interface CelebrationData {
  missionKey: string;
  title: string;
  rewardXp: number;
  rewardShards: number;
  rewardItem?: string | null;
  completedBy?: string;
}

export interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  health: number;
  energy: number;
  speed: number;
  isGrounded: boolean;
  isSprinting: boolean;
  timeOfDay: number;
  weather: 'clear' | 'rain' | 'mist';
  nearbyLabel?: string;
  nearbyType?: 'mission' | 'npc' | 'location' | 'item' | 'vehicle' | 'interact' | 'door';
  nearbyId?: string;
  fps: number;
  inVehicle?: boolean;
  vehicleName?: string;
  vehicleHealth?: number;
  vehicleMaxHealth?: number;
  vehicleSpeed?: number;
  vehicleDisabled?: boolean;
  wantedLevel?: number;
  oxygen?: number;
  inWater?: boolean;
  isSitting?: boolean;
  isRecovering?: boolean;
  buildMode?: boolean;
  isDead?: boolean;
  damageFlash?: number;
  activeGear?: 'slap' | 'kick' | 'aether_baton' | 'pulse_blaster';
}

export interface VehicleDef {
  key: string;
  name: string;
  category: 'sedan' | 'coupe' | 'suv' | 'truck' | 'police';
  price: number;
  maxHealth: number;
  topSpeed: number;
  accel: number;
  colorHex: string;
  desc: string;
}

export interface PropertyDef {
  key: string;
  name: string;
  price: number;
  x: number;
  z: number;
  desc: string;
}

export interface BuildCatalogItem {
  kind: string;
  label: string;
  category: 'structure' | 'furniture' | 'decor' | 'garden';
  colorHex: string;
  size: [number, number, number];
  desc: string;
}

export interface PlacedBuilding {
  objectKey: string;
  kind: string;
  label: string;
  posX: number;
  posY: number;
  posZ: number;
  rotY: number;
  colorHex: string;
  propertyKey?: string;
  isOpen?: boolean;
}

export interface JobDef {
  key: string;
  title: string;
  pay: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  locationName: string;
  desc: string;
  objective: string;
  colorHex: string;
}

export interface SubtitleData {
  speaker: string;
  text: string;
  color?: string;
}

export interface DamagePopup {
  id: number;
  text: string;
  color: string;
}
