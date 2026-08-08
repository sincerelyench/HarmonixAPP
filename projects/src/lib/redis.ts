import { existsSync } from "fs";
import path from "path";
import { config as loadDotenv } from "dotenv";
import { createClient } from "redis";

type Ha2RedisClient = ReturnType<typeof createClient>;

declare global {
  // eslint-disable-next-line no-var
  var __ha2Redis: Ha2RedisClient | undefined;
  // eslint-disable-next-line no-var
  var __ha2RedisConnectPromise: Promise<Ha2RedisClient | null> | undefined;
  // eslint-disable-next-line no-var
  var __ha2RedisUnavailableUntil: number | undefined;
}

const REDIS_UNAVAILABLE_BACKOFF_MS = 5 * 60 * 1000;

let envLoaded = false;

function loadProjectEnv() {
  if (envLoaded) return;
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../.env"),
  ];
  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      loadDotenv({ path: envPath, override: false });
    }
  }
  envLoaded = true;
}

export async function getRedisClient(): Promise<Ha2RedisClient | null> {
  loadProjectEnv();
  if (globalThis.__ha2Redis?.isOpen) {
    return globalThis.__ha2Redis;
  }
  if (globalThis.__ha2RedisUnavailableUntil && globalThis.__ha2RedisUnavailableUntil > Date.now()) {
    return null;
  }
  if (!globalThis.__ha2RedisConnectPromise) {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
      globalThis.__ha2RedisUnavailableUntil = Date.now() + REDIS_UNAVAILABLE_BACKOFF_MS;
      return null;
    }
    const client = createClient({
      url: redisUrl,
      socket: { connectTimeout: 1500, reconnectStrategy: false },
    });
    client.on("error", () => {
      // silence flood errors; caller will fallback to in-memory when client is not open
    });
    globalThis.__ha2RedisConnectPromise = client
      .connect()
      .then(() => {
        globalThis.__ha2Redis = client;
        globalThis.__ha2RedisUnavailableUntil = undefined;
        return client;
      })
      .catch(() => {
        globalThis.__ha2RedisConnectPromise = undefined;
        globalThis.__ha2RedisUnavailableUntil = Date.now() + REDIS_UNAVAILABLE_BACKOFF_MS;
        return null;
      });
  }
  return (await globalThis.__ha2RedisConnectPromise) ?? null;
}
