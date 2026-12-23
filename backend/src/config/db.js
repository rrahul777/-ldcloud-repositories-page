import mongoose from 'mongoose';

const DEFAULT_MONGODB_URI = 'mongodb://127.0.0.1:27017/ldcloud_mirror';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Connect to local self-hosted MongoDB using Mongoose.
 * Rejects external MongoDB Atlas SRV/cloud URIs if accidentally misconfigured.
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDB() {
  const uri = (process.env.MONGODB_URI || DEFAULT_MONGODB_URI).trim();

  if (uri.startsWith('mongodb+srv://')) {
    throw new Error(
      'External mongodb+srv:// URIs are prohibited by policy. Use local mongodb://127.0.0.1:27017/ldcloud_mirror.'
    );
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected from local database');
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  const { host, port, name } = mongoose.connection;
  console.log(`[MongoDB] Connected to ${host}:${port}/${name}`);
  return mongoose;
}

/**
 * Return current Mongoose connection health metadata for /api/health.
 */
export function getMongoState() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] || 'unknown',
    host: mongoose.connection.host || null,
    port: mongoose.connection.port || null,
    database: mongoose.connection.name || null,
  };
}
