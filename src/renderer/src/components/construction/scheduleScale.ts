// Branchenprofil (clone), construction edition: days to positions on the schedule. Pure.
import { daysBetween } from '../../../../main/construction/project'
import { addDaysIso } from '../../../../main/rental/stay'

export type Scale = {
  /** Where a day begins, in percent of the width */
  at: (day: string) => number
  /** Months (or every nth) with where they begin */
  months: Array<{ day: string; at: number; january: boolean }>
}

/** At most this many month names side by side */
const MAX_NAMES = 12

export function scheduleScale(days: readonly string[]): Scale {
  const first = days.reduce((a, b) => (a < b ? a : b))
  const last = days.reduce((a, b) => (a > b ? a : b))
  // Some air on both sides, so no bar touches the edge
  const air = Math.max(2, Math.round(daysBetween(first, last) * 0.02))
  const from = addDaysIso(first, -air)
  const total = daysBetween(from, last) + 1 + air
  const at = (day: string): number => (daysBetween(from, day) / total) * 100

  const starts: string[] = []
  let year = Number(from.slice(0, 4))
  let month = Number(from.slice(5, 7)) + 1
  for (;;) {
    if (month > 12) {
      month = 1
      year += 1
    }
    const day = `${year}-${String(month).padStart(2, '0')}-01`
    if (daysBetween(from, day) >= total) break
    starts.push(day)
    month += 1
  }
  // 1, 2, 3, 6 or 12 months apart, counted from January so the years line up
  const step = [1, 2, 3, 6, 12].find((n) => starts.length / n <= MAX_NAMES) ?? 12
  return {
    at,
    months: starts
      .filter((day) => (Number(day.slice(5, 7)) - 1) % step === 0)
      .map((day) => ({ day, at: at(day), january: day.slice(5, 7) === '01' }))
  }
}

/**
 * The Fortschrittslinie as points (x in percent, y in pixels): down the reference day, out to
 * where each row's work stands, and back.
 */
export function progressLine(
  today: number,
  rows: ReadonlyArray<{ height: number; reached: number | null }>
): Array<[number, number]> {
  const points: Array<[number, number]> = [[today, 0]]
  let y = 0
  for (const { height, reached } of rows) {
    if (reached !== null && Math.abs(reached - today) > 0.01) {
      points.push([today, y + 4], [reached, y + height / 2], [today, y + height - 4])
    }
    y += height
  }
  return [...points, [today, y]]
}
