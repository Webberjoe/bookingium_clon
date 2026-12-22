// Branchenprofil (clone), rental edition: stores blocked periods, reads the portals' calendars of
// every unit and writes one calendar file per unit for them (rules in availability.ts). Reading
// and writing never change a booking.

import { existsSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { join } from 'path'
import { container } from 'tsyringe'
import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import { localIsoDate } from '../utils/localDate'
import { currentEdition } from '../edition/edition'
import { escapeText } from '../calendar/ics'
import { parseFeed, type ParsedFeed } from '../calendar/subscribed'
import { directDownloadUrl, inspectFeedFile, parseFeedAddress } from '../calendar/shareLink'
import { FeedFetcher } from '../services/FeedFetcher'
import { SettingsService } from '../services/SettingsService'
import {
  busyCalendar,
  isListed,
  unknownPeriods,
  type Period,
  type PortalLoss,
  type PortalPeriod,
  type RentalBlock,
  type RentalBlockInput,
  type RentalFeedDto,
  type RentalFeedInput,
  type TakenPeriod
} from './availability'

const TICK_MS = 60_000
const REFRESH_MS = 30 * TICK_MS

const badRequest = (message: string): TRPCError => new TRPCError({ code: 'BAD_REQUEST', message })

// --- Blocked periods ---

const BLOCK_COLUMNS = 'id, venue_id AS venueId, from_day AS "from", until_day AS until, reason'

/** The blocked periods with a night in from..to (inclusive), of one unit or all */
export function listBlocks(from: string, to: string, venueId?: number): RentalBlock[] {
  return getSqlite()
    .prepare(
      `SELECT ${BLOCK_COLUMNS} FROM rental_block
       WHERE from_day <= @to AND until_day > @from AND (@venueId IS NULL OR venue_id = @venueId)
       ORDER BY from_day`
    )
    .all({ from, to, venueId: venueId ?? null }) as RentalBlock[]
}

/** Stores a blocked period; one over a booking is refused, the booking has to go first */
export function saveBlock(input: RentalBlockInput): void {
  const booking = takenOf(input.venueId, false).find(
    (item) => item.from < input.until && item.until > input.from
  )
  if (booking) {
    throw badRequest(
      `In dieser Zeit gibt es schon eine Buchung: ${booking.name}. Bitte zuerst umbuchen oder stornieren.`
    )
  }
  getSqlite()
    .prepare(
      `INSERT INTO rental_block (id, venue_id, from_day, until_day, reason)
       VALUES (@id, @venueId, @from, @until, @reason)
       ON CONFLICT (id) DO UPDATE SET venue_id = excluded.venue_id, from_day = excluded.from_day,
         until_day = excluded.until_day, reason = excluded.reason`
    )
    .run({ ...input, id: input.id ?? nextRowId() })
}

export function deleteBlock(id: number): void {
  getSqlite().prepare('DELETE FROM rental_block WHERE id = ?').run(id)
}

/** A unit's bookings (fixed and requested) and, with `blocks`, its blocked periods */
function takenOf(venueId: number, blocks = true): Array<TakenPeriod & { name: string }> {
  return getSqlite()
    .prepare(
      `SELECT d.name, d.date AS "from", COALESCE(s.departure, date(d.date, '+1 day')) AS until,
         COALESCE(s.channel, 'direct') AS channel
       FROM deal_memo d LEFT JOIN rental_stay s ON s.deal_memo_id = d.id
       WHERE d.venue_id = @venueId AND d.status != 'cancelled' AND d.archived_at IS NULL
       ${
         blocks
           ? 'UNION ALL SELECT reason, from_day, until_day, NULL FROM rental_block WHERE venue_id = @venueId'
           : ''
       }`
    )
    .all({ venueId }) as Array<TakenPeriod & { name: string }>
}

// --- The portals' calendars, read ---

type FeedRow = RentalFeedDto & { ics: string; attemptedAt: string | null }

function feedRows(): FeedRow[] {
  return getSqlite()
    .prepare(
      `SELECT f.id, f.venue_id AS venueId, f.channel, f.url, COALESCE(c.ics, '') AS ics,
         c.fetched_at AS fetchedAt, c.attempted_at AS attemptedAt, COALESCE(c.error, '') AS error
       FROM rental_feed f LEFT JOIN rental_feed_cache c ON c.feed_id = f.id
       ORDER BY f.venue_id, f.channel`
    )
    .all() as FeedRow[]
}

export function listFeeds(): RentalFeedDto[] {
  return feedRows().map(({ id, venueId, channel, url, fetchedAt, error }) => ({
    id,
    venueId,
    channel,
    url,
    fetchedAt,
    error
  }))
}

function storeFetched(feedId: number, ics: string | null, error: string): void {
  getSqlite()
    .prepare(
      `INSERT INTO rental_feed_cache (feed_id, ics, fetched_at, attempted_at, error)
       VALUES (@feedId, COALESCE(@ics, ''), CASE WHEN @ics IS NULL THEN NULL ELSE @now END, @now, @error)
       ON CONFLICT (feed_id) DO UPDATE SET ics = COALESCE(@ics, ics),
         fetched_at = CASE WHEN @ics IS NULL THEN fetched_at ELSE @now END,
         attempted_at = @now, error = @error`
    )
    .run({ feedId, ics, error, now: new Date().toISOString() })
}

/** Stores the address of a unit's calendar on a portal; one that cannot be read is refused */
export async function saveFeed(input: RentalFeedInput): Promise<void> {
  if (!parseFeedAddress(input.url)) {
    throw badRequest('Keine gültige Adresse (https://… oder webcal://…).')
  }
  const other = listFeeds().find(
    (feed) =>
      feed.url === input.url && (feed.venueId !== input.venueId || feed.channel !== input.channel)
  )
  if (other) throw badRequest('Diese Adresse ist schon bei einer anderen Unterkunft eingetragen.')
  const ics = await container.resolve(FeedFetcher).text(input.url)
  parseFeed(ics)
  if (inspectFeedFile(ics).isBookingium) {
    throw badRequest(
      'Das ist der Kalender aus Bookingium selbst. Hier gehört die Adresse hin, die das Portal anzeigt (Kalender exportieren).'
    )
  }
  const { id } = getSqlite()
    .prepare(
      `INSERT INTO rental_feed (id, venue_id, channel, url) VALUES (@id, @venueId, @channel, @url)
       ON CONFLICT (venue_id, channel) DO UPDATE SET url = excluded.url RETURNING id`
    )
    .get({ ...input, id: nextRowId() }) as { id: number }
  storeFetched(id, ics, '')
  // Another address: what the old one listed says nothing about it
  getSqlite()
    .prepare("UPDATE rental_feed_cache SET seen = '[]', gone = '[]' WHERE feed_id = ?")
    .run(id)
  noteLosses({ id, ...input }, ics)
}

export function deleteFeed(id: number): void {
  getSqlite().prepare('DELETE FROM rental_feed WHERE id = ?').run(id)
}

/** Fetches every calendar (`all`), or those not tried for half an hour; keeps the last good one */
export async function refreshFeeds(all = true): Promise<void> {
  const before = new Date(Date.now() - REFRESH_MS).toISOString()
  const due = feedRows().filter((feed) => all || !feed.attemptedAt || feed.attemptedAt < before)
  await Promise.all(
    due.map(async (feed) => {
      try {
        const ics = await container.resolve(FeedFetcher).text(feed.url)
        parseFeed(ics)
        storeFetched(feed.id, ics, '')
        noteLosses(feed, ics)
      } catch (error) {
        storeFetched(feed.id, null, error instanceof Error ? error.message : String(error))
      }
    })
  )
}

// --- Bookings a portal does not list any more (cancelled or moved there) ---

type PortalFeed = Pick<FeedRow, 'id' | 'venueId' | 'channel'>
type PortalBooking = { dealMemoId: number; name: string } & Period

/** With its nights, so a booking moved here is a new one to look for */
const lossKey = (booking: PortalBooking): string =>
  `${booking.dealMemoId} ${booking.from} ${booking.until}`

/** The unit's bookings from this portal that are still to come */
function portalBookings(feed: PortalFeed, today: string): PortalBooking[] {
  return getSqlite()
    .prepare(
      `SELECT d.id AS dealMemoId, d.name, d.date AS "from", s.departure AS until
       FROM deal_memo d JOIN rental_stay s ON s.deal_memo_id = d.id
       WHERE d.venue_id = ? AND s.channel = ? AND d.date > ? AND d.status != 'cancelled'
         AND d.archived_at IS NULL`
    )
    .all(feed.venueId, feed.channel, today) as PortalBooking[]
}

function keysOf(feedId: number, column: 'seen' | 'gone'): string[] {
  const row = getSqlite()
    .prepare(`SELECT ${column} AS keys FROM rental_feed_cache WHERE feed_id = ?`)
    .get(feedId) as { keys: string } | undefined
  return row ? (JSON.parse(row.keys) as string[]) : []
}

function storeKeys(feedId: number, seen: string[], gone: string[]): void {
  getSqlite()
    .prepare('UPDATE rental_feed_cache SET seen = ?, gone = ? WHERE feed_id = ?')
    .run(JSON.stringify(seen), JSON.stringify(gone), feedId)
}

/**
 * Compares a calendar just read with the bookings it listed before. A loss stays noted until the
 * host answers it: our own calendar soon puts the nights back into the portal's.
 */
function noteLosses(feed: PortalFeed, ics: string): void {
  const today = localIsoDate()
  const calendar = parseFeed(ics)
  const before = keysOf(feed.id, 'seen')
  const gone = new Set(keysOf(feed.id, 'gone'))
  const seen: string[] = []
  for (const booking of portalBookings(feed, today)) {
    const key = lossKey(booking)
    if (isListed(calendar, feed.channel, booking, today)) seen.push(key)
    else if (before.includes(key)) gone.add(key)
  }
  storeKeys(feed.id, seen, [...gone])
}

/** Bookings a portal listed once and does not any more; one cancelled or moved here is settled */
export function portalLosses(today: string): PortalLoss[] {
  return feedRows().flatMap((feed) => {
    const gone = keysOf(feed.id, 'gone')
    if (gone.length === 0) return []
    return portalBookings(feed, today)
      .filter((booking) => gone.includes(lossKey(booking)))
      .map((booking) => ({ ...booking, venueId: feed.venueId, channel: feed.channel }))
  })
}

/** The host looked: the booking stands. It is looked for again once the portal lists it */
export function keepPortalBooking(dealMemoId: number): void {
  const others = (keys: string[]): string[] =>
    keys.filter((key) => !key.startsWith(`${dealMemoId} `))
  for (const { id } of feedRows()) {
    storeKeys(id, others(keysOf(id, 'seen')), others(keysOf(id, 'gone')))
  }
}

const parsed = new Map<number, { ics: string; feed: ParsedFeed }>()

function feedOf(row: FeedRow): ParsedFeed | null {
  if (!row.ics) return null
  const known = parsed.get(row.id)
  if (known?.ics === row.ics) return known.feed
  try {
    const feed = parseFeed(row.ics)
    parsed.set(row.id, { ics: row.ics, feed })
    return feed
  } catch {
    return null // only good calendars are stored; one a newer reader rejects shows nothing
  }
}

/** What the portals report as taken and the host has not entered here, by day */
export function portalGaps(today: string, venueId?: number): PortalPeriod[] {
  return feedRows()
    .filter((row) => venueId === undefined || row.venueId === venueId)
    .flatMap((row) => {
      const feed = feedOf(row)
      if (!feed) return []
      return unknownPeriods(feed, row.channel, takenOf(row.venueId), today).map((period) => ({
        ...period,
        venueId: row.venueId,
        channel: row.channel
      }))
    })
    .sort((a, b) => a.from.localeCompare(b.from))
}

// --- The calendars for the portals, written ---

export const calendarFileName = (venueId: number): string => `Belegung-${venueId}.ics`

let exportError = ''

/** Rewrites the file of every unit whose taken nights changed; nothing without a folder */
export function exportCalendars(now = new Date()): void {
  const folder = container.resolve(SettingsService).get().rentalCalendarFolder
  if (!folder) return
  const units = getSqlite().prepare('SELECT id, name FROM venue').all() as Array<{
    id: number
    name: string
  }>
  const withoutStamp = (ics: string): string => ics.replace(/^DTSTAMP:.*$/gm, '')
  try {
    for (const unit of units) {
      const file = join(folder, calendarFileName(unit.id))
      const ics = busyCalendar(unit, takenOf(unit.id), now)
      if (existsSync(file) && withoutStamp(readFileSync(file, 'utf8')) === withoutStamp(ics)) {
        continue
      }
      writeFileSync(`${file}.tmp`, ics, 'utf8')
      renameSync(`${file}.tmp`, file)
    }
    exportError = ''
  } catch (error) {
    exportError = error instanceof Error ? error.message : String(error)
    console.error('Writing the calendars for the portals failed:', error)
  }
}

export function calendarExport(): { folder: string; error: string } {
  return {
    folder: container.resolve(SettingsService).get().rentalCalendarFolder,
    error: exportError
  }
}

export function setCalendarFolder(folder: string): void {
  container.resolve(SettingsService).update({ rentalCalendarFolder: folder })
  exportCalendars()
}

/** Turns the share link of a unit's file into the address for the portal, and tries it */
export async function checkCalendarLink(
  venueId: number,
  link: string
): Promise<{ address: string }> {
  const direct = directDownloadUrl(link.trim())
  if (!direct) throw badRequest('Keine gültige Adresse (https://…).')
  const text = await container.resolve(FeedFetcher).text(direct.url)
  if (!inspectFeedFile(text).isBookingium) {
    throw badRequest(
      'Unter dem Link liegt nicht die Kalenderdatei aus Bookingium. Ist die Datei für alle mit dem Link freigegeben?'
    )
  }
  const { name } = getSqlite().prepare('SELECT name FROM venue WHERE id = ?').get(venueId) as {
    name: string
  }
  // The reader leaves the escapes of this property in (it is no standard one)
  const linked = parseFeed(text).name
  if (linked !== escapeText(name)) {
    throw badRequest(
      `Der Link gehört zu „${linked ?? '?'}“, nicht zu „${name}“. Bitte die Datei ${calendarFileName(venueId)} freigeben.`
    )
  }
  return { address: direct.url }
}

let timer: NodeJS.Timeout | null = null

/** Every minute: write what changed, and fetch the calendars that are half an hour old */
export function startRentalCalendars(): void {
  if (timer || currentEdition() !== 'rental') return
  const tick = (): void => {
    exportCalendars()
    void refreshFeeds(false)
  }
  tick()
  timer = setInterval(tick, TICK_MS)
  timer.unref?.()
}

/** The last bookings before the program closes must reach the portals too */
export function stopRentalCalendars(): void {
  if (!timer) return
  clearInterval(timer)
  timer = null
  exportCalendars()
}
