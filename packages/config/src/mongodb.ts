/*! Mimic Manager | (c) 2026 Wefik | AGPL-3.0-or-later */

import { MongoClient } from 'mongodb';

export const DEFAULT_MONGODB_URI =
  'mongodb://localhost:27017/mimic-manager';

export function getMongoUri(): string {
  if (typeof process !== 'undefined' && process.env) {
    return process.env.MIMIC_MANAGER_MONGODB_URI || process.env.MONGODB_URI || DEFAULT_MONGODB_URI;
  }
  return DEFAULT_MONGODB_URI;
}

export const client = new MongoClient(getMongoUri());

export async function connectToMongoDB(): Promise<MongoClient | undefined> {
  try {
    await client.connect();
    console.log('You successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.dir(err);
    throw err;
  }
}

// Call this only when your application terminates
export async function disconnectFromMongoDB(): Promise<void> {
  await client.close();
}
