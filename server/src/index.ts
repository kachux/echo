import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './env.js';
import { prisma } from './prisma.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import progressRoutes from './routes/progress.js';
import missionRoutes from './routes/missions.js';
import inventoryRoutes from './routes/inventory.js';
import friendRoutes from './routes/friends.js';
import roomRoutes from './routes/rooms.js';
import worldRoutes from './routes/world.js';
import { attachMultiplayer } from './socket/multiplayer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (env.CLIENT_ORIGINS.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        return cb(null, true);
      }
      return cb(null, true); // Allow LAN mobile testing during development
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Health check verifies live PostgreSQL connectivity
app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected', game: 'ECHO', year: 2026 });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', message: String(err) });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api', profileRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/missions', missionRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/world', worldRoutes);

// Serve built client when deployed together
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Central error handler
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ECHO API Error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

attachMultiplayer(io);

server.listen(env.PORT, '0.0.0.0', () => {
  console.log(`ECHO server running on http://localhost:${env.PORT}`);
});
