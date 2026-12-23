import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import {
  startSessionCleanupTimer,
  stopSessionCleanupTimer,
} from './middleware/authMiddleware.js';
import { seedDefaults } from './models/seedDefaults.js';
import authRoutes from './routes/authRoutes.js';
import catalogRoutes from './routes/catalogRoutes.js';
import factRoutes from './routes/factRoutes.js';
import repositoryRoutes from './routes/repositoryRoutes.js';
import routeRoutes from './routes/routeRoutes.js';
import statRoutes from './routes/statRoutes.js';

const PORT = Number(process.env.PORT) || 5176;
const HOST = process.env.HOST || '0.0.0.0';
const CORS_ORIGIN = (process.env.CORS_ORIGIN || '*').trim();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const corsOrigins =
  CORS_ORIGIN === '*'
    ? true
    : CORS_ORIGIN.split(',')
        .map((item) => item.trim())
        .filter(Boolean);

app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tab-Id', 'X-Tab-Gen'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Security headers + strict no-store cache headers on every API response
app.use('/api', (_req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  });
  next();
});

app.use('/api', catalogRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/repositories', repositoryRoutes);
app.use('/api/stats', statRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/facts', factRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, error: 'API endpoint not found.' });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
    return;
  }
  console.error('[API Error]', err);
  res.status(500).json({
    ok: false,
    error: 'Internal server error.',
  });
});

async function startServer() {
  await connectDB();
  await seedDefaults();
  startSessionCleanupTimer();

  const server = app.listen(PORT, HOST, () => {
    console.log(
      `[API] LD Cloud Mirror API listening on http://${HOST}:${PORT}`
    );
  });

  const shutdown = async (signal) => {
    console.log(`[API] Received ${signal}, shutting down gracefully...`);
    stopSessionCleanupTimer();
    server.close(async () => {
      try {
        await mongoose.connection.close();
      } finally {
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Startup Error] Failed to start backend server:', err.message);
  process.exit(1);
});
