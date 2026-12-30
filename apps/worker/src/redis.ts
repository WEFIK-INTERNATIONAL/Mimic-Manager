/*! Mimic Manager | (c) 2026 Wefik | AGPL-3.0-or-later */

import { Redis } from 'ioredis';

export const DEFAULT_REDIS_URI =
  'redis://localhost:6379';

export function getRedisUri(): string {
  if (typeof process !== 'undefined' && process.env) {
    return process.env.REDIS_URL || process.env.REDIS_URI || DEFAULT_REDIS_URI;
  }
  return DEFAULT_REDIS_URI;
}

export function createRedisClient(uri: string = getRedisUri()): Redis {
  return new Redis(uri, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  });
}

export const redis = createRedisClient();
