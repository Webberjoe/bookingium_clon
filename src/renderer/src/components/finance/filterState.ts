// Branchenprofil (clone): the Auswertung's filter in the URL, so "Zurück" from an invoice or
// receipt leads to the same view. Pure.
import {
  EXPENSE_KINDS,
  PERIODS,
  rangeOf,
  within,
  type FinanceEntry,
  type FinanceFilter,
  type GroupBy,
  type Period,
  type Range
} from '../../../../main/finance/finance'

export const VIEWS = ['overview', 'expenses', 'income', 'jobs'] as const
export type View = (typeof VIEWS)[number]

export type FinanceSearch = {
  view?: View
  by?: GroupBy
  period?: Period
  from?: string
  to?: string
  partners?: string[]
  projects?: number[]
  kinds?: FinanceFilter['kinds']
}

const GROUPS: readonly GroupBy[] = ['kind', 'partner', 'project', 'month']
const DAY = /^\d{4}-\d{2}-\d{2}$/
const day = (value: unknown): string | undefined =>
  typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : undefined
const list = <T>(value: unknown, is: (entry: unknown) => boolean): T[] | undefined => {
  const found = Array.isArray(value) ? (value.filter(is) as T[]) : []
  return found.length > 0 ? found : undefined
}
const oneOf = <T>(value: unknown, values: readonly T[]): T | undefined =>
  values.find((entry) => entry === value)

export function validateFinanceSearch(search: Record<string, unknown>): FinanceSearch {
  return {
    view: oneOf(search.view, VIEWS),
    by: oneOf(search.by, GROUPS),
    period: oneOf(search.period, PERIODS),
    from: day(search.from),
    to: day(search.to),
    partners: list(search.partners, (entry) => typeof entry === 'string'),
    projects: list(search.projects, Number.isInteger),
    kinds: list(search.kinds, (entry) => (['none', ...EXPENSE_KINDS] as unknown[]).includes(entry))
  }
}

/** The days shown; an own period with only one or crossed days still shows something */
export function rangeOfSearch(
  { period = 'this_year', from, to }: FinanceSearch,
  today: string
): Range {
  if (period !== 'custom') return rangeOf(period, today)
  const year = rangeOf('this_year', today)
  const first = from ?? year.from
  const last = to ?? year.to
  return first <= last ? { from: first, to: last } : { from: last, to: first }
}

/** Entries within the days and up to today: a comparison ends where the year before does */
export const upToToday = (
  entries: readonly FinanceEntry[],
  range: Range,
  today: string
): FinanceEntry[] =>
  within(entries, {
    from: range.from,
    to: range.to > today && range.from <= today ? today : range.to
  })
