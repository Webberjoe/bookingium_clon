// Branchenprofil (clone), rental edition: reads and writes the stay of a booking (rental_stay)
// and finds the bookings of the same unit it overlaps. Raw SQL on the app's database, because
// the table is the clone's own and not part of the main app's drizzle schema.

import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import {
  addDaysIso,
  DEFAULT_RENTAL_UNIT,
  nextDay,
  nightsBetween,
  quoteStay,
  RentalChannel,
  SELF_PAID_CHANNELS,
  type RentalConflictDto,
  type RentalQuote,
  type RentalUnitLimits,
  type RentalStayDto,
  type RentalStayInput,
  type RentalUnitInput
} from './stay'

type StayRow = {
  deal_memo_id: number
  departure: string
  adults: number
  children_ages: string
  pets: number
  channel: string
  channel_ref: string
  registered_at: string | null
  blocked_at: string | null
  arrival: string
}

function parseJsonArray(json: string): unknown[] {
  try {
    const value: unknown = JSON.parse(json)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function parseAges(json: string): number[] {
  return parseJsonArray(json).filter((age): age is number => Number.isInteger(age))
}

function toDto(row: StayRow): RentalStayDto {
  const channel = RentalChannel.safeParse(row.channel)
  return {
    dealMemoId: row.deal_memo_id,
    departure: row.departure,
    adults: row.adults,
    childrenAges: parseAges(row.children_ages),
    pets: row.pets,
    channel: channel.success ? channel.data : 'other',
    channelRef: row.channel_ref,
    nights: nightsBetween(row.arrival, row.departure),
    registeredAt: row.registered_at,
    blockedAt: row.blocked_at
  }
}

function arrivalOf(dealMemoId: number): string {
  const row = getSqlite().prepare('SELECT date FROM deal_memo WHERE id = ?').get(dealMemoId) as
    | { date: string }
    | undefined
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Buchung nicht gefunden' })
  return row.date
}

/** The stay of a booking, or null while none is stored (it then counts as one night) */
export function getStay(dealMemoId: number): RentalStayDto | null {
  const row = getSqlite()
    .prepare(
      `SELECT s.*, d.date AS arrival FROM rental_stay s
       JOIN deal_memo d ON d.id = s.deal_memo_id WHERE s.deal_memo_id = ?`
    )
    .get(dealMemoId) as StayRow | undefined
  return row ? toDto(row) : null
}

/** Stores the stay of a booking; the departure must come after the arrival */
export function saveStay(dealMemoId: number, input: RentalStayInput): RentalStayDto {
  const arrival = arrivalOf(dealMemoId)
  if (nightsBetween(arrival, input.departure) < 1) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Die Abreise muss nach der Anreise liegen.'
    })
  }
  const values = {
    departure: input.departure,
    adults: input.adults,
    children_ages: JSON.stringify(input.childrenAges),
    pets: input.pets,
    channel: input.channel,
    channel_ref: input.channelRef
  }
  const sqlite = getSqlite()
  const updated = sqlite
    .prepare(
      `UPDATE rental_stay SET departure = @departure, adults = @adults,
       children_ages = @children_ages, pets = @pets, channel = @channel,
       channel_ref = @channel_ref WHERE deal_memo_id = @deal_memo_id`
    )
    .run({ ...values, deal_memo_id: dealMemoId })
  sqlite.transaction(() => {
    if (updated.changes === 0) {
      sqlite
        .prepare(
          `INSERT INTO rental_stay (id, deal_memo_id, departure, adults, children_ages, pets,
           channel, channel_ref) VALUES (@id, @deal_memo_id, @departure, @adults,
           @children_ages, @pets, @channel, @channel_ref)`
        )
        .run({ ...values, id: nextRowId(), deal_memo_id: dealMemoId })
    }
    fillPriceAndPayment(dealMemoId, input)
  })()
  return getStay(dealMemoId)!
}

/**
 * What a stay sets on its booking, once: the price from the unit's price list while the booking
 * has none, and - for a channel where the guest pays the house - one prepayment of that price,
 * due the unit's payment days before arrival (an open point once due). Booking.com and Airbnb
 * collect themselves and get none. A price or prepayment already there is never changed.
 */
function fillPriceAndPayment(dealMemoId: number, stay: RentalStayInput): void {
  const sqlite = getSqlite()
  const memo = sqlite
    .prepare(
      'SELECT date, venue_id, guarantee_cents, guarantee_vat_rate FROM deal_memo WHERE id = ?'
    )
    .get(dealMemoId) as {
    date: string
    venue_id: number | null
    guarantee_cents: number | null
    guarantee_vat_rate: number | null
  }
  const unit = memo.venue_id === null ? DEFAULT_RENTAL_UNIT : getUnit(memo.venue_id)
  let price = memo.guarantee_cents
  if (price === null) {
    const gross = quoteStay(stay, nightsBetween(memo.date, stay.departure), unit).totalCents
    if (gross !== null) {
      // The price list holds what guests pay (gross); the booking keeps the net price like a
      // fee. Beherbergung is taxed at 7 % in Germany; a rate already set stays.
      const rate = memo.guarantee_vat_rate ?? 7
      price = Math.round((gross * 100) / (100 + rate))
      sqlite
        .prepare(
          `UPDATE deal_memo SET guarantee_cents = ?, guarantee_vat_rate = ?,
           updated_at = datetime('now') WHERE id = ?`
        )
        .run(price, rate, dealMemoId)
    }
  }
  if (price === null || price === 0 || !SELF_PAID_CHANNELS.includes(stay.channel)) return
  const hasDeposit = sqlite
    .prepare('SELECT 1 FROM deal_memo_deposit WHERE deal_memo_id = ?')
    .get(dealMemoId)
  if (hasDeposit) return
  sqlite
    .prepare(
      `INSERT INTO deal_memo_deposit (id, deal_memo_id, position, amount_cents, due_date)
       VALUES (?, ?, 1, ?, ?)`
    )
    .run(nextRowId(), dealMemoId, price, addDaysIso(memo.date, -unit.paymentDaysBefore))
}

/** Ticks (with the day) or clears the Meldeschein or the blocking in the other channels */
export function markStay(
  dealMemoId: number,
  what: 'registered' | 'blocked',
  day: string | null
): RentalStayDto {
  const column = what === 'registered' ? 'registered_at' : 'blocked_at'
  const changed = getSqlite()
    .prepare(`UPDATE rental_stay SET ${column} = ? WHERE deal_memo_id = ?`)
    .run(day, dealMemoId)
  if (changed.changes === 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Erst den Aufenthalt eintragen.' })
  }
  return getStay(dealMemoId)!
}

type UnitRow = {
  price_person_night_cents: number | null
  pets_allowed: number
  pet_fee_cents: number | null
  tax_adult_night_cents: number | null
  tax_child_night_cents: number | null
  tax_child_from_age: number
  channels: string
  payment_days_before: number
}

/** The price list of a unit, the defaults while none is stored */
export function getUnit(venueId: number): RentalUnitInput {
  const row = getSqlite().prepare('SELECT * FROM rental_unit WHERE venue_id = ?').get(venueId) as
    | UnitRow
    | undefined
  if (!row) return DEFAULT_RENTAL_UNIT
  return {
    pricePersonNightCents: row.price_person_night_cents,
    petsAllowed: row.pets_allowed !== 0,
    petFeeCents: row.pet_fee_cents,
    taxAdultNightCents: row.tax_adult_night_cents,
    taxChildNightCents: row.tax_child_night_cents,
    taxChildFromAge: row.tax_child_from_age,
    channels: parseJsonArray(row.channels).filter(
      (channel): channel is RentalChannel => RentalChannel.safeParse(channel).success
    ),
    paymentDaysBefore: row.payment_days_before
  }
}

export function saveUnit(venueId: number, unit: RentalUnitInput): RentalUnitInput {
  const values = {
    venue_id: venueId,
    price_person_night_cents: unit.pricePersonNightCents,
    pets_allowed: unit.petsAllowed ? 1 : 0,
    pet_fee_cents: unit.petFeeCents,
    tax_adult_night_cents: unit.taxAdultNightCents,
    tax_child_night_cents: unit.taxChildNightCents,
    tax_child_from_age: unit.taxChildFromAge,
    channels: JSON.stringify(unit.channels),
    payment_days_before: unit.paymentDaysBefore
  }
  const sqlite = getSqlite()
  const updated = sqlite
    .prepare(
      `UPDATE rental_unit SET price_person_night_cents = @price_person_night_cents,
       pets_allowed = @pets_allowed, pet_fee_cents = @pet_fee_cents, tax_adult_night_cents = @tax_adult_night_cents,
       tax_child_night_cents = @tax_child_night_cents, tax_child_from_age = @tax_child_from_age,
       channels = @channels, payment_days_before = @payment_days_before
       WHERE venue_id = @venue_id`
    )
    .run(values)
  if (updated.changes === 0) {
    sqlite
      .prepare(
        `INSERT INTO rental_unit (id, venue_id, price_person_night_cents, pets_allowed,
         pet_fee_cents, tax_adult_night_cents, tax_child_night_cents, tax_child_from_age,
         channels, payment_days_before) VALUES (@id, @venue_id, @price_person_night_cents,
         @pets_allowed, @pet_fee_cents, @tax_adult_night_cents, @tax_child_night_cents,
         @tax_child_from_age, @channels, @payment_days_before)`
      )
      .run({ ...values, id: nextRowId() })
  }
  return getUnit(venueId)
}

/** The unit's size (the venue's capacity) and whether pets may come */
export function unitLimits(venueId: number): RentalUnitLimits {
  const venue = getSqlite().prepare('SELECT capacity FROM venue WHERE id = ?').get(venueId) as
    | { capacity: number | null }
    | undefined
  return { maxGuests: venue?.capacity ?? null, petsAllowed: getUnit(venueId).petsAllowed }
}

/** The price of a booking's stay by its unit's price list; null without a stay */
export function quoteOf(dealMemoId: number): RentalQuote | null {
  const stay = getStay(dealMemoId)
  if (!stay) return null
  const memo = getSqlite()
    .prepare('SELECT venue_id FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { venue_id: number | null } | undefined
  const unit = memo?.venue_id ? getUnit(memo.venue_id) : DEFAULT_RENTAL_UNIT
  return quoteStay(stay, stay.nights, unit)
}

/** Every stored departure by booking, for the calendar and the booking list */
export function listDepartures(): Array<{ dealMemoId: number; departure: string }> {
  const rows = getSqlite()
    .prepare('SELECT deal_memo_id, departure FROM rental_stay')
    .all() as Array<{
    deal_memo_id: number
    departure: string
  }>
  return rows.map((row) => ({ dealMemoId: row.deal_memo_id, departure: row.departure }))
}

export type RentalOpenItemRow = {
  kind: 'registration' | 'block'
  eventId: number
  eventName: string
  eventDate: string
  bandName: string | null
  date: string
}

/**
 * The rental edition's open points, for bookings with a stay that are not cancelled or archived:
 * - registration: the guest has arrived and the Meldeschein is not filled in
 * - block: the stay is still ahead and not blocked in the unit's other channels; only when the
 *   unit's price list names a channel other than the booking's own
 */
export function rentalOpenItems(today: string, eventId?: number): RentalOpenItemRow[] {
  const rows = getSqlite()
    .prepare(
      `SELECT d.id, d.name, d.date, b.name AS band_name, s.departure, s.channel,
         s.registered_at, s.blocked_at, u.channels
       FROM rental_stay s
       JOIN deal_memo d ON d.id = s.deal_memo_id
       LEFT JOIN band b ON b.id = d.band_id
       LEFT JOIN rental_unit u ON u.venue_id = d.venue_id
       WHERE d.status != 'cancelled' AND d.archived_at IS NULL
         AND (@eventId IS NULL OR d.id = @eventId)
         AND ((s.registered_at IS NULL AND d.date <= @today)
           OR (s.blocked_at IS NULL AND s.departure > @today))`
    )
    .all({ today, eventId: eventId ?? null }) as Array<{
    id: number
    name: string
    date: string
    band_name: string | null
    departure: string
    channel: string
    registered_at: string | null
    blocked_at: string | null
    channels: string | null
  }>
  const items: RentalOpenItemRow[] = []
  for (const row of rows) {
    const base = {
      eventId: row.id,
      eventName: row.name,
      eventDate: row.date,
      bandName: row.band_name
    }
    if (row.registered_at === null && row.date <= today) {
      items.push({ ...base, kind: 'registration', date: row.date })
    }
    const otherChannels = parseJsonArray(row.channels ?? '[]').filter(
      (channel) => channel !== row.channel
    )
    if (row.blocked_at === null && row.departure > today && otherChannels.length > 0) {
      // Due right away: until it is blocked, the other channels can sell the same nights
      items.push({ ...base, kind: 'block', date: row.date < today ? row.date : today })
    }
  }
  return items
}

/**
 * Bookings of a unit whose stay shares a night with arrival..departure: not cancelled, not
 * archived, not `excludeId` itself. A booking without a stored stay counts as one night.
 */
export function findConflicts(query: {
  venueId: number
  arrival: string
  departure: string
  excludeId?: number
}): RentalConflictDto[] {
  const departure =
    nightsBetween(query.arrival, query.departure) >= 1 ? query.departure : nextDay(query.arrival)
  const rows = getSqlite()
    .prepare(
      `SELECT d.id, d.name, d.date, d.status,
         COALESCE(s.departure, date(d.date, '+1 day')) AS departure
       FROM deal_memo d LEFT JOIN rental_stay s ON s.deal_memo_id = d.id
       WHERE d.venue_id = @venueId AND d.status != 'cancelled' AND d.archived_at IS NULL
         AND d.id != @excludeId AND d.date < @departure
         AND COALESCE(s.departure, date(d.date, '+1 day')) > @arrival
       ORDER BY d.date`
    )
    .all({
      venueId: query.venueId,
      arrival: query.arrival,
      departure,
      excludeId: query.excludeId ?? -1
    }) as Array<{ id: number; name: string; date: string; status: string; departure: string }>
  return rows.map((row) => ({
    dealMemoId: row.id,
    name: row.name,
    arrival: row.date,
    departure: row.departure,
    status: row.status
  }))
}

/** The conflicts of a stored booking with its own unit and dates */
export function conflictsOf(dealMemoId: number): RentalConflictDto[] {
  const row = getSqlite()
    .prepare(
      `SELECT d.venue_id, d.date, s.departure FROM deal_memo d
       LEFT JOIN rental_stay s ON s.deal_memo_id = d.id WHERE d.id = ?`
    )
    .get(dealMemoId) as
    | { venue_id: number | null; date: string; departure: string | null }
    | undefined
  if (!row || row.venue_id === null) return []
  return findConflicts({
    venueId: row.venue_id,
    arrival: row.date,
    departure: row.departure ?? nextDay(row.date),
    excludeId: dealMemoId
  })
}
