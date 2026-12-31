// The calendar page's month and week grid: which days it shows, with their Kalenderwoche, and
// where each entry goes. Pure, for the tests; days are ISO strings.

import { getISOWeek, parseISO } from 'date-fns'
import { addDaysIso } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'
import type { CalendarItem } from '../../../../main/construction/project'

/** What an entry is: decides its colour and mark */
export type EntryKind =
  | 'event'
  | 'agency'
  | 'appointment'
  | 'followUp'
  | 'subscribed'
  | 'task'
  | 'milestone'
  | 'todo'

export const KIND_LABELS: Record<EntryKind, string> = {
  event: t('Events'),
  agency: t('Agenturbuchungen'),
  appointment: t('Termine'),
  followUp: t('Wiedervorlagen'),
  subscribed: t('Abonnierte Kalender'),
  task: t('Vorgänge'),
  milestone: t('Meilensteine'),
  todo: t('Zu erledigen')
}

export type CalendarEntry = {
  key: string
  kind: EntryKind
  title: string
  start: string
  end: string
  /** "14:00"; sorts within the day */
  time?: string
  detail?: string
  /** Not certain yet: an option, a request */
  tentative?: boolean
  /** Over, ticked off or cancelled */
  done?: boolean
  late?: boolean
  /** A subscribed calendar's own colour */
  color?: string
  /** The page a click opens; without it, the click selects the day */
  open?: { eventId: number; tab?: 'schedule' | 'notes' } | 'notes'
}

/** Monday of the week a day is in */
export const mondayOf = (day: string): string =>
  addDaysIso(day, -((parseISO(day).getDay() + 6) % 7))

export const weekNumber = (day: string): number => getISOWeek(parseISO(day))

export const weekOf = (day: string): string[] =>
  Array.from({ length: 7 }, (_, index) => addDaysIso(mondayOf(day), index))

/** The weeks a month's grid shows, from the Monday before its first day; `month` as yyyy-MM */
export function weeksOfMonth(month: string): string[][] {
  const weeks: string[][] = []
  for (
    let monday = mondayOf(`${month}-01`);
    monday.slice(0, 7) <= month;
    monday = addDaysIso(monday, 7)
  ) {
    weeks.push(weekOf(monday))
  }
  return weeks
}

export type Placed = {
  entry: CalendarEntry
  /** Columns 0 to 6, both inclusive */
  from: number
  to: number
  lane: number
  /** Goes on before or after this week */
  before: boolean
  after: boolean
}

/**
 * A week's entries in lanes: what lasts longer first, so it stays one bar across the days, then by
 * time. An entry without a lane left is counted on each of its days.
 */
export function placeWeek(
  entries: readonly CalendarEntry[],
  week: readonly string[],
  maxLanes = Infinity
): { placed: Placed[]; lanes: number; hidden: number[] } {
  const [first, last] = [week[0], week[6]]
  const shown = entries
    .filter((entry) => entry.start <= last && entry.end >= first)
    .map((entry) => ({
      entry,
      from: Math.max(0, week.indexOf(entry.start)),
      to: entry.end > last ? 6 : week.indexOf(entry.end),
      before: entry.start < first,
      after: entry.end > last
    }))
    .sort(
      (a, b) =>
        b.to - b.from - (a.to - a.from) ||
        a.from - b.from ||
        (a.entry.time ?? '').localeCompare(b.entry.time ?? '') ||
        a.entry.title.localeCompare(b.entry.title)
    )
  const taken: boolean[][] = []
  const hidden = [0, 0, 0, 0, 0, 0, 0]
  const placed: Placed[] = []
  for (const item of shown) {
    const days = week.map((_, day) => day >= item.from && day <= item.to)
    let lane = 0
    while (taken[lane]?.some((full, day) => full && days[day])) lane += 1
    if (lane >= maxLanes) {
      days.forEach((covered, day) => {
        if (covered) hidden[day] += 1
      })
      continue
    }
    taken[lane] = days.map((covered, day) => covered || (taken[lane]?.[day] ?? false))
    placed.push({ ...item, lane })
  }
  return { placed, lanes: taken.length, hidden }
}

/**
 * The projects' dates as entries. Over all projects a task shows only where it begins and ends: a
 * dozen running works would be bars on every day. `bars`: the work itself, for a few projects.
 */
export function siteEntries(
  items: readonly CalendarItem[],
  bars: boolean,
  words?: { begins: (name: string) => string; ends: (name: string) => string }
): CalendarEntry[] {
  return items.flatMap((item): CalendarEntry[] => {
    const entry: CalendarEntry = {
      key: item.key,
      kind: item.kind,
      title: item.name,
      start: item.start,
      end: item.end,
      detail: item.projectName ?? undefined,
      done: item.done,
      late: item.late,
      open:
        item.projectId === null
          ? 'notes'
          : { eventId: item.projectId, tab: item.kind === 'todo' ? 'notes' : 'schedule' }
    }
    if (item.kind !== 'task' || bars || !words) return [entry]
    return [
      {
        ...entry,
        key: `${item.key}-start`,
        title: words.begins(item.name),
        end: item.start,
        late: false
      },
      { ...entry, key: `${item.key}-end`, title: words.ends(item.name), start: item.end }
    ]
  })
}
