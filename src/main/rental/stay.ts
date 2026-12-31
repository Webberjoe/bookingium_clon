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
  /** What the guest pays, to the cent; null while the booking has no price */
  grossCents: number | null
  /** The part of the price charged for pets; null while not entered */
  petFeeCents: number | null
  /** Kurbeitrag entered or read from a confirmation; null: by the unit's rates */
  taxCents: number | null
  /** Nights still blocked in other channels although the booking moved away or was cancelled */
  releases: RentalRelease[]
} & RentalStayDetails

/** Nights to free again in the other channels */
export type RentalRelease = { unit: string; from: string; to: string }

/** A changed stay whose price list price is another one: the host decides, nothing changes alone */
export type RentalPriceQuestion = {
  oldCents: number
  newCents: number
  /** The payment is already ticked as received */
  paid: boolean
}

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
  commissionPercent: z.number().min(0).max(50).nullable(),
  /** person: the night's price per person; unit: per night for the whole unit */
  priceMode: z.enum(['person', 'unit']),
  /** Friday and Saturday nights cost this much more, in percent; 0 for none */
  weekendSurchargePercent: z.number().min(0).max(200),
  /** Endreinigung, once per stay; null for none */
  cleaningFeeCents: Cents,
  /** Shortest stay in nights; a shorter booking gets a warning */
  minNights: z.number().int().min(1).max(365),
  /** A Verwaltung does the guest registration (Meldeschein): no open point for it here */
  registrationByManager: z.boolean()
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
  commissionPercent: null,
  priceMode: 'person',
  weekendSurchargePercent: 0,
  cleaningFeeCents: null,
  minNights: 1,
  registrationByManager: false
}

/** What a unit offers, beyond the price: size, rooms, who fits, equipment, times */
export const RentalAmenity = z.enum([
  'wifi',
  'parking',
  'kitchen',
  'dishwasher',
  'washing_machine',
  'balcony',
  'terrace',
  'garden',
  'tv',
  'sauna',
  'elevator',
  'barrier_free',
  'baby_cot',
  'non_smoking',
  'ev_charging'
])
export type RentalAmenity = z.infer<typeof RentalAmenity>

const Count = z.number().int().min(0).max(100).nullable()

export const RentalUnitDetails = z.object({
  /** Living space in m² */
  sizeSqm: z.number().min(0).max(10_000).nullable(),
  /** The venue's capacity: guests in all */
  maxGuests: z.number().int().min(1).max(100).nullable(),
  maxAdults: Count,
  maxChildren: Count,
  rooms: Count,
  bedrooms: Count,
  beds: Count,
  bathrooms: Count,
  /** "Erdgeschoss", "1. OG" */
  floor: z.string().trim().max(100),
  amenities: z.array(RentalAmenity).max(RentalAmenity.options.length),
  /** "ab 16 Uhr" */
  checkInFrom: z.string().trim().max(50),
  checkOutUntil: z.string().trim().max(50),
  description: z.string().trim().max(4000),
  /** Sent to the guest before arrival: how to get there, keys, WLAN, house rules */
  arrivalInfo: z.string().trim().max(4000).default(''),
  /** The unit's colour (#RRGGBB) in the plan and lists; null: one from its id */
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
})
export type RentalUnitDetails = z.infer<typeof RentalUnitDetails>

/** A unit as the rental edition edits it: name, kind, description, where it is */
export const RentalUnitEdit = z.object({
  name: z.string().trim().min(1, 'Bitte einen Namen eintragen.').max(200),
  /** venue: Ferienwohnung, festival: Zimmer */
  kind: z.enum(['venue', 'festival']),
  details: RentalUnitDetails,
  street: z.string().trim().max(200),
  zipCode: z.string().trim().max(20),
  city: z.string().trim().max(100)
})
export type RentalUnitEdit = z.infer<typeof RentalUnitEdit>

export const EMPTY_UNIT_DETAILS: RentalUnitDetails = {
  sizeSqm: null,
  maxGuests: null,
  maxAdults: null,
  maxChildren: null,
  rooms: null,
  bedrooms: null,
  beds: null,
  bathrooms: null,
  floor: '',
  amenities: [],
  checkInFrom: '',
  checkOutUntil: '',
  description: '',
  arrivalInfo: '',
  color: null
}

/** Channels that collect the price themselves and keep a commission */
export const COMMISSION_CHANNELS: readonly RentalChannel[] = ['booking_com', 'airbnb']

/** What a booking is checked against: who fits, whether pets may come, the shortest stay */
export type RentalUnitLimits = {
  maxGuests: number | null
  maxAdults: number | null
  maxChildren: number | null
  petsAllowed: boolean
  minNights: number
}

/** Channels with a calendar of their own, where a booking from elsewhere must be blocked */
export const BLOCKABLE_CHANNELS: readonly RentalChannel[] = [
  'website',
  'booking_com',
  'feratel',
  'airbnb'
]

/** The unit's channels a booking must be blocked in: those with a calendar, but its own */
export function channelsToBlock(
  unitChannels: readonly RentalChannel[] | readonly unknown[],
  own: string
): RentalChannel[] {
  return BLOCKABLE_CHANNELS.filter((channel) => channel !== own && unitChannels.includes(channel))
}

/**
 * What the guest transfers to the house: everything, or - where the portal collects the stay
 * itself - only the Kurbeitrag and the pets' surcharge.
 */
export function transferCents(
  channel: RentalChannel,
  amounts: { grossCents: number | null; petFeeCents: number | null; taxCents: number | null }
): number {
  const tax = amounts.taxCents ?? 0
  return COMMISSION_CHANNELS.includes(channel)
    ? tax + (amounts.petFeeCents ?? 0)
    : tax + (amounts.grossCents ?? 0)
}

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
  /** Endreinigung, part of the total; 0 for none */
  cleaningCents: number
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
  const factor = unit.priceMode === 'unit' ? 1 : persons
  let lodgingCents: number | null = 0
  for (let night = 0; night < nights && lodgingCents !== null; night++) {
    const day = addDaysIso(arrival, night)
    const price = nightPrice(unit, day)
    // Friday and Saturday nights: the weekend surcharge
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
    const surcharge = weekday === 5 || weekday === 6 ? unit.weekendSurchargePercent : 0
    lodgingCents =
      price === null ? null : lodgingCents + Math.round(factor * price * (1 + surcharge / 100))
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
  const cleaningCents = nights > 0 ? (unit.cleaningFeeCents ?? 0) : 0
  return {
    nights,
    persons,
    lodgingCents,
    petsCents,
    totalCents:
      lodgingCents === null || petsCents === null ? null : lodgingCents + petsCents + cleaningCents,
    taxCents,
    cleaningCents
  }
}

/** An ISO day moved by whole days */
export function addDaysIso(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10)
}

/**
 * A guest as the rental edition shows one: a name with an address, phone and e-mail. Stored as a
 * band (the booking's band) with a company of its own that holds the contact data, so invoices
 * to the guest find the address where invoices to a band look for it.
 */
export const RentalGuestInput = z.object({
  name: z.string().trim().min(1, 'Bitte den Namen des Gastes eintragen.').max(200),
  /** Street and house number in one line */
  street: z.string().trim().max(200),
  zipCode: z.string().trim().max(20),
  city: z.string().trim().max(100),
  country: z.string().trim().max(100),
  email: z.string().trim().email('Ungültige E-Mail-Adresse').or(z.literal('')),
  phone: z.string().trim().max(50),
  // For the Meldeschein, kept with the guest so a returning guest is not asked again
  birthDate: IsoDate.or(z.literal('')),
  nationality: z.string().trim().max(100),
  /** Reisedokument number; Austria wants it for foreign guests */
  idDocument: z.string().trim().max(100),
  /** Who usually travels along, one per line: name, date of birth, nationality, document */
  companions: z.string().trim().max(4000)
})
export type RentalGuestInput = z.infer<typeof RentalGuestInput>

export const EMPTY_GUEST: RentalGuestInput = {
  name: '',
  street: '',
  zipCode: '',
  city: '',
  country: '',
  email: '',
  phone: '',
  birthDate: '',
  nationality: '',
  idDocument: '',
  companions: ''
}

export type RentalGuestDto = RentalGuestInput & { id: number; notes: string }

/** One guest in the guest list */
export type RentalGuestRow = {
  id: number
  name: string
  city: string
  email: string
  phone: string
  bookings: number
  /** The latest arrival up to today of a booking that is not cancelled, null for none */
  lastArrival: string | null
  /** The next arrival after today, null for none */
  nextArrival: string | null
}

/** The guest's address in one line, for the Meldeschein */
export function guestAddressLine(
  guest: Pick<RentalGuestInput, 'street' | 'zipCode' | 'city' | 'country'>
): string {
  return [guest.street, `${guest.zipCode} ${guest.city}`.trim(), guest.country]
    .filter(Boolean)
    .join(', ')
}

/** Parts of what a guest pays, apart from the price; left out: unchanged */
export const RentalPriceParts = z.object({
  /** The part of the price charged for pets */
  petFeeCents: Cents.optional(),
  /** Kurbeitrag; null: by the unit's rates */
  taxCents: Cents.optional()
})
export type RentalPriceParts = z.infer<typeof RentalPriceParts>

/** What a booking is made of in the rental edition: unit, stay, guest, price */
export const RentalBookingInput = z.object({
  venueId: z.number().int().positive(),
  arrival: IsoDate,
  stay: RentalStayInput,
  guestId: z.number().int().positive(),
  /** pending: only asked for or reserved; confirmed: booked */
  status: z.enum(['pending', 'confirmed']),
  /** What the guest pays (gross), in cents; null = from the unit's price list */
  priceCents: z.number().int().min(0).max(100_000_000).nullable(),
  notes: z.string().trim().max(4000),
  parts: RentalPriceParts.optional()
})
export type RentalBookingInput = z.infer<typeof RentalBookingInput>

/**
 * The travellers of a new stay from the guest: the guest's own line, then the companions. Empty
 * columns at the end are left out ("Anna Muster, 03.07.1985").
 */
export function guestTravellers(
  guest: Pick<RentalGuestInput, 'name' | 'birthDate' | 'nationality' | 'idDocument' | 'companions'>
): string {
  const birth = guest.birthDate ? guest.birthDate.split('-').reverse().join('.') : ''
  const own = [guest.name, birth, guest.nationality, guest.idDocument]
  while (own.length > 1 && !own[own.length - 1]) own.pop()
  return [own.join(', '), guest.companions].filter(Boolean).join('\n')
}

/** The name a booking gets: guest and unit ("Familie Muster · Rotspitze") */
export function bookingName(guest: string, unit: string): string {
  return `${guest} · ${unit}`
}

/** The first steps of a new rental computer: own data, units, channels */
export const RentalSetupInput = z.object({
  /** The host as invoices name them; null keeps the stored default company */
  host: RentalGuestInput.nullable(),
  units: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        kind: z.enum(['venue', 'festival']),
        maxGuests: z.number().int().min(1).max(100).nullable(),
        pricePersonNightCents: z.number().int().min(0).max(100_000_000).nullable()
      })
    )
    .max(50),
  channels: z.array(RentalChannel).max(RentalChannel.options.length),
  commissionPercent: z.number().min(0).max(50).nullable()
})
export type RentalSetupInput = z.infer<typeof RentalSetupInput>

/** What is set up already: drives the first-steps card and the setup assistant */
export type RentalSetupState = {
  units: number
  unitsWithPrice: number
  hasHost: boolean
  bookings: number
}

/** One booking in the occupancy plan */
export type OccupancyStay = {
  dealMemoId: number
  name: string
  guestName: string | null
  venueId: number
  arrival: string
  departure: string
  status: string
  /** Adults and children; null for a booking without a stay */
  persons: number | null
  channel: string | null
}

/** A booking of the same unit whose stay overlaps */
export type RentalConflictDto = {
  /** null for a blocked period, or one a portal reports as taken */
  dealMemoId: number | null
  /** The blocked period's reason; '' for a portal's */
  name: string
  arrival: string
  departure: string
  status: string
  /** The portal that reports it, null for what is stored here */
  portal: RentalChannel | null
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

/** The net price of a gross one at a VAT rate, in cents */
export function netOf(grossCents: number, rate: number): number {
  return Math.round((grossCents * 100) / (100 + rate))
}

/**
 * What an invoice over a gross price comes to: it adds the VAT to the net price in whole cents, so
 * some gross prices cannot be met (999.00 at 7 % becomes 998.99).
 */
export function invoicedGross(grossCents: number, rate: number): number {
  return Math.round((netOf(grossCents, rate) * (100 + rate)) / 100)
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
CREATE TABLE IF NOT EXISTS rental_guest (
  id INTEGER PRIMARY KEY NOT NULL,
  band_id INTEGER NOT NULL REFERENCES band(id) ON DELETE CASCADE,
  birth_date TEXT NOT NULL DEFAULT '',
  nationality TEXT NOT NULL DEFAULT '',
  id_document TEXT NOT NULL DEFAULT '',
  companions TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS rental_block (
  id INTEGER PRIMARY KEY NOT NULL,
  venue_id INTEGER NOT NULL REFERENCES venue(id) ON DELETE CASCADE,
  from_day TEXT NOT NULL,
  until_day TEXT NOT NULL CHECK (until_day > from_day),
  reason TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS rental_block_venue_idx ON rental_block (venue_id, from_day);
CREATE TABLE IF NOT EXISTS rental_cost (
  id INTEGER PRIMARY KEY NOT NULL,
  year INTEGER NOT NULL,
  label TEXT NOT NULL COLLATE NOCASE,
  basis TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS rental_cost_label_idx ON rental_cost (year, label);
CREATE TABLE IF NOT EXISTS rental_feed (
  id INTEGER PRIMARY KEY NOT NULL,
  venue_id INTEGER NOT NULL REFERENCES venue(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  url TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rental_job (
  id INTEGER PRIMARY KEY NOT NULL,
  deal_memo_id INTEGER NOT NULL REFERENCES deal_memo(id) ON DELETE CASCADE,
  end_date TEXT,
  start_time TEXT NOT NULL DEFAULT '',
  end_time TEXT NOT NULL DEFAULT '',
  lines TEXT NOT NULL DEFAULT '[]'
);
CREATE UNIQUE INDEX IF NOT EXISTS rental_job_event_idx ON rental_job (deal_memo_id);
CREATE UNIQUE INDEX IF NOT EXISTS rental_feed_channel_idx ON rental_feed (venue_id, channel);
CREATE TABLE IF NOT EXISTS rental_feed_cache (
  feed_id INTEGER PRIMARY KEY NOT NULL REFERENCES rental_feed(id) ON DELETE CASCADE,
  ics TEXT NOT NULL DEFAULT '',
  fetched_at TEXT,
  attempted_at TEXT,
  error TEXT NOT NULL DEFAULT ''
);
`)
  addGuestId(sqlite)
  sqlite.exec('CREATE UNIQUE INDEX IF NOT EXISTS rental_guest_band_idx ON rental_guest (band_id)')
  // Columns added after the tables first shipped (rental_stay in 1.13.0, rental_unit in 2026.11.0)
  addMissingColumns(sqlite, 'rental_stay', {
    registered_at: 'TEXT',
    blocked_at: 'TEXT',
    arrival_time: "TEXT NOT NULL DEFAULT ''",
    guest_address: "TEXT NOT NULL DEFAULT ''",
    travellers: "TEXT NOT NULL DEFAULT ''",
    commission_cents: 'INTEGER',
    cancellation_fee_cents: 'INTEGER',
    // 2026.12.10: the price as typed (the net price alone loses a cent now and then), and the
    // nights to free again in the other channels (JSON, RentalRelease[])
    price_gross_cents: 'INTEGER',
    releases: "TEXT NOT NULL DEFAULT '[]'",
    // the departure the unit was cleaned after; another departure is to be cleaned again
    cleaned_for: 'TEXT',
    // 2026.12.11: the pets' part of the price, and a Kurbeitrag other than by the unit's rates
    pet_fee_cents: 'INTEGER',
    tax_cents: 'INTEGER'
  })
  // Bookings of the portal its calendar had, and those that went missing from it (JSON, keys)
  addMissingColumns(sqlite, 'rental_feed_cache', {
    seen: "TEXT NOT NULL DEFAULT '[]'",
    gone: "TEXT NOT NULL DEFAULT '[]'"
  })
  addMissingColumns(sqlite, 'rental_unit', {
    pets_allowed: 'INTEGER NOT NULL DEFAULT 1',
    seasons: "TEXT NOT NULL DEFAULT '[]'",
    commission_percent: 'REAL',
    // 2026.12.2: price model and the unit's description
    price_mode: "TEXT NOT NULL DEFAULT 'person'",
    weekend_surcharge_percent: 'REAL NOT NULL DEFAULT 0',
    cleaning_fee_cents: 'INTEGER',
    min_nights: 'INTEGER NOT NULL DEFAULT 1',
    // 2026.12.8: a Verwaltung does the Meldeschein
    registration_by_manager: 'INTEGER NOT NULL DEFAULT 0',
    size_sqm: 'REAL',
    max_adults: 'INTEGER',
    max_children: 'INTEGER',
    rooms: 'INTEGER',
    bedrooms: 'INTEGER',
    beds: 'INTEGER',
    bathrooms: 'INTEGER',
    floor: "TEXT NOT NULL DEFAULT ''",
    amenities: "TEXT NOT NULL DEFAULT '[]'",
    check_in_from: "TEXT NOT NULL DEFAULT ''",
    check_out_until: "TEXT NOT NULL DEFAULT ''",
    description: "TEXT NOT NULL DEFAULT ''",
    // 2026.12.4: a colour the host picks
    color: 'TEXT',
    // 2026.12.9: Anreiseinfos sent to the guest
    arrival_info: "TEXT NOT NULL DEFAULT ''"
  })
}

/**
 * Up to 2026.12.9 rental_guest had no id, so the sync left it out. A row's id is its band's: band
 * ids are unique across synced computers, so two computers never give two guests the same one.
 */
function addGuestId(sqlite: Database.Database): void {
  const columns = sqlite.prepare('PRAGMA table_info(rental_guest)').all() as Array<{ name: string }>
  if (columns.some((column) => column.name === 'id')) return
  sqlite.transaction(() => {
    sqlite.exec(`
ALTER TABLE rental_guest RENAME TO rental_guest_old;
CREATE TABLE rental_guest (
  id INTEGER PRIMARY KEY NOT NULL,
  band_id INTEGER NOT NULL REFERENCES band(id) ON DELETE CASCADE,
  birth_date TEXT NOT NULL DEFAULT '',
  nationality TEXT NOT NULL DEFAULT '',
  id_document TEXT NOT NULL DEFAULT '',
  companions TEXT NOT NULL DEFAULT ''
);
INSERT INTO rental_guest (id, band_id, birth_date, nationality, id_document, companions)
  SELECT band_id, band_id, birth_date, nationality, id_document, companions FROM rental_guest_old;
DROP TABLE rental_guest_old;`)
  })()
}

export function addMissingColumns(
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
