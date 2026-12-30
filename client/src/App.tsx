import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Maximize, Play } from 'lucide-react';
import { EchoEngine } from './game/EchoEngine';
import { audioEngine } from './audio/AudioEngine';
import { api, getToken, setToken } from './api';
import {
  clearSyncQueue,
  enqueueSync,
  getSyncQueue,
  loadLocalSave,
  loadLocalSettings,
  persistLocalSave,
  persistLocalSettings,
  resetLocalSave,
} from './offline/db';
import { DEFAULT_MISSIONS, STORY_SCENES } from './data/storyData';
import type {
  AppScreen,
  AuthUser,
  CelebrationData,
  CharacterKey,
  ChatMessage,
  DialogueScene,
  GameMode,
  GameSettings,
  InventoryItemData,
  MissionDef,
  PlayerSnapshot,
  RemotePlayer,
} from './types';
import { KaelLogo } from './ui/KaelLogo';
import { CinematicOverlay } from './ui/CinematicOverlay';
import { MainMenu } from './ui/MainMenu';
import { Hud } from './ui/Hud';
import { TouchControls } from './ui/TouchControls';
import { WorldMapModal } from './ui/WorldMapModal';
import { DialogueBox } from './ui/DialogueBox';
import { MissionCelebration } from './ui/MissionCelebration';
import { CharactersModal } from './ui/CharactersModal';
import { AuthModal } from './ui/AuthModal';
import { MultiplayerLobby } from './ui/MultiplayerLobby';
import { ChatPanel } from './ui/ChatPanel';
import { InventoryModal } from './ui/InventoryModal';
import { SettingsModal } from './ui/SettingsModal';
import { PauseMenu } from './ui/PauseMenu';

const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  resolutionScale: 1.0,
  musicVolume: 0.65,
  sfxVolume: 0.8,
  cameraSensitivity: 1.0,
  joystickSensitivity: 1.0,
  joystickSize: 1.0,
  buttonScale: 1.0,
  leftHanded: false,
  language: 'en',
};

const INITIAL_SNAP: PlayerSnapshot = {
  x: 0,
  y: 0,
  z: 18,
  rotY: Math.PI,
  health: 100,
  energy: 100,
  speed: 0,
  isGrounded: true,
  isSprinting: false,
  timeOfDay: 18.8,
  weather: 'clear',
  fps: 60,
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EchoEngine | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const completingMissionRef = useRef<string | null>(null);

  const [screen, setScreen] = useState<AppScreen>('permission');
  const [loadPct, setLoadPct] = useState(0);
  const [shotIndex, setShotIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);

  const [mode, setMode] = useState<GameMode>('STORY');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [selectedChar, setSelectedChar] = useState<CharacterKey>('kael');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'offline' | 'syncing'>('offline');

  const [missions, setMissions] = useState<MissionDef[]>(DEFAULT_MISSIONS);
  const [completedMissions, setCompletedMissions] = useState<string[]>([]);
  const [activeMissionKey, setActiveMissionKey] = useState<string | null>('story_watch_signal');
  const [discovered, setDiscovered] = useState<string[]>(['meridian_plaza']);
  const [inventory, setInventory] = useState<InventoryItemData[]>([]);
  const [xp, setXp] = useState(0);
  const [shards, setShards] = useState(0);
  const [level, setLevel] = useState(1);
  const [introWatched, setIntroWatched] = useState(false);
  const [hasContinue, setHasContinue] = useState(false);

  const [snap, setSnap] = useState<PlayerSnapshot>(INITIAL_SNAP);
  const [dialogue, setDialogue] = useState<{ scene: DialogueScene; missionKey?: string } | null>(null);
  const [celebration, setCelebration] = useState<CelebrationData | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [showMap, setShowMap] = useState(false);
  const [showCharacters, setShowCharacters] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showLobby, setShowLobby] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPause, setShowPause] = useState(false);

  // Multiplayer state
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayer[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<Array<{ userId: string; username: string; displayName: string; roomCode?: string }>>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inviteBanner, setInviteBanner] = useState<{ fromName: string; roomCode: string; roomName: string } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  const activeMission = useMemo(
    () => missions.find((m) => m.key === activeMissionKey) ?? null,
    [missions, activeMissionKey]
  );

  // Detect invite link ?room=CODE
  const pendingInviteRoomRef = useRef<string | null>(
    new URLSearchParams(window.location.search).get('room')?.toUpperCase() || null
  );

  // Fullscreen management (never blocks UI transition if denied or unsupported)
  const toggleFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        const req = document.documentElement.requestFullscreen?.();
        if (req && typeof req.catch === 'function') {
          req.catch(() => {});
        }
      } else {
        const ex = document.exitFullscreen?.();
        if (ex && typeof ex.catch === 'function') {
          ex.catch(() => {});
        }
      }
    } catch {
      // Gracefully remain playable when fullscreen permission is denied
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Online/offline listeners + auto-sync
  const syncOfflineQueueToServer = useCallback(async () => {
    if (!getToken() || !navigator.onLine) return;
    setSyncStatus('syncing');
    try {
      const local = await loadLocalSave();
      const queue = await getSyncQueue();
      const completedFromQueue = queue
        .filter((q) => q.kind === 'mission_complete' && q.missionKey)
        .map((q) => ({ missionKey: q.missionKey!, syncKey: q.syncKey, completedAt: q.timestamp }));
      const itemsFromQueue = queue.filter((q) => q.kind === 'item_collected' && q.item).map((q) => q.item!);

      const res = await api.syncOffline({
        progress: {
          discoveredLocations: local.discoveredLocations,
          choicesMade: local.choicesMade,
          introWatched: local.introWatched,
          storyStage: local.storyStage,
        },
        completedMissions: completedFromQueue,
        collectedItems: itemsFromQueue,
      });

      await clearSyncQueue();
      setCompletedMissions(res.missionProgress.filter((m) => m.status === 'COMPLETED').map((m) => m.missionKey));
      setInventory(res.inventory);
      if (res.profile) {
        setXp(res.profile.xp);
        setShards(res.profile.echoShards);
        setLevel(res.profile.level);
      }
      setSyncStatus('synced');
      if (res.newlyCompleted.length > 0) {
        showToast(`Synced ${res.newlyCompleted.length} offline mission(s) safely!`);
      }
    } catch {
      setSyncStatus('offline');
    }
  }, [showToast]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void syncOfflineQueueToServer();
    };
    const onOffline = () => {
      setOnline(false);
      setSyncStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncOfflineQueueToServer]);

  // Complete Mission & Trigger Celebration Seal + Dance + VFX + Sync
  const finalizeMission = useCallback(
    async (missionKey: string, choiceValue?: string) => {
      if (completedMissions.includes(missionKey)) return;
      const m = missions.find((x) => x.key === missionKey);
      if (!m) return;

      const syncKey = `${missionKey}_${Date.now()}`;
      setCompletedMissions((prev) => Array.from(new Set([...prev, missionKey])));

      // Pick next available mission in the same mode
      const next = missions.find(
        (x) => x.mode === m.mode && x.key !== missionKey && x.prerequisite === missionKey
      );
      setActiveMissionKey(next?.key ?? null);

      // Update local state immediately
      let rewardXp = m.rewardXp;
      let rewardShards = m.rewardShards;
      const newInv: InventoryItemData[] = m.rewardItemKey && m.rewardItemName
        ? [{ itemKey: m.rewardItemKey, name: m.rewardItemName, description: `Earned from "${m.title}".`, category: 'story_relic', quantity: 1 }]
        : [];

      if (newInv.length) {
        setInventory((prev) => (prev.some((i) => i.itemKey === newInv[0].itemKey) ? prev : [...newInv, ...prev]));
      }
      setXp((prev) => {
        const nextXp = prev + rewardXp;
        setLevel(Math.max(1, Math.floor(nextXp / 250) + 1));
        return nextXp;
      });
      setShards((prev) => prev + rewardShards);

      // Save to IndexedDB always (offline-safe!)
      await persistLocalSave({
        completedMissions: [...completedMissions, missionKey],
        activeMissionKey: next?.key ?? null,
        inventory: [...newInv, ...inventory],
        xp: xp + rewardXp,
        echoShards: shards + rewardShards,
        level: Math.max(1, Math.floor((xp + rewardXp) / 250) + 1),
        choicesMade: choiceValue ? { [missionKey]: choiceValue } : undefined,
      });

      // Persist to PostgreSQL if authenticated & online, else queue for safe deduplicated sync
      if (user && navigator.onLine && mode !== 'OFFLINE') {
        try {
          const res = await api.completeMission(missionKey, { syncKey, choice: choiceValue });
          rewardXp = res.rewardXp;
          rewardShards = res.rewardShards;
          if (res.profile) {
            setXp(res.profile.xp);
            setShards(res.profile.echoShards);
            setLevel(res.profile.level);
          }
          setSyncStatus('synced');
        } catch {
          await enqueueSync({ kind: 'mission_complete', missionKey, syncKey });
          setSyncStatus('offline');
        }
      } else {
        await enqueueSync({ kind: 'mission_complete', missionKey, syncKey });
      }

      // Broadcast synchronized celebration to multiplayer party members!
      if (mode === 'MULTIPLAYER' && socketRef.current && roomCode) {
        socketRef.current.emit('mission:complete', {
          missionKey: m.key,
          title: m.title,
          rewardXp,
          rewardShards,
        });
      }

      // Trigger Celebration Seal, Sound, VFX, and Kael's 3D Victory Dance!
      audioEngine.playMissionComplete();
      engineRef.current?.setMode('celebration');
      setCelebration({
        missionKey: m.key,
        title: m.title,
        rewardXp,
        rewardShards,
        rewardItem: m.rewardItemName ?? null,
      });
    },
    [completedMissions, inventory, missions, mode, roomCode, shards, user, xp]
  );

  // Trigger mission story dialogue or immediate celebration
  const handleMissionTrigger = useCallback(
    (missionKey: string) => {
      if (completingMissionRef.current === missionKey || completedMissions.includes(missionKey)) return;
      completingMissionRef.current = missionKey;

      const scene = STORY_SCENES[missionKey];
      if (scene && mode === 'STORY') {
        if (scene.weather) engineRef.current?.setWeather(scene.weather);
        if (scene.timeOfDay !== undefined) engineRef.current?.setTimeOfDay(scene.timeOfDay);
        engineRef.current?.setDialogueFocus({ x: snap.x, y: snap.y, z: snap.z, distance: 5.5, height: 2.2 });
        engineRef.current?.setMode('dialogue');
        audioEngine.setMood(missionKey.includes('vault') || missionKey.includes('climax') ? 'emotional' : 'mystery');
        setDialogue({ scene, missionKey });
      } else {
        void finalizeMission(missionKey).finally(() => {
          completingMissionRef.current = null;
        });
      }
    },
    [completedMissions, finalizeMission, mode, snap.x, snap.y, snap.z]
  );

  const handleInteractNpc = useCallback(
    (npcId: string, characterKey?: CharacterKey) => {
      // Check if active mission matches this NPC character
      if (activeMission && activeMission.characterKey === characterKey && mode === 'STORY') {
        handleMissionTrigger(activeMission.key);
        return;
      }
      const scene = STORY_SCENES[npcId];
      if (scene) {
        engineRef.current?.setMode('dialogue');
        setDialogue({ scene });
      }
    },
    [activeMission, handleMissionTrigger, mode]
  );

  // Keep latest handlers & roomCode in refs so EchoEngine always invokes fresh closures
  const missionTriggerRef = useRef(handleMissionTrigger);
  const npcInteractRef = useRef(handleInteractNpc);
  const roomCodeRef = useRef<string | null>(null);
  const userRef = useRef<AuthUser | null>(null);
  missionTriggerRef.current = handleMissionTrigger;
  npcInteractRef.current = handleInteractNpc;
  roomCodeRef.current = roomCode;
  userRef.current = user;

  // Initialize Three.js Engine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new EchoEngine(host, settings, {
      onSnapshot: (s) => setSnap(s),
      onDiscoverLocation: (key, name) => {
        setDiscovered((prev) => (prev.includes(key) ? prev : [...prev, key]));
        showToast(`Discovered: ${name}`);
        void persistLocalSave({ discoveredLocations: [key] });
      },
      onMissionTrigger: (mKey) => missionTriggerRef.current(mKey),
      onInteractNpc: (npcId, cKey) => npcInteractRef.current(npcId, cKey),
      onAbilityUsed: (ability, x, y, z) => {
        if (socketRef.current && roomCodeRef.current) {
          socketRef.current.emit('player:ability', { ability, x, y, z });
        }
      },
      onCinematicShot: (idx) => setShotIndex(idx),
      onCinematicComplete: () => {
        setIntroWatched(true);
        void persistLocalSave({ introWatched: true });
        if (userRef.current && navigator.onLine) {
          void api.saveProgress({ introWatched: true }).catch(() => {});
        }
        engine.setMode('menu');
        audioEngine.setMood('menu');
        setScreen('menu');
      },
      onMoveBroadcast: (x, y, z, rotY, anim, mood) => {
        if (socketRef.current && roomCodeRef.current) {
          socketRef.current.emit('player:move', { x, y, z, rotY, anim, mood });
        }
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep engine callbacks fresh when React state updates
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setActiveMission(activeMission);
  }, [activeMission]);

  useEffect(() => {
    engineRef.current?.setDiscoveredLocations(discovered);
  }, [discovered]);

  useEffect(() => {
    engineRef.current?.setPlayerCharacter(selectedChar);
  }, [selectedChar]);

  useEffect(() => {
    engineRef.current?.applyGraphicsSettings(settings);
    audioEngine.setVolumes(settings.musicVolume, settings.sfxVolume);
    void persistLocalSettings(settings);
  }, [settings]);

  // Boot sequence: load local IndexedDB + backend session if online
  useEffect(() => {
    (async () => {
      const localSettings = await loadLocalSettings();
      if (localSettings) setSettings(localSettings);

      const local = await loadLocalSave();
      setDiscovered(local.discoveredLocations);
      setCompletedMissions(local.completedMissions);
      setActiveMissionKey(local.activeMissionKey);
      setInventory(local.inventory);
      setXp(local.xp);
      setShards(local.echoShards);
      setLevel(local.level);
      setIntroWatched(local.introWatched);
      setHasContinue(local.completedMissions.length > 0 || local.discoveredLocations.length > 1);

      if (navigator.onLine) {
        try {
          const cat = await api.getMissions();
          if (cat.missions?.length) setMissions(cat.missions);
        } catch {
          // fallback to bundled DEFAULT_MISSIONS offline
        }

        if (getToken()) {
          try {
            const me = await api.me();
            setUser(me.user);
            setSyncStatus('synced');
            await syncOfflineQueueToServer();
          } catch {
            setToken(null);
            setSyncStatus('offline');
          }
        }
      }
    })();
  }, [syncOfflineQueueToServer]);

  // Connect Socket.IO when authenticated
  useEffect(() => {
    if (!user || !navigator.onLine) return;
    const token = getToken();
    if (!token) return;

    const socketUrl = (import.meta.env.VITE_SOCKET_URL as string | undefined) || undefined;
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('presence:online', (list) => setOnlineUsers(list));
    socket.on('room:joined', (data: { code: string; players: RemotePlayer[]; activeMissionKey?: string }) => {
      setRoomCode(data.code);
      setRemotePlayers(data.players.filter((p) => p.userId !== user.id));
      engineRef.current?.syncRemotePlayers(data.players, user.id);
      if (data.activeMissionKey) setActiveMissionKey(data.activeMissionKey);
      showToast(`Joined room ${data.code}`);
    });
    socket.on('room:playerJoined', (p: RemotePlayer) => {
      setRemotePlayers((prev) => [...prev.filter((x) => x.userId !== p.userId), p]);
      showToast(`${p.displayName} joined your party!`);
    });
    socket.on('room:playerLeft', ({ userId }: { userId: string }) => {
      setRemotePlayers((prev) => {
        const next = prev.filter((x) => x.userId !== userId);
        engineRef.current?.syncRemotePlayers(next, user.id);
        return next;
      });
    });
    socket.on('player:state', (p: RemotePlayer) => {
      setRemotePlayers((prev) => {
        const next = [...prev.filter((x) => x.userId !== p.userId), p];
        engineRef.current?.syncRemotePlayers(next, user.id);
        return next;
      });
    });
    socket.on('player:ability', (data: { ability: string; x: number; y: number; z: number }) => {
      engineRef.current?.triggerRemoteAbility(data.x, data.y, data.z, data.ability);
    });
    socket.on('chat:message', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-60), msg]);
    });
    socket.on('mission:celebrate', (data: CelebrationData) => {
      audioEngine.playMissionComplete();
      engineRef.current?.setMode('celebration');
      setCelebration(data);
    });
    socket.on('friend:invited', (inv: { fromName: string; roomCode: string; roomName: string }) => {
      setInviteBanner(inv);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, showToast]);

  // Global keyboard shortcuts (M for map, Esc for pause)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (screen !== 'playing') return;
      if (e.code === 'KeyM') {
        setShowMap((v) => !v);
      } else if (e.code === 'Escape') {
        setShowMap(false);
        setShowInventory(false);
        setShowSettings(false);
        setShowLobby(false);
        setShowPause((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  // First user interaction: unlock audio, request fullscreen (non-blocking), show loading -> cinematic (first visit) or menu
  const handleEnterGame = () => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    toggleFullscreen();
    setScreen('loading');
    setLoadPct(0);

    let p = 0;
    const timer = window.setInterval(() => {
      p += 18;
      setLoadPct(Math.min(100, p));
      if (p >= 100) {
        window.clearInterval(timer);
        if (!introWatched) {
          audioEngine.setMood('cinematic');
          engineRef.current?.setMode('cinematic');
          setScreen('cinematic');
        } else {
          audioEngine.setMood('menu');
          engineRef.current?.setMode('menu');
          setScreen('menu');
          if (pendingInviteRoomRef.current) {
            setShowLobby(true);
          }
        }
      }
    }, 95);
  };

  const handleSkipIntro = () => {
    audioEngine.playUiClick();
    setIntroWatched(true);
    void persistLocalSave({ introWatched: true });
    engineRef.current?.setMode('menu');
    audioEngine.setMood('menu');
    setScreen('menu');
  };

  const handleReplayIntro = () => {
    audioEngine.playUiClick();
    setShotIndex(0);
    audioEngine.setMood('cinematic');
    engineRef.current?.setMode('cinematic');
    setScreen('cinematic');
  };

  const startMode = async (nextMode: GameMode) => {
    audioEngine.playUiClick();
    setMode(nextMode);
    setHasContinue(true);

    const firstMission = missions.find((m) => m.mode === nextMode && !completedMissions.includes(m.key));
    if (firstMission) setActiveMissionKey(firstMission.key);

    if (nextMode === 'MULTIPLAYER') {
      engineRef.current?.setMode('playing');
      audioEngine.setMood('multiplayer');
      setScreen('playing');
      setShowLobby(true);
      return;
    }

    if (nextMode === 'OFFLINE') {
      engineRef.current?.clearRemotePlayers();
      setRoomCode(null);
      audioEngine.setMood('explore');
      showToast('Offline Mode active — saved locally on device');
    } else {
      engineRef.current?.clearRemotePlayers();
      setRoomCode(null);
      audioEngine.setMood('explore');
    }

    engineRef.current?.setMode('playing');
    setScreen('playing');
    void persistLocalSave({ activeMode: nextMode, activeMissionKey: firstMission?.key ?? null });
  };

  const handleSaveProgress = async () => {
    await persistLocalSave({
      posX: snap.x,
      posY: snap.y,
      posZ: snap.z,
      rotationY: snap.rotY,
      activeMode: mode,
      activeMissionKey,
      discoveredLocations: discovered,
      completedMissions,
      inventory,
      xp,
      echoShards: shards,
      level,
    });
    if (user && navigator.onLine && mode !== 'OFFLINE') {
      try {
        await api.saveProgress({
          posX: snap.x,
          posY: snap.y,
          posZ: snap.z,
          rotationY: snap.rotY,
          activeMode: mode,
          activeMissionKey,
          discoveredLocations: discovered,
        });
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline');
      }
    }
    showToast('Progress saved!');
  };

  const handleJoinRoom = (code: string) => {
    setRoomCode(code);
    socketRef.current?.emit('room:join', {
      code,
      characterKey: selectedChar,
      x: snap.x,
      y: snap.y,
      z: snap.z,
    });
  };

  const handleLeaveRoom = async () => {
    if (!roomCode) return;
    socketRef.current?.emit('room:leave');
    await api.leaveRoom(roomCode).catch(() => {});
    setRoomCode(null);
    setRemotePlayers([]);
    engineRef.current?.clearRemotePlayers();
    showToast('Left multiplayer room.');
  };

  return (
    <div className="echo-root">
      {/* Fullscreen Live 3D WebGL Canvas */}
      <div ref={canvasHostRef} className="echo-canvas-host" />

      {/* First-Interaction Fullscreen Gate */}
      {screen === 'permission' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: 'radial-gradient(circle at 50% 35%, rgba(18, 34, 72, 0.88) 0%, rgba(3, 6, 16, 0.96) 76%)',
            textAlign: 'center',
            gap: 18,
          }}
        >
          <div style={{ animation: 'floatSlow 3.5s ease-in-out infinite' }}>
            <KaelLogo size={102} glow />
          </div>
          <div>
            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(3rem, 11vw, 5.2rem)',
                fontWeight: 800,
                letterSpacing: '0.24em',
                background: 'linear-gradient(135deg, #f8fafc 0%, #38bdf8 55%, #a855f7 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                lineHeight: 1,
              }}
            >
              ECHO
            </h1>
            <p style={{ color: '#cbd5e1', letterSpacing: '0.16em', fontSize: '0.9rem', marginTop: 8, textTransform: 'uppercase' }}>
              Some secrets never disappear.
            </p>
          </div>
          <button
            onClick={handleEnterGame}
            className="btn-primary"
            style={{ padding: '15px 38px', fontSize: '1rem', borderRadius: 14, animation: 'pulseGlow 2.4s infinite' }}
          >
            <Play size={18} fill="currentColor" /> START GAME
          </button>
          <p style={{ fontSize: '0.72rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Maximize size={12} /> Enters fullscreen automatically • Works offline & online
          </p>
        </div>
      )}

      {/* Loading Progress Overlay */}
      {screen === 'loading' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 75,
            background: '#040712',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            padding: 24,
          }}
        >
          <KaelLogo size={76} glow />
          <div className="font-display" style={{ letterSpacing: '0.22em', fontSize: '1.15rem', color: '#38bdf8' }}>
            LOADING MERIDIAN 2026
          </div>
          <div style={{ width: 'min(280px, 78vw)', height: 6, borderRadius: 99, background: 'rgba(148,163,184,0.2)', overflow: 'hidden' }}>
            <div style={{ width: `${loadPct}%`, height: '100%', background: 'linear-gradient(90deg, #38bdf8, #a855f7)', transition: 'width 0.12s linear' }} />
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{loadPct}%</div>
        </div>
      )}

      {/* Opening 3D Cinematic */}
      {screen === 'cinematic' && <CinematicOverlay shotIndex={shotIndex} onSkip={handleSkipIntro} />}

      {/* Main Menu */}
      {screen === 'menu' && (
        <MainMenu
          hasContinue={hasContinue}
          isFullscreen={isFullscreen}
          user={user}
          online={online}
          onContinue={() => void startMode(mode)}
          onStartMode={(m) => void startMode(m)}
          onOpenCharacters={() => setShowCharacters(true)}
          onOpenSettings={() => setShowSettings(true)}
          onReplayIntro={handleReplayIntro}
          onOpenAuth={() => setShowAuth(true)}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {/* Active Gameplay HUD & Controls */}
      {screen === 'playing' && !dialogue && !celebration && (
        <>
          <Hud
            mode={mode}
            snap={snap}
            activeMission={activeMission}
            discovered={discovered}
            remotePlayers={remotePlayers}
            roomCode={roomCode}
            isFullscreen={isFullscreen}
            syncStatus={syncStatus}
            xp={xp}
            level={level}
            shards={shards}
            onOpenMap={() => setShowMap(true)}
            onOpenInventory={() => setShowInventory(true)}
            onOpenChat={() => setShowChat((v) => !v)}
            onOpenLobby={() => setShowLobby(true)}
            onOpenPause={() => setShowPause(true)}
            onToggleFullscreen={toggleFullscreen}
            onInteract={() => engineRef.current?.interact()}
          />
          <TouchControls
            settings={settings}
            nearbyLabel={snap.nearbyLabel}
            onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
            onCameraDrag={(dx, dy) => engineRef.current?.rotateCamera(dx, dy)}
            onJump={() => engineRef.current?.jump()}
            onSprint={(a) => engineRef.current?.setTouchSprint(a)}
            onInteract={() => engineRef.current?.interact()}
            onAbility={(kind) => engineRef.current?.useAbility(kind)}
          />
        </>
      )}

      {/* Emotional Story Dialogue */}
      {dialogue && (
        <DialogueBox
          scene={dialogue.scene}
          onFinish={(choiceValue) => {
            const mKey = dialogue.missionKey;
            setDialogue(null);
            audioEngine.setMood(mode === 'MULTIPLAYER' ? 'multiplayer' : 'explore');
            if (mKey) {
              void finalizeMission(mKey, choiceValue).finally(() => {
                completingMissionRef.current = null;
              });
            } else {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {/* Mission Completion Celebration Seal + Dance */}
      {celebration && (
        <MissionCelebration
          data={celebration}
          onDismiss={() => {
            setCelebration(null);
            engineRef.current?.setMode('playing');
          }}
        />
      )}

      {/* Friend Room Invite Notification */}
      {inviteBanner && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            top: 'calc(66px + var(--safe-top))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 75,
            padding: '10px 16px',
            borderRadius: 14,
            borderColor: '#a855f7',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: '0.8rem',
          }}
        >
          <span><strong>{inviteBanner.fromName}</strong> invited you to <strong>{inviteBanner.roomName}</strong></span>
          <button
            className="btn-primary"
            style={{ padding: '6px 12px', fontSize: '0.72rem' }}
            onClick={async () => {
              const code = inviteBanner.roomCode;
              setInviteBanner(null);
              try {
                await api.joinRoom(code, selectedChar);
                setMode('MULTIPLAYER');
                handleJoinRoom(code);
                engineRef.current?.setMode('playing');
                setScreen('playing');
              } catch {
                showToast('Could not join room.');
              }
            }}
          >
            Join
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className="glass-pill"
          style={{
            position: 'fixed',
            top: 'calc(18px + var(--safe-top))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 72,
            padding: '8px 16px',
            borderRadius: 99,
            borderColor: 'rgba(56,189,248,0.55)',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: '#e0f2fe',
            animation: 'fadeIn 0.2s ease',
            pointerEvents: 'none',
          }}
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      {showMap && (
        <WorldMapModal
          mode={mode}
          playerX={snap.x}
          playerZ={snap.z}
          discovered={discovered}
          completedMissions={completedMissions}
          missions={missions}
          activeMission={activeMission}
          remotePlayers={remotePlayers}
          onSelectMission={(k) => {
            setActiveMissionKey(k);
            showToast('Mission waypoint updated.');
          }}
          onFastTravel={(x, z, name) => {
            engineRef.current?.setPlayerPosition(x, z);
            showToast(`Traveled to ${name}`);
          }}
          onClose={() => setShowMap(false)}
        />
      )}

      {showCharacters && (
        <CharactersModal
          selectedCharacter={selectedChar}
          onSelectCharacter={(k) => {
            setSelectedChar(k);
            showToast(`Now playing as ${k.toUpperCase()}`);
          }}
          onClose={() => setShowCharacters(false)}
        />
      )}

      {showAuth && (
        <AuthModal
          user={user}
          onAuthenticated={(u) => {
            setUser(u);
            setXp(u.profile.xp);
            setShards(u.profile.echoShards);
            setLevel(u.profile.level);
            setSyncStatus('synced');
            void syncOfflineQueueToServer();
            showToast(`Welcome, ${u.profile.displayName}!`);
          }}
          onLoggedOut={() => {
            setUser(null);
            setSyncStatus('offline');
            setRoomCode(null);
            setRemotePlayers([]);
            engineRef.current?.clearRemotePlayers();
          }}
          onClose={() => setShowAuth(false)}
        />
      )}

      {showLobby && (
        <MultiplayerLobby
          user={user}
          characterKey={selectedChar}
          currentRoomCode={roomCode}
          remotePlayers={remotePlayers}
          onlineUsers={onlineUsers}
          onRequireAuth={() => setShowAuth(true)}
          onJoinRoom={(code) => handleJoinRoom(code)}
          onLeaveRoom={() => void handleLeaveRoom()}
          onInviteFriend={(targetUserId, rc, rn) => {
            socketRef.current?.emit('friend:invite', { targetUserId, roomCode: rc, roomName: rn });
            showToast('Invitation sent!');
          }}
          onClose={() => setShowLobby(false)}
        />
      )}

      {showChat && (
        <ChatPanel
          messages={chatMessages}
          onSend={(text) => socketRef.current?.emit('chat:message', { text })}
          onClose={() => setShowChat(false)}
        />
      )}

      {showInventory && <InventoryModal items={inventory} onClose={() => setShowInventory(false)} />}

      {showSettings && (
        <SettingsModal
          settings={settings}
          isFullscreen={isFullscreen}
          onChange={(next) => {
            setSettings(next);
            if (user && navigator.onLine) void api.saveSettings(next).catch(() => {});
          }}
          onToggleFullscreen={toggleFullscreen}
          onReplayIntro={handleReplayIntro}
          onResetSave={async () => {
            const fresh = await resetLocalSave();
            setCompletedMissions(fresh.completedMissions);
            setDiscovered(fresh.discoveredLocations);
            setInventory([]);
            setXp(0);
            setShards(0);
            setLevel(1);
            setActiveMissionKey('story_watch_signal');
            showToast('Local save cleared.');
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showPause && (
        <PauseMenu
          onResume={() => setShowPause(false)}
          onSave={() => void handleSaveProgress()}
          onOpenMap={() => { setShowPause(false); setShowMap(true); }}
          onOpenInventory={() => { setShowPause(false); setShowInventory(true); }}
          onOpenSettings={() => { setShowPause(false); setShowSettings(true); }}
          onReturnMenu={() => {
            setShowPause(false);
            engineRef.current?.setMode('menu');
            audioEngine.setMood('menu');
            setScreen('menu');
          }}
        />
      )}
    </div>
  );
}
