/*! Mimic Manager | (c) 2026 Wefik | AGPL-3.0-or-later */

import { describe, it, expect, vi } from 'vitest';
import {
  redis,
  nodeRedisClient,
  checkRedisHealth,
  getRedisUri,
  DEFAULT_REDIS_URI,
} from '../src/common/redis.js';

describe('Redis Connection Module', () => {
  it('falls back to a local address that carries no password', () => {
    expect(new URL(DEFAULT_REDIS_URI).hostname).toBe('localhost');
    expect(new URL(DEFAULT_REDIS_URI).password).toBe('');
  });

  it('uses REDIS_URL when it is set', () => {
    vi.stubEnv('REDIS_URL', 'rediss://default:x@redis.example:6380');
    expect(getRedisUri()).toBe('rediss://default:x@redis.example:6380');
    vi.unstubAllEnvs();
  });

  it('configures official node-redis client', () => {
    expect(nodeRedisClient).toBeDefined();
    expect(typeof nodeRedisClient.connect).toBe('function');
  });

  it('checks Redis health successfully', async () => {
    const pingSpy = vi.spyOn(redis, 'ping').mockResolvedValue('PONG');

    const healthy = await checkRedisHealth();
    expect(healthy).toBe(true);
    expect(pingSpy).toHaveBeenCalled();

    pingSpy.mockRestore();
  });
});
