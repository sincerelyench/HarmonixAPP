import { existsSync } from "fs";
import path from "path";
import { config as loadDotenv } from "dotenv";
import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __ha2Pool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __ha2SchemaPromise: Promise<void> | undefined;
}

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

function normalizeDatabaseUrl(url: string): string {
  return url.replace(/^postgresql\+asyncpg:\/\//, "postgresql://");
}

export function getDbPool(): Pool {
  loadProjectEnv();
  if (!globalThis.__ha2Pool) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL 未配置");
    }
    globalThis.__ha2Pool = new Pool({
      connectionString: normalizeDatabaseUrl(databaseUrl),
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalThis.__ha2Pool;
}

export async function ensureHa2Schema(): Promise<void> {
  if (!globalThis.__ha2SchemaPromise) {
    globalThis.__ha2SchemaPromise = (async () => {
      const pool = getDbPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ha2_users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          nickname TEXT,
          age INTEGER,
          gender TEXT,
          profile JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ha2_onboarding_sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT REFERENCES ha2_users(id) ON DELETE SET NULL,
          nickname TEXT,
          age INTEGER,
          gender TEXT,
          status TEXT NOT NULL DEFAULT 'in_progress',
          messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          cognitive_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
          profile JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_onboarding_sessions_user_id_idx
          ON ha2_onboarding_sessions(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_crushes (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          candidate_id TEXT NOT NULL,
          candidate_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
          status TEXT NOT NULL DEFAULT 'mutual',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (user_id, candidate_id)
        );

        CREATE TABLE IF NOT EXISTS ha2_crush_conversations (
          id TEXT PRIMARY KEY,
          crush_id TEXT NOT NULL REFERENCES ha2_crushes(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          ai_tool TEXT,
          ai_message TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_crush_conversations_crush_id_idx
          ON ha2_crush_conversations(crush_id, created_at ASC);
      `);
    })();
  }

  await globalThis.__ha2SchemaPromise;
}
