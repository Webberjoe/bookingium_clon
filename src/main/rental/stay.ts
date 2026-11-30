// Branchenprofil (clone), rental edition: the stay of a booking. A booking is a deal memo (its
// date is the arrival, its venue the unit - a Ferienwohnung or a Zimmer); what a stay needs
// beyond that lives in the clone's own table rental_stay, one row per booking.
//
// The table is not a drizzle migration: the main app numbers its migrations, and a clone
// migration in between would clash on every sync with it. ensureRentalTables() creates it after
// the main app's migrations instead (db/migrate.ts), idempotently. Pure apart from that function.

import { z } from 'zod'
import type Database from 'better-sqlite3'

/** Where a booking came from; the channel's own booking number goes with it */
export const RentalChannel = z.enum([
  'direct',
  'website',
  'booking_com',
  'feratel',
  'airbnb',
  'other'
])
export type RentalChannel = z.infer<typeof RentalChannel>

const IsoDate = z.iso.date()

export const RentalStayInput = z.object({
  departure: IsoDate,
  adults: z.number().int().min(0).max(50),
  /** Age of each child on arrival; Kurbeitrag and prices often depend on it */
  childrenAges: z.array(z.number().int().min(0).max(17)).max(20),
  pets: z.number().int().min(0).max(20),
  channel: RentalChannel,
  /** The channel's booking number, '' for none (a phone booking) */
  channelRef: z.string().trim().max(100)
})
export type RentalStayInput = z.infer<typeof RentalStayInput>

export type RentalStayDto = RentalStayInput & { dealMemoId: number; nights: number }

/** A booking of the same unit whose stay overlaps */
export type RentalConflictDto = {
  dealMemoId: number
  name: string
  arrival: string
  departure: string
  status: string
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Nights between two ISO days; 0 or less when the departure is not after the arrival */
export function nightsBetween(arrival: string, departure: string): number {
  return Math.round((Date.parse(departure) - Date.parse(arrival)) / DAY_MS)
}

/** The day after an ISO day: the departure of a booking without a stay (one night) */
export function nextDay(day: string): string {
  return new Date(Date.parse(day) + DAY_MS).toISOString().slice(0, 10)
}

/**
 * Whether two stays share a night. Departure day and the next arrival may be the same day
 * (out by 10, in from 16), so touching stays do not overlap.
 */
export function staysOverlap(
  a: { arrival: string; departure: string },
  b: { arrival: string; departure: string }
): boolean {
  return a.arrival < b.departure && b.arrival < a.departure
}

/** Creates the clone's rental tables if they are missing; safe to run on every start */
export function ensureRentalTables(sqlite: Database.Database): void {
  sqlite.exec(`
CREATE TABLE IF NOT EXISTS rental_stay (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  deal_memo_id INTEGER NOT NULL REFERENCES deal_memo(id) ON DELETE CASCADE,
  departure TEXT NOT NULL,
  adults INTEGER NOT NULL DEFAULT 2 CHECK (adults >= 0),
  children_ages TEXT NOT NULL DEFAULT '[]',
  pets INTEGER NOT NULL DEFAULT 0 CHECK (pets >= 0),
  channel TEXT NOT NULL DEFAULT 'direct' CHECK (channel IN (${RentalChannel.options
    .map((option) => `'${option}'`)
    .join(', ')})),
  channel_ref TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS rental_stay_event_idx ON rental_stay (deal_memo_id);
CREATE INDEX IF NOT EXISTS rental_stay_channel_ref_idx ON rental_stay (channel, channel_ref);
`)
}
