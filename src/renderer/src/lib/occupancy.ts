// The Belegungsplan: per band and day what holds it - a show, an option, another agency's
// booking or a Sperrtermin. Pure, unit-tested; the page only draws it.

/** What fills a cell, the strongest first: a confirmed show outweighs everything else */
export type OccupancyKind = 'confirmed' | 'option' | 'pending' | 'agency' | 'blocked'

const STRENGTH: Record<OccupancyKind, number> = {
  confirmed: 0,
  option: 1,
  pending: 2,
  agency: 3,
  blocked: 4
}

export interface OccupancyEntry {
  kind: OccupancyKind
  label: string
  /** The event to open, for shows and options */
  eventId?: number
}

export interface OccupancyCell {
  /** The strongest entry decides the colour */
  kind: OccupancyKind
  entries: OccupancyEntry[]
  /** More than one entry next to a confirmed show or a Sperrtermin: a double booking */
  clash: boolean
}

interface EventLike {
  id: number
  name: string
  date: string
  status: string
  bandId: number
  venueName: string | null
  optionUntil?: string | null
}

interface AppointmentLike {
  title: string
  startDate: string
  endDate: string
  blocksBand: boolean
  record: { type: string; id: number } | null
}

interface BookingLike {
  bandId: number
  date: string
  status: string
  agency: string
  venueName: string
  city: string
}

/** Every day from `from` to `to` (YYYY-MM-DD, both included) */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = []
  const [y, m, d] = from.split('-').map(Number)
  for (let day = new Date(Date.UTC(y, m - 1, d)); ; day.setUTCDate(day.getUTCDate() + 1)) {
    const iso = day.toISOString().slice(0, 10)
    if (iso > to) return days
    days.push(iso)
  }
}

/** Map of `${bandId}:${date}` to what holds the band that day */
export function buildOccupancy(
  days: string[],
  events: EventLike[],
  appointments: AppointmentLike[],
  bookings: BookingLike[]
): Map<string, OccupancyCell> {
  const cells = new Map<string, OccupancyCell>()
  const add = (bandId: number, date: string, entry: OccupancyEntry): void => {
    const key = `${bandId}:${date}`
    const cell = cells.get(key)
    if (!cell) {
      cells.set(key, { kind: entry.kind, entries: [entry], clash: false })
      return
    }
    cell.entries.push(entry)
    if (STRENGTH[entry.kind] < STRENGTH[cell.kind]) cell.kind = entry.kind
    // Several options on one day are normal; next to a confirmed show or a blocked day not
    cell.clash = cell.entries.some((e) => e.kind === 'confirmed' || e.kind === 'blocked')
  }

  for (const event of events) {
    if (event.status === 'cancelled') continue
    const kind: OccupancyKind =
      event.status === 'confirmed' ? 'confirmed' : event.optionUntil ? 'option' : 'pending'
    const label = event.venueName ? `${event.name} – ${event.venueName}` : event.name
    add(event.bandId, event.date, { kind, label, eventId: event.id })
  }
  for (const booking of bookings) {
    if (booking.status === 'cancelled') continue
    const where = booking.venueName || booking.city
    add(booking.bandId, booking.date, {
      kind: 'agency',
      label: [where, booking.agency].filter(Boolean).join(' · ')
    })
  }
  const first = days[0]
  const last = days[days.length - 1]
  for (const appointment of appointments) {
    if (!appointment.blocksBand || appointment.record?.type !== 'band') continue
    for (const day of daysBetween(
      appointment.startDate < first ? first : appointment.startDate,
      appointment.endDate > last ? last : appointment.endDate
    )) {
      add(appointment.record.id, day, { kind: 'blocked', label: appointment.title })
    }
  }
  return cells
}
