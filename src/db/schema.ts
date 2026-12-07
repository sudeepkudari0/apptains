import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const seats = pgTable("seats", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  status: text("status").notNull().default("free"),
  holdId: text("hold_id").unique(),
  holderName: text("holder_name"),
  heldUntil: timestamp("held_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  holdId: text("hold_id").notNull().unique(),
  amount: integer("amount").notNull(),
  status: text("status").notNull(),
  transactionId: text("transaction_id").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
