// The calendar page's filter: which calendars it shows, and only some artists or tours.
// Pure, so it is unit-tested; the page keeps the chosen filter in localStorage.

/** The calendars the page can show; a subscribed one is `sub:<id>` */
/** `site`: the building projects' tasks, milestones and to-dos (construction edition) */
export type CalendarSource =
  | 'events'
  | 'agency'
  | 'appointments'
  | 'followUps'
  | 'site'
  | `sub:${number}`

export type CalendarFilter = {
  /** The calendars to show; empty = all */
  sources: string[]
  /** Band ids as strings; empty = every artist */
  bands: string[]
  /** Tour names; empty = every tour (and events without one) */
  tours: string[]
  /** Ids of building projects as strings; empty = every one (construction edition) */
  projects: string[]
}

export const EMPTY_CALENDAR_FILTER: CalendarFilter = {
  sources: [],
  bands: [],
  tours: [],
  projects: []
}

export const subscriptionSource = (id: number): CalendarSource => `sub:${id}`

export function isFiltered(filter: CalendarFilter): boolean {
  return filter.sources.length > 0 || narrowed(filter)
}

/** An artist, a tour or a project is chosen: the view narrows to what belongs to them */
const narrowed = (filter: CalendarFilter): boolean =>
  filter.bands.length > 0 || filter.tours.length > 0 || filter.projects.length > 0

/**
 * Whether a calendar is shown. Chosen calendars always are. With an artist or a tour chosen
 * and no calendar picked, only events and (for an artist) agency bookings remain: appointments,
 * follow-ups and subscribed calendars belong to no artist or tour.
 */
export function showsSource(filter: CalendarFilter, source: CalendarSource): boolean {
  if (filter.sources.length > 0) return filter.sources.includes(source)
  if (!narrowed(filter)) return true
  if (source === 'events') return true
  if (source === 'agency') return filter.tours.length === 0 && filter.projects.length === 0
  // A project's own dates and appointments; of a customer alone nobody knows which are theirs
  if (source === 'site' || source === 'appointments') {
    return filter.projects.length > 0 && filter.bands.length === 0
  }
  return false
}

/** Events of the chosen artists and tours, when the events calendar is shown */
export function filterEvents<E extends { id: number; bandId: number; tour: string }>(
  events: E[],
  filter: CalendarFilter
): E[] {
  if (!showsSource(filter, 'events')) return []
  return events.filter(
    (event) =>
      (filter.bands.length === 0 || filter.bands.includes(String(event.bandId))) &&
      (filter.tours.length === 0 || filter.tours.includes(event.tour)) &&
      (filter.projects.length === 0 || filter.projects.includes(String(event.id)))
  )
}

/** Own appointments; with projects chosen, those on one of them */
export function filterAppointments<A extends { record: { type: string; id: number } | null }>(
  appointments: A[],
  filter: CalendarFilter
): A[] {
  if (!showsSource(filter, 'appointments')) return []
  if (filter.projects.length === 0) return appointments
  return appointments.filter(
    ({ record }) => record?.type === 'event' && filter.projects.includes(String(record.id))
  )
}

/** The building projects' dates */
export function filterSite<I extends { projectId: number | null }>(
  items: I[],
  filter: CalendarFilter
): I[] {
  if (!showsSource(filter, 'site')) return []
  return items.filter(
    (item) => filter.projects.length === 0 || filter.projects.includes(String(item.projectId))
  )
}

/** Other agencies' bookings of the chosen artists; they have no tour */
export function filterAgencyBookings<B extends { bandId: number }>(
  bookings: B[],
  filter: CalendarFilter
): B[] {
  if (!showsSource(filter, 'agency')) return []
  return bookings.filter(
    (booking) => filter.bands.length === 0 || filter.bands.includes(String(booking.bandId))
  )
}

/** Entries of the shown subscribed calendars */
export function filterSubscribed<S extends { subscriptionId: number }>(
  entries: S[],
  filter: CalendarFilter
): S[] {
  return entries.filter((entry) => showsSource(filter, subscriptionSource(entry.subscriptionId)))
}

/** A stored filter, read leniently: anything unreadable is no filter */
export function parseCalendarFilter(raw: string | null): CalendarFilter {
  if (!raw) return EMPTY_CALENDAR_FILTER
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof CalendarFilter, unknown>>
    const strings = (list: unknown): string[] =>
      Array.isArray(list) ? list.filter((entry): entry is string => typeof entry === 'string') : []
    return {
      sources: strings(value.sources),
      bands: strings(value.bands),
      tours: strings(value.tours),
      projects: strings(value.projects)
    }
  } catch {
    return EMPTY_CALENDAR_FILTER
  }
}
