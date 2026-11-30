// Branchenprofil (clone), rental edition: reads and writes the stay of a booking (rental_stay)
// and finds the bookings of the same unit it overlaps. Raw SQL on the app's database, because
// the table is the clone's own and not part of the main app's drizzle schema.

import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import {
  nextDay,
  nightsBetween,
  RentalChannel,
  type RentalConflictDto,
  type RentalStayDto,
  type RentalStayInput
} from './stay'

type StayRow = {
  deal_memo_id: number
  departure: string
  adults: number
  children_ages: string
  pets: number
  channel: string
  channel_ref: string
  arrival: string
}

function parseAges(json: string): number[] {
  try {
    const ages: unknown = JSON.parse(json)
    return Array.isArray(ages) ? ages.filter((age): age is number => Number.isInteger(age)) : []
  } catch {
    return []
  }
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
    nights: nightsBetween(row.arrival, row.departure)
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
  if (updated.changes === 0) {
    sqlite
      .prepare(
        `INSERT INTO rental_stay (id, deal_memo_id, departure, adults, children_ages, pets,
         channel, channel_ref) VALUES (@id, @deal_memo_id, @departure, @adults,
         @children_ages, @pets, @channel, @channel_ref)`
      )
      .run({ ...values, id: nextRowId(), deal_memo_id: dealMemoId })
  }
  return getStay(dealMemoId)!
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
