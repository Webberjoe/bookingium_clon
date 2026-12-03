// A recurring invitation's occurrences, for "alle Termine der Serie übernehmen". Uses the
// subscription reader's expansion (RRULE/RDATE minus EXDATE, moved occurrences). Pure: the
// renderer imports it.
import { entriesBetween, parseFeed } from './subscribed'
import type { Invitation } from './invitation'

/** How far ahead a series is taken over, and at most how many appointments */
export const SERIES_DAYS = 366
export const SERIES_MAX = 60

export type Occurrence = Pick<Invitation, 'startDate' | 'startTime' | 'endDate' | 'endTime'>

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/**
 * The occurrences of the invitation's event from its first day for a year, cancelled ones left
 * out; [] when it is no series or the file cannot be read that way
 */
export function seriesOccurrences(
  text: string,
  invitation: Pick<Invitation, 'uid' | 'startDate'>,
  timeZone?: string
): Occurrence[] {
  try {
    const feed = parseFeed(text)
    const event = feed.events.find(
      (candidate) =>
        candidate.isRecurring() && (!invitation.uid || candidate.uid === invitation.uid)
    )
    if (!event) return []
    const single = { ...feed, events: [event] }
    return entriesBetween(
      single,
      invitation.startDate,
      addDays(invitation.startDate, SERIES_DAYS),
      timeZone
    )
      .filter((entry) => !entry.cancelled)
      .slice(0, SERIES_MAX)
      .map(({ startDate, startTime, endDate, endTime }) => ({
        startDate,
        startTime,
        endDate,
        endTime
      }))
  } catch {
    return []
  }
}
