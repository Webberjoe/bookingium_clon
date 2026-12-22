// Branchenprofil (clone), rental edition: when a unit is taken beyond its own bookings - blocked
// periods (Sperrzeiten) and what the calendars of Booking.com, Airbnb and Co. report - and the
// calendar this program hands to them. Pure; RentalCalendarService stores and fetches.
//
// A portal's calendar never changes a booking here. It holds no names or prices, and it echoes
// what the portal imported from us, so a period in it is either known (it is exactly what we
// have) or shown to the host as "taken there, nothing here".

import { z } from 'zod'
import { entriesBetween, type ParsedFeed } from '../calendar/subscribed'
import { escapeText, foldLine } from '../calendar/ics'
import { addDaysIso, RentalChannel } from './stay'

/** The first blocked night and the day the unit is free again, like arrival and departure */
export type Period = { from: string; until: string }

export const RentalBlockInput = z
  .object({
    id: z.number().int().positive().optional(),
    venueId: z.number().int().positive(),
    from: z.iso.date(),
    until: z.iso.date(),
    reason: z.string().trim().max(200)
  })
  .refine((block) => block.from < block.until, 'Eine Sperrzeit endet nach ihrem Beginn.')
export type RentalBlockInput = z.infer<typeof RentalBlockInput>
export type RentalBlock = RentalBlockInput & { id: number }

export const RentalFeedInput = z.object({
  venueId: z.number().int().positive(),
  channel: RentalChannel,
  url: z.string().trim().min(1).max(2000)
})
export type RentalFeedInput = z.infer<typeof RentalFeedInput>

export type RentalFeedDto = RentalFeedInput & {
  id: number
  /** The last good fetch, null before the first */
  fetchedAt: string | null
  /** Of the last attempt, '' when it worked */
  error: string
}

/** A period a portal reports as taken for which there is no booking or block here */
export type PortalPeriod = Period & { venueId: number; channel: RentalChannel }

/** A booking or block of the unit, to compare a portal's periods with */
export type TakenPeriod = Period & { channel: string | null }

/** How far ahead portals are read: they take bookings up to two years before arrival */
const HORIZON_DAYS = 730

/** The taken periods of a portal's calendar from today on */
export function portalPeriods(
  feed: ParsedFeed,
  today: string
): Array<Period & { reservation: boolean }> {
  return entriesBetween(feed, today, addDaysIso(today, HORIZON_DAYS))
    .filter((entry) => !entry.cancelled)
    .map((entry) => ({
      from: entry.startDate,
      // An all-day entry's last day is its last night; a timed one ends on the departure day
      until:
        entry.endTime === null || entry.endDate === entry.startDate
          ? addDaysIso(entry.endDate, 1)
          : entry.endDate,
      // Airbnb names its own bookings "Reserved" and everything imported "Not available"
      reservation: /^reserved\b/i.test(entry.title)
    }))
    .filter((period) => period.until > today)
}

/**
 * Whether the period is exactly what we have: it starts and ends where one of our bookings or
 * blocks does and has no free night in between (portals join neighbouring ones). Part of a
 * longer booking is not known - it would be a second booking in the middle of it.
 */
export function isKnown(period: Period, taken: readonly Period[], today: string): boolean {
  // Portals leave out nights that are over
  const running = period.from <= today
  let day = running ? today : period.from
  if (!running && !taken.some((item) => item.from === day)) return false
  while (day < period.until) {
    const next = taken
      .filter((item) => item.from <= day && item.until > day)
      .sort((a, b) => b.until.localeCompare(a.until))[0]
    if (!next) return false
    day = next.until
  }
  return day === period.until
}

/** The periods of one portal's calendar the host has not entered here */
export function unknownPeriods(
  feed: ParsedFeed,
  channel: RentalChannel,
  taken: readonly TakenPeriod[],
  today: string
): Period[] {
  return portalPeriods(feed, today)
    .filter((period) => {
      // A reservation is only known as a booking of that channel, not as our own block's echo
      const own =
        period.reservation && channel === 'airbnb'
          ? taken.filter((item) => item.channel === channel)
          : taken
      return !isKnown(period, own, today)
    })
    .map(({ from, until }) => ({ from, until }))
}

/** Whether a booking of the portal is in its calendar with every night still to come */
export function isListed(
  feed: ParsedFeed,
  channel: RentalChannel,
  booking: Period,
  today: string
): boolean {
  const periods = portalPeriods(feed, today).filter(
    // On Airbnb "Not available" may be the echo of our own calendar
    (period) => channel !== 'airbnb' || period.reservation
  )
  let day = booking.from < today ? today : booking.from
  while (day < booking.until) {
    const next = periods.find((period) => period.from <= day && period.until > day)
    if (!next) return false
    day = next.until
  }
  return true
}

/** A booking of a portal that its calendar listed once and does not any more */
export type PortalLoss = Period & {
  dealMemoId: number
  name: string
  venueId: number
  channel: RentalChannel
}

const compact = (day: string): string => day.replaceAll('-', '')

/**
 * The calendar for the portals: the unit's taken nights, joined, without names or prices. Only
 * bookings and blocks from here - a portal's own periods must not come back to it, it would keep
 * them taken after a cancellation.
 */
export function busyCalendar(
  unit: { id: number; name: string },
  taken: readonly Period[],
  now: Date
): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bookingium//Belegung//DE',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(unit.name)}`
  ]
  for (const { from, until } of joined(taken)) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:belegung-${unit.id}-${compact(from)}-${compact(until)}@bookingium`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(from)}`,
      `DTEND;VALUE=DATE:${compact(until)}`,
      'SUMMARY:Belegt',
      'END:VEVENT'
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** Overlapping periods as one; neighbours stay apart, their change day matters to a reader */
function joined(periods: readonly Period[]): Period[] {
  const result: Period[] = []
  for (const period of [...periods].sort((a, b) => a.from.localeCompare(b.from))) {
    const last = result.at(-1)
    if (last && period.from < last.until) {
      if (period.until > last.until) last.until = period.until
    } else result.push({ from: period.from, until: period.until })
  }
  return result
}
