// Branchenprofil (clone), rental edition: the stay of a booking. A booking is a deal memo (its
// date is the arrival, its venue the unit - a Ferienwohnung or a Zimmer); what a stay needs
// beyond that lives in the clone's own table rental_stay, one row per booking.
//
// The table is not a drizzle migration: the main app numbers its migrations, and a clone
// migration in between would clash on every sync with it. ensureRentalTables() creates it after
// the main app's migrations instead (db/migrate.ts), idempotently. Pure apart from that function.

import { z } from 'zod'
import type Database from 'better-sqlite3'

const DAY_MS = 24 * 60 * 60 * 1000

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

export type RentalStayDto = RentalStayInput & {
  dealMemoId: number
  nights: number
  /** Meldeschein filled in (YYYY-MM-DD), null while open */
  registeredAt: string | null
  /** Blocked in the unit's other channels (YYYY-MM-DD), null while open */
  blockedAt: string | null
}

const Cents = z.number().int().min(0).max(100_000_000).nullable()

/** What a unit (Ferienwohnung, Zimmer) costs and where it is offered */
export const RentalUnitInput = z.object({
  /** Price per person and night; null = no price list, the booking's price is entered by hand */
  pricePersonNightCents: Cents,
  /** Pets allowed at all; a booking with pets in a unit without gets a warning */
  petsAllowed: z.boolean(),
  /** Per pet and stay */
  petFeeCents: Cents,
  /** Kurbeitrag per adult and night */
  taxAdultNightCents: Cents,
  /** Kurbeitrag per child and night, for children from taxChildFromAge; younger ones pay none */
  taxChildNightCents: Cents,
  taxChildFromAge: z.number().int().min(0).max(17),
  /** Channels the unit is sold on; a booking from one must be blocked in the others */
  channels: z.array(RentalChannel).max(RentalChannel.options.length),
  /** Own channels (direct, website, feratel): payment due this many days before arrival */
  paymentDaysBefore: z.number().int().min(0).max(365)
})
export type RentalUnitInput = z.infer<typeof RentalUnitInput>

export const DEFAULT_RENTAL_UNIT: RentalUnitInput = {
  pricePersonNightCents: null,
  petsAllowed: true,
  petFeeCents: null,
  taxAdultNightCents: null,
  taxChildNightCents: null,
  taxChildFromAge: 6,
  channels: [],
  paymentDaysBefore: 7
}

/** What the stay form checks a booking against: the unit's size and whether pets may come */
export type RentalUnitLimits = { maxGuests: number | null; petsAllowed: boolean }

/** Channels where the guest pays the house, not the channel: they get a payment due date */
export const SELF_PAID_CHANNELS: readonly RentalChannel[] = ['direct', 'website', 'feratel']

/** The price of a stay from the unit's price list, in cents; null without a price list */
export type RentalQuote = {
  nights: number
  persons: number
  lodgingCents: number | null
  petsCents: number | null
  totalCents: number | null
  /** Kurbeitrag, collected for the municipality and not part of the price; null without rates */
  taxCents: number | null
}

export function quoteStay(
  stay: Pick<RentalStayInput, 'adults' | 'childrenAges' | 'pets'>,
  nights: number,
  unit: RentalUnitInput
): RentalQuote {
  const persons = stay.adults + stay.childrenAges.length
  const lodgingCents =
    unit.pricePersonNightCents === null ? null : nights * persons * unit.pricePersonNightCents
  const petsCents =
    stay.pets === 0 ? 0 : unit.petFeeCents === null ? null : stay.pets * unit.petFeeCents
  const payingChildren = stay.childrenAges.filter((age) => age >= unit.taxChildFromAge).length
  // shortcut: one child rate from one age on; municipalities with more age bands need a table
  const taxCents =
    unit.taxAdultNightCents === null
      ? null
      : nights *
        (stay.adults * unit.taxAdultNightCents + payingChildren * (unit.taxChildNightCents ?? 0))
  return {
    nights,
    persons,
    lodgingCents,
    petsCents,
    totalCents: lodgingCents === null || petsCents === null ? null : lodgingCents + petsCents,
    taxCents
  }
}

/** An ISO day moved by whole days */
export function addDaysIso(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10)
}

/** A booking of the same unit whose stay overlaps */
export type RentalConflictDto = {
  dealMemoId: number
  name: string
  arrival: string
  departure: string
  status: string
}

/** Nights between two ISO days; 0 or less when the departure is not after the arrival */
export function nightsBetween(arrival: string, departure: string): number {
  return Math.round((Date.parse(departure) - Date.parse(arrival)) / DAY_MS)
}

/** The day after an ISO day: the departure of a booking without a stay (one night) */
export function nextDay(day: string): string {
  return addDaysIso(day, 1)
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
CREATE TABLE IF NOT EXISTS rental_unit (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  venue_id INTEGER NOT NULL REFERENCES venue(id) ON DELETE CASCADE,
  price_person_night_cents INTEGER CHECK (price_person_night_cents >= 0),
  pets_allowed INTEGER NOT NULL DEFAULT 1,
  pet_fee_cents INTEGER CHECK (pet_fee_cents >= 0),
  tax_adult_night_cents INTEGER CHECK (tax_adult_night_cents >= 0),
  tax_child_night_cents INTEGER CHECK (tax_child_night_cents >= 0),
  tax_child_from_age INTEGER NOT NULL DEFAULT 6,
  channels TEXT NOT NULL DEFAULT '[]',
  payment_days_before INTEGER NOT NULL DEFAULT 7
);
CREATE UNIQUE INDEX IF NOT EXISTS rental_unit_venue_idx ON rental_unit (venue_id);
`)
  // Columns added after the table first shipped (clone 1.13.0)
  const columns = new Set(
    (sqlite.prepare('PRAGMA table_info(rental_stay)').all() as Array<{ name: string }>).map(
      (column) => column.name
    )
  )
  for (const column of ['registered_at', 'blocked_at']) {
    if (!columns.has(column)) sqlite.exec(`ALTER TABLE rental_stay ADD COLUMN ${column} TEXT`)
  }
}
