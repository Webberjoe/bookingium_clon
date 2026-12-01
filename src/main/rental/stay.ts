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
} & RentalStayDetails

/** What is asked or settled around a stay, apart from the booking itself */
export const RentalStayDetails = z.object({
  /** When the guests arrive, as agreed ("ca. 18 Uhr"); '' while not asked */
  arrivalTime: z.string().trim().max(100),
  /** The main guest's home address, for the Meldeschein */
  guestAddress: z.string().trim().max(500),
  /** One traveller per line: name, date of birth, nationality - for the Meldeschein */
  travellers: z.string().trim().max(4000),
  /** What the channel keeps (Booking.com, Airbnb), null when unknown or none */
  commissionCents: z.number().int().min(0).max(100_000_000).nullable(),
  /** Charged when the booking is cancelled, null for none */
  cancellationFeeCents: z.number().int().min(0).max(100_000_000).nullable()
})
export type RentalStayDetails = z.infer<typeof RentalStayDetails>

/** A different price per person and night for the nights from..to (both inclusive) */
export const RentalSeason = z
  .object({
    from: IsoDate,
    to: IsoDate,
    pricePersonNightCents: z.number().int().min(0).max(100_000_000)
  })
  .refine((season) => season.from <= season.to, 'Eine Saison endet nach ihrem Beginn.')
export type RentalSeason = z.infer<typeof RentalSeason>

const Cents = z.number().int().min(0).max(100_000_000).nullable()

/** What a unit (Ferienwohnung, Zimmer) costs and where it is offered */
export const RentalUnitInput = z.object({
  /** Price per person and night; null = no price list, the booking's price is entered by hand */
  pricePersonNightCents: Cents,
  /** Periods with their own price per person and night, ahead of the one above */
  seasons: z.array(RentalSeason).max(100),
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
  paymentDaysBefore: z.number().int().min(0).max(365),
  /** What Booking.com and Airbnb keep of the price, in percent; null for unknown */
  commissionPercent: z.number().min(0).max(50).nullable()
})
export type RentalUnitInput = z.infer<typeof RentalUnitInput>

export const DEFAULT_RENTAL_UNIT: RentalUnitInput = {
  pricePersonNightCents: null,
  seasons: [],
  petsAllowed: true,
  petFeeCents: null,
  taxAdultNightCents: null,
  taxChildNightCents: null,
  taxChildFromAge: 6,
  channels: [],
  paymentDaysBefore: 7,
  commissionPercent: null
}

/** Channels that collect the price themselves and keep a commission */
export const COMMISSION_CHANNELS: readonly RentalChannel[] = ['booking_com', 'airbnb']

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

/** The price per person of one night: its season's, else the unit's; null without either */
export function nightPrice(unit: RentalUnitInput, night: string): number | null {
  const season = unit.seasons.find((item) => item.from <= night && night <= item.to)
  return season ? season.pricePersonNightCents : unit.pricePersonNightCents
}

export function quoteStay(
  stay: Pick<RentalStayInput, 'adults' | 'childrenAges' | 'pets'>,
  arrival: string,
  nights: number,
  unit: RentalUnitInput
): RentalQuote {
  const persons = stay.adults + stay.childrenAges.length
  let lodgingCents: number | null = 0
  for (let night = 0; night < nights && lodgingCents !== null; night++) {
    const price = nightPrice(unit, addDaysIso(arrival, night))
    lodgingCents = price === null ? null : lodgingCents + persons * price
  }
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
  payment_days_before INTEGER NOT NULL DEFAULT 7,
  seasons TEXT NOT NULL DEFAULT '[]',
  commission_percent REAL
);
CREATE UNIQUE INDEX IF NOT EXISTS rental_unit_venue_idx ON rental_unit (venue_id);
`)
  // Columns added after the tables first shipped (rental_stay in 1.13.0, rental_unit in 2026.11.0)
  addMissingColumns(sqlite, 'rental_stay', {
    registered_at: 'TEXT',
    blocked_at: 'TEXT',
    arrival_time: "TEXT NOT NULL DEFAULT ''",
    guest_address: "TEXT NOT NULL DEFAULT ''",
    travellers: "TEXT NOT NULL DEFAULT ''",
    commission_cents: 'INTEGER',
    cancellation_fee_cents: 'INTEGER'
  })
  addMissingColumns(sqlite, 'rental_unit', {
    pets_allowed: 'INTEGER NOT NULL DEFAULT 1',
    seasons: "TEXT NOT NULL DEFAULT '[]'",
    commission_percent: 'REAL'
  })
}

function addMissingColumns(
  sqlite: Database.Database,
  table: string,
  columns: Record<string, string>
): void {
  const present = new Set(
    (sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(
      (column) => column.name
    )
  )
  for (const [column, definition] of Object.entries(columns)) {
    if (!present.has(column)) sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}
