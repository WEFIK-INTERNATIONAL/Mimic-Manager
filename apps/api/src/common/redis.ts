/*! Mimic Manager | (c) 2026 Wefik | AGPL-3.0-or-later */

import { Redis } from 'ioredis';
import { createClient } from 'redis';

// Used only when REDIS_URL / REDIS_URI is not set. Never put a real address here.
export const DEFAULT_REDIS_URI = 'redis://localhost:6379';

export function getRedisUri(): string {
  if (typeof process !== 'undefined' && process.env) {
    return process.env.REDIS_URL || process.env.REDIS_URI || DEFAULT_REDIS_URI;
  }
  return DEFAULT_REDIS_URI;
}

// 1. Official node-redis Client (v6)
export const nodeRedisClient = createClient({ url: getRedisUri() });

nodeRedisClient.on('error', (err) => {
  console.log('Redis Client Error', err);
});

export async function connectNodeRedis() {
  if (!nodeRedisClient.isOpen) {
    await nodeRedisClient.connect();
  }
  return nodeRedisClient;
}

export async function disconnectNodeRedis() {
  if (nodeRedisClient.isOpen) {
    await nodeRedisClient.disconnect();
  }
}

// 2. ioredis Client (for BullMQ queues and legacy pipelines)
export function createRedisClient(uri: string = getRedisUri()): Redis {
  return new Redis(uri, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  });
}

export const redis = createRedisClient();

export async function checkRedisHealth(): Promise<boolean> {
  try {
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch (err) {
    console.error('[Redis] Health check error:', err);
    return false;
  }
}
