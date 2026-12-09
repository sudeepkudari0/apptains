import { serve } from "@hono/node-server";
import { zValidator } from "@hono/zod-validator";
import { and, eq, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { db, pool } from "./db/client";
import { payments, seats } from "./db/schema";

const app = new Hono();
app.use("/api/*", cors());

const holdInput = z.object({
  seatNumber: z.number().int().min(1).max(100),
  name: z.string().trim().min(1).max(80),
});

const paymentInput = z.object({
  holdId: z.string().min(1),
  amount: z.number().int().positive(),
});

const releaseExpired = async () => {
  await db
    .update(seats)
    .set({
      status: "free",
      holdId: null,
      holderName: null,
      heldUntil: null,
      updatedAt: new Date(),
    })
    .where(and(eq(seats.status, "held"), sql`${seats.heldUntil} <= NOW()`));
};

app.get("/api/health", (c) => c.json({ ok: true }));

app.get("/api/seats", async (c) => {
  await releaseExpired();
  const rows = await db
    .select({
      number: seats.number,
      status: seats.status,
      holdId: seats.holdId,
      holderName: seats.holderName,
      heldUntil: seats.heldUntil,
    })
    .from(seats)
    .orderBy(seats.number);
  return c.json(rows);
});

app.post("/api/holds", zValidator("json", holdInput), async (c) => {
  const { seatNumber, name } = c.req.valid("json");
  const holdId = crypto.randomUUID();
  const heldUntil = new Date(Date.now() + 5 * 60 * 1000);
  const [seat] = await db
    .update(seats)
    .set({
      status: "held",
      holdId,
      holderName: name,
      heldUntil,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(seats.number, seatNumber),
        or(
          eq(seats.status, "free"),
          and(eq(seats.status, "held"), sql`${seats.heldUntil} <= NOW()`),
        ),
      ),
    )
    .returning({
      number: seats.number,
      holdId: seats.holdId,
      heldUntil: seats.heldUntil,
    });
  if (!seat) return c.json({ error: "Seat is no longer available" }, 409);
  return c.json(seat, 201);
});

app.post("/api/payments", zValidator("json", paymentInput), async (c) => {
  const { holdId, amount } = c.req.valid("json");
  const result = await db
    .transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(payments)
        .where(eq(payments.holdId, holdId));
      if (existing) return existing;
      const [hold] = await tx
        .select()
        .from(seats)
        .where(and(eq(seats.holdId, holdId), eq(seats.status, "held")));
      if (!hold || !hold.heldUntil || hold.heldUntil <= new Date())
        throw new Error("HOLD_EXPIRED");
      const transactionId = `txn_${crypto.randomUUID().replaceAll("-", "")}`;
      const [payment] = await tx
        .insert(payments)
        .values({ holdId, amount, status: "paid", transactionId })
        .onConflictDoNothing({ target: payments.holdId })
        .returning();
      if (payment) {
        await tx
          .update(seats)
          .set({ status: "booked", updatedAt: new Date() })
          .where(and(eq(seats.id, hold.id), eq(seats.status, "held")));
        return payment;
      }
      const [conflict] = await tx
        .select()
        .from(payments)
        .where(eq(payments.holdId, holdId));
      return conflict;
    })
    .catch((error: unknown) =>
      error instanceof Error && error.message === "HOLD_EXPIRED"
        ? null
        : Promise.reject(error),
    );
  if (!result) return c.json({ error: "Hold has expired" }, 409);
  return c.json(result);
});

app.onError((error, c) => {
  console.error(error);
  return c.json({ error: "Internal server error" }, 500);
});

const port = Number(process.env.PORT ?? 3000);

const server = serve({ fetch: app.fetch, port });

console.log(`API listening on http://localhost:${port}`);

process.on("SIGINT", async () => {
  server.close();
  await pool.end();
  process.exit(0);
});
