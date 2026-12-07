import { sql } from "drizzle-orm";
import { db, pool } from "./client";
await db.execute(
  sql`INSERT INTO seats (number) SELECT generate_series(1, 100) ON CONFLICT (number) DO NOTHING;`,
);
await pool.end();
