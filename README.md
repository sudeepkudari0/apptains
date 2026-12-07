# Seat booking

A small reservation system built with React, Hono on Bun, PostgreSQL, and Drizzle ORM.

## Run locally

Requirements: Bun 1.1+ and Docker or Podman with Compose support.

```bash
cp .env.example .env
bun install
# Use either Docker or Podman:
podman compose up -d
bun run db:migrate
bun run db:seed
bun run dev
```

With Docker, replace `podman compose` with `docker compose`.

Open `http://localhost:5173`.

## Race test

With the API running and a fresh seat available:

```bash
bun run race-test
```

The script sends 50 concurrent hold requests for seat 1 and exits successfully only when exactly one returns `201`.

## Design notes

- A hold is won by one atomic conditional `UPDATE`. PostgreSQL row locking serializes concurrent requests on the same seat; only the first request can match `free` or an expired hold.
- Expired holds are treated as free in that same conditional update and are also cleared during inventory reads.
- `payments.hold_id` is unique. Payment creation and seat promotion happen in one transaction, so a retry finds and returns the original payment row.
- The payment endpoint simulates a successful provider call; the idempotency boundary is the part that would wrap a real payment provider in production.
