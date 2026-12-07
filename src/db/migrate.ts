import { sql } from "drizzle-orm";
import { db, pool } from "./client";
await db.execute(
  sql`CREATE TABLE IF NOT EXISTS seats (id SERIAL PRIMARY KEY, number INTEGER NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'free', hold_id TEXT UNIQUE, holder_name TEXT, held_until TIMESTAMPTZ, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE TABLE IF NOT EXISTS payments (id SERIAL PRIMARY KEY, hold_id TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL, status TEXT NOT NULL, transaction_id TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());`,
);
await pool.end();
