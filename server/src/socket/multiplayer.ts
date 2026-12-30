import { Server as SocketIOServer, type Socket } from 'socket.io';
import { verifyToken } from '../auth.js';
import { prisma } from '../prisma.js';

interface PlayerState {
  socketId: string;
  userId: string;
  username: string;
  displayName: string;
  characterKey: string;
  roomCode: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: string;
  mood: string;
  updatedAt: number;
}

const roomPlayers = new Map<string, Map<string, PlayerState>>();
const socketToMeta = new Map<string, { userId: string; roomCode: string }>();
const onlineUsers = new Map<string, { socketId: string; username: string; displayName: string; roomCode?: string }>();

function getRoomSnapshot(code: string): PlayerState[] {
  const map = roomPlayers.get(code);
  return map ? Array.from(map.values()) : [];
}

export function attachMultiplayer(io: SocketIOServer) {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('AUTH_REQUIRED'));
    }
    try {
      const payload = verifyToken(token);
      const profile = await prisma.playerProfile.findUnique({ where: { userId: payload.userId } });
      socket.data.userId = payload.userId;
      socket.data.username = payload.username;
      socket.data.displayName = profile?.displayName ?? payload.username;
      next();
    } catch {
      next(new Error('INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId: string = socket.data.userId;
    const username: string = socket.data.username;
    const displayName: string = socket.data.displayName;

    onlineUsers.set(userId, { socketId: socket.id, username, displayName });
    io.emit('presence:online', Array.from(onlineUsers.values()));

    socket.on('room:join', async (payload: { code: string; characterKey?: string; x?: number; y?: number; z?: number }) => {
      const code = String(payload?.code || '').toUpperCase().trim();
      if (!code) return;

      const room = await prisma.multiplayerRoom.findUnique({ where: { code } });
      if (!room || room.status === 'CLOSED') {
        socket.emit('room:error', { error: 'Room not found or closed.' });
        return;
      }

      // Leave previous room if any
      const prev = socketToMeta.get(socket.id);
      if (prev && prev.roomCode !== code) {
        socket.leave(prev.roomCode);
        const prevMap = roomPlayers.get(prev.roomCode);
        if (prevMap) {
          prevMap.delete(prev.userId);
          io.to(prev.roomCode).emit('room:playerLeft', { userId: prev.userId });
          if (prevMap.size === 0) roomPlayers.delete(prev.roomCode);
        }
      }

      socket.join(code);
      if (!roomPlayers.has(code)) roomPlayers.set(code, new Map());
      const state: PlayerState = {
        socketId: socket.id,
        userId,
        username,
        displayName,
        characterKey: payload.characterKey || 'kael',
        roomCode: code,
        x: typeof payload.x === 'number' ? payload.x : 0,
        y: typeof payload.y === 'number' ? payload.y : 0,
        z: typeof payload.z === 'number' ? payload.z : 18,
        rotY: 0,
        anim: 'idle',
        mood: 'determined',
        updatedAt: Date.now(),
      };
      roomPlayers.get(code)!.set(userId, state);
      socketToMeta.set(socket.id, { userId, roomCode: code });
      onlineUsers.set(userId, { socketId: socket.id, username, displayName, roomCode: code });

      socket.emit('room:joined', {
        code,
        roomName: room.name,
        activeMissionKey: room.activeMissionKey,
        players: getRoomSnapshot(code),
      });
      socket.to(code).emit('room:playerJoined', state);
      io.emit('presence:online', Array.from(onlineUsers.values()));
    });

    socket.on('player:move', (p: { x: number; y: number; z: number; rotY: number; anim?: string; mood?: string }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      const map = roomPlayers.get(meta.roomCode);
      const state = map?.get(meta.userId);
      if (!state) return;

      state.x = Number.isFinite(p.x) ? p.x : state.x;
      state.y = Number.isFinite(p.y) ? p.y : state.y;
      state.z = Number.isFinite(p.z) ? p.z : state.z;
      state.rotY = Number.isFinite(p.rotY) ? p.rotY : state.rotY;
      state.anim = typeof p.anim === 'string' ? p.anim.slice(0, 24) : state.anim;
      state.mood = typeof p.mood === 'string' ? p.mood.slice(0, 24) : state.mood;
      state.updatedAt = Date.now();

      socket.to(meta.roomCode).emit('player:state', state);
    });

    socket.on('player:ability', (p: { ability: string; x: number; y: number; z: number }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      socket.to(meta.roomCode).emit('player:ability', {
        userId,
        ability: String(p?.ability || 'pulse').slice(0, 32),
        x: p.x,
        y: p.y,
        z: p.z,
      });
    });

    socket.on('chat:message', (p: { text: string }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      const text = String(p?.text || '').trim().slice(0, 280);
      if (!text) return;
      io.to(meta.roomCode).emit('chat:message', {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId,
        username,
        displayName,
        text,
        sentAt: new Date().toISOString(),
      });
    });

    socket.on('mission:complete', async (p: { missionKey: string; title: string; rewardXp: number; rewardShards: number }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      // Broadcast celebration to EVERY party member in the room so they dance & see the seal together!
      io.to(meta.roomCode).emit('mission:celebrate', {
        missionKey: p.missionKey,
        title: p.title,
        rewardXp: p.rewardXp,
        rewardShards: p.rewardShards,
        completedBy: displayName,
        at: Date.now(),
      });
    });

    socket.on('mission:select', async (p: { missionKey: string }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      await prisma.multiplayerRoom.update({
        where: { code: meta.roomCode },
        data: { activeMissionKey: p.missionKey },
      }).catch(() => {});
      io.to(meta.roomCode).emit('mission:changed', { missionKey: p.missionKey });
    });

    // Synchronize sandbox buildings, vehicles & wanted level across party members
    socket.on('building:placed', (b: Record<string, unknown>) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      socket.to(meta.roomCode).emit('building:placed', { ...b, byUserId: userId, byName: displayName });
    });

    socket.on('building:removed', (p: { objectKey: string }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      socket.to(meta.roomCode).emit('building:removed', { objectKey: p.objectKey });
    });

    socket.on('vehicle:state', (v: Record<string, unknown>) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      socket.to(meta.roomCode).emit('vehicle:state', { ...v, userId });
    });

    socket.on('police:wanted', (p: { level: number }) => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      socket.to(meta.roomCode).emit('police:wanted', { userId, displayName, level: p.level });
    });

    socket.on('friend:invite', (p: { targetUserId: string; roomCode: string; roomName: string }) => {
      const target = onlineUsers.get(p.targetUserId);
      if (target) {
        io.to(target.socketId).emit('friend:invited', {
          fromUserId: userId,
          fromName: displayName,
          roomCode: p.roomCode,
          roomName: p.roomName,
        });
      }
    });

    socket.on('room:leave', () => {
      const meta = socketToMeta.get(socket.id);
      if (!meta) return;
      socket.leave(meta.roomCode);
      const map = roomPlayers.get(meta.roomCode);
      if (map) {
        map.delete(meta.userId);
        io.to(meta.roomCode).emit('room:playerLeft', { userId: meta.userId });
        if (map.size === 0) roomPlayers.delete(meta.roomCode);
      }
      socketToMeta.delete(socket.id);
      onlineUsers.set(userId, { socketId: socket.id, username, displayName });
      io.emit('presence:online', Array.from(onlineUsers.values()));
    });

    socket.on('disconnect', () => {
      const meta = socketToMeta.get(socket.id);
      if (meta) {
        const map = roomPlayers.get(meta.roomCode);
        if (map) {
          map.delete(meta.userId);
          io.to(meta.roomCode).emit('room:playerLeft', { userId: meta.userId });
          if (map.size === 0) roomPlayers.delete(meta.roomCode);
        }
        socketToMeta.delete(socket.id);
      }
      if (onlineUsers.get(userId)?.socketId === socket.id) {
        onlineUsers.delete(userId);
      }
      io.emit('presence:online', Array.from(onlineUsers.values()));
    });
  });
}
