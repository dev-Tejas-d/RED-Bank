import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connect to MongoDB using MONGODB_URI.
 * Falls back to mongodb-memory-server when local/remote MongoDB is unavailable
 * and ALLOW_MEMORY_DB_FALLBACK !== 'false', making hackathon demos zero-config.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/redbank';
  const allowFallback =
    process.env.NODE_ENV === 'production'
      ? process.env.ALLOW_MEMORY_DB_FALLBACK === 'true'
      : process.env.ALLOW_MEMORY_DB_FALLBACK !== 'false';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log(`[DB] Connected to MongoDB: ${uri}`);
    return { mode: 'mongodb', uri };
  } catch (err) {
    if (!allowFallback) {
      throw err;
    }
    console.warn(`[DB] Could not connect to ${uri} (${err.message}). Starting in-memory MongoDB for demo...`);
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`[DB] Connected to in-memory MongoDB: ${memUri}`);
    return { mode: 'memory', uri: memUri };
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
