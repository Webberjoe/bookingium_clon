// Branchenprofil (clone): the Auswertung of income and expenses. Pure: the service gives every
// invoice, receipt and bank booking as one kind of entry, the page filters, sums and compares.
// Amounts are gross cents, the one figure invoices, receipts and bank bookings all have.

import { z } from 'zod'
import { addDaysIso } from '../rental/stay'

/** What money is spent on. `excluded` is no expense at all: own accounts, private */
export const EXPENSE_KINDS = [
  'material',
  'subcontract',
  'staff',
  'premises',
  'vehicles',
  'travel',
  'equipment',
  'software',
  'insurance',
  'marketing',
  'advice',
  'fees',
  'taxes',
  'office',
  'other',
  'excluded'
] as const
export const ExpenseKind = z.enum(EXPENSE_KINDS)
export type ExpenseKind = z.infer<typeof ExpenseKind>

export type FinanceEntry = {
  key: string
  source: 'invoice' | 'receipt' | 'bank'
  id: number
  direction: 'in' | 'out'
  day: string
  /** Customer or supplier: by company where there is one, else by name */
  partnerKey: string
  partner: string
  partnerCompanyId: number | null
  projectId: number | null
  project: string | null
  /** Expenses only; null: nobody has said yet */
  kind: ExpenseKind | null
  reference: string
  grossCents: number
  /** Not known for receipts */
  netCents: number | null
  openCents: number
  dueDate: string | null
  /** The day the last of it was paid */
  paidDay: string | null
}

export type FinanceData = {
  entries: FinanceEntry[]
  /** Not in the sums: receipts without a date or amount, and other currencies */
  incomplete: number
  otherCurrency: number
  /** Money that left the bank with neither a receipt nor "braucht keinen Beleg" */
  withoutReceipt: Array<{ day: string; cents: number }>
}

// ---------- periods ----------

export const PERIODS = [
  'this_month',
  'last_month',
  'this_quarter',
  'last_quarter',
  'this_year',
  'last_year',
  'last_12_months',
  'custom'
] as const
export type Period = (typeof PERIODS)[number]
export type Range = { from: string; to: string }

const iso = (year: number, month: number, day: number): string =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)

export function rangeOf(period: Exclude<Period, 'custom'>, today: string): Range {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7)) - 1
  const quarter = month - (month % 3)
  const months = (first: number, count: number): Range => ({
    from: iso(year, first, 1),
    to: iso(year, first + count, 0)
  })
  switch (period) {
    case 'this_month':
      return months(month, 1)
    case 'last_month':
      return months(month - 1, 1)
    case 'this_quarter':
      return months(quarter, 3)
    case 'last_quarter':
      return months(quarter - 3, 3)
    case 'this_year':
      return months(0, 12)
    case 'last_year':
      return months(-12, 12)
    case 'last_12_months':
      return months(month - 11, 12)
  }
}

/** The same day a year earlier; 29 February becomes the 28th */
function yearBefore(day: string): string {
  const year = String(Number(day.slice(0, 4)) - 1)
  return day.endsWith('-02-29') ? `${year}-02-28` : `${year}${day.slice(4)}`
}

/**
 * The same days a year earlier. A period still running is compared up to today only, else a
 * half-finished year would always look cheaper than the whole one before.
 */
export function rangeBefore(range: Range, today: string): Range {
  const to = range.to > today && range.from <= today ? today : range.to
  // The end of February stays the end of February
  const monthEnd = addDaysIso(to, 1).endsWith('-01')
  const before = yearBefore(to)
  return {
    from: yearBefore(range.from),
    to: monthEnd ? iso(Number(before.slice(0, 4)), Number(before.slice(5, 7)), 0) : before
  }
}

/**
 * Whether the entries reach back far enough for that comparison: with records that began in the
 * middle of it everything would seem to have multiplied.
 */
export const reachesBack = (entries: readonly FinanceEntry[], before: Range): boolean =>
  entries.some(({ day }) => day <= addDaysIso(before.from, 31))

// ---------- filter and sums ----------

export type FinanceFilter = {
  partners: string[]
  projects: number[]
  kinds: Array<ExpenseKind | 'none'>
}

export const isCounted = (entry: FinanceEntry): boolean => entry.kind !== 'excluded'

/**
 * The entries that pass the filter, over all time. A Kostenart only narrows the expenses down:
 * income has none.
 */
export function filterEntries(
  entries: readonly FinanceEntry[],
  filter: FinanceFilter
): FinanceEntry[] {
  const { partners, projects, kinds } = filter
  return entries.filter(
    (entry) =>
      (kinds.includes('excluded') || isCounted(entry)) &&
      (partners.length === 0 || partners.includes(entry.partnerKey)) &&
      (projects.length === 0 || (entry.projectId !== null && projects.includes(entry.projectId))) &&
      (kinds.length === 0 || entry.direction === 'in' || kinds.includes(entry.kind ?? 'none'))
  )
}

export const within = (entries: readonly FinanceEntry[], { from, to }: Range): FinanceEntry[] =>
  entries.filter(({ day }) => day >= from && day <= to)

export const sumOf = (entries: readonly FinanceEntry[]): number =>
  entries.reduce((sum, entry) => sum + entry.grossCents, 0)

export const incomeOf = (entries: readonly FinanceEntry[]): FinanceEntry[] =>
  entries.filter((entry) => entry.direction === 'in')
export const expensesOf = (entries: readonly FinanceEntry[]): FinanceEntry[] =>
  entries.filter((entry) => entry.direction === 'out')

export type MonthSums = { month: string; inCents: number; outCents: number }

/** Every month of the range, also those without an entry */
export function byMonth(entries: readonly FinanceEntry[], range: Range): MonthSums[] {
  const months: MonthSums[] = []
  let month = range.from.slice(0, 7)
  while (month <= range.to.slice(0, 7)) {
    months.push({ month, inCents: 0, outCents: 0 })
    month = addDaysIso(`${month}-28`, 4).slice(0, 7)
  }
  const found = new Map(months.map((entry) => [entry.month, entry]))
  for (const entry of entries) {
    const sums = found.get(entry.day.slice(0, 7))
    if (!sums) continue
    if (entry.direction === 'in') sums.inCents += entry.grossCents
    else sums.outCents += entry.grossCents
  }
  return months
}

export type GroupBy = 'kind' | 'partner' | 'project' | 'month'
export type FinanceGroup = {
  /** Kostenart, partner, project id or month; '' where the entry has none */
  key: string
  cents: number
  beforeCents: number
  openCents: number
  entries: FinanceEntry[]
}

const GROUP_KEY: Record<GroupBy, (entry: FinanceEntry) => string> = {
  kind: (entry) => entry.kind ?? '',
  partner: (entry) => entry.partnerKey,
  project: (entry) => (entry.projectId === null ? '' : String(entry.projectId)),
  month: (entry) => entry.day.slice(0, 7)
}

/**
 * The entries of a period grouped, next to the same days a year earlier. Largest first, months in
 * their order. What only the year before had is listed too: money no longer spent is news as well.
 */
export function groupEntries(
  now: readonly FinanceEntry[],
  before: readonly FinanceEntry[],
  by: GroupBy
): FinanceGroup[] {
  const groups = new Map<string, FinanceGroup>()
  const group = (key: string): FinanceGroup => {
    const known = groups.get(key)
    if (known) return known
    const created = { key, cents: 0, beforeCents: 0, openCents: 0, entries: [] }
    groups.set(key, created)
    return created
  }
  for (const entry of now) {
    const target = group(GROUP_KEY[by](entry))
    target.cents += entry.grossCents
    target.openCents += entry.openCents
    target.entries.push(entry)
  }
  for (const entry of before) {
    const key = GROUP_KEY[by](entry)
    group(by === 'month' ? `${Number(key.slice(0, 4)) + 1}${key.slice(4)}` : key).beforeCents +=
      entry.grossCents
  }
  return [...groups.values()].sort((a, b) =>
    by === 'month'
      ? a.key.localeCompare(b.key)
      : b.cents - a.cents || b.beforeCents - a.beforeCents || a.key.localeCompare(b.key)
  )
}

// ---------- hints ----------

const daysApart = (a: string, b: string): number =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

const median = (values: number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

const byPartner = (entries: readonly FinanceEntry[]): FinanceEntry[][] => {
  const partners = new Map<string, FinanceEntry[]>()
  for (const entry of entries) {
    if (entry.partnerKey === '') continue
    partners.set(entry.partnerKey, [...(partners.get(entry.partnerKey) ?? []), entry])
  }
  return [...partners.values()].map((own) => own.sort((a, b) => a.day.localeCompare(b.day)))
}

export type RunningCost = {
  partnerKey: string
  partner: string
  every: 'month' | 'quarter' | 'year'
  /** The latest amount, and what it was before it last changed by more than a little */
  cents: number
  earlierCents: number | null
  yearCents: number
  lastDay: string
}

const RHYTHMS = [
  { every: 'month', min: 25, max: 36, perYear: 12, atLeast: 3 },
  { every: 'quarter', min: 80, max: 101, perYear: 4, atLeast: 3 },
  { every: 'year', min: 345, max: 385, perYear: 1, atLeast: 2 }
] as const

/** Amounts of a subscription may differ this much (usage, days in the month) */
const STEADY = 0.35
/** From here on a higher amount is called a price increase */
const DEARER = 0.03

/**
 * Costs that come back by themselves: the same supplier at an even distance and with similar
 * amounts, the last one not longer ago than one more turn.
 */
export function runningCosts(expenses: readonly FinanceEntry[], today: string): RunningCost[] {
  return byPartner(expenses)
    .flatMap((own): RunningCost[] => {
      const recent = own.filter((entry) => entry.grossCents > 0 && entry.day <= today).slice(-13)
      const gaps = recent.slice(1).map((entry, i) => daysApart(recent[i].day, entry.day))
      const last = recent[recent.length - 1]
      const rhythm = RHYTHMS.find(
        ({ min, max, atLeast }) =>
          recent.length >= atLeast && gaps.every((gap) => gap >= min && gap <= max)
      )
      if (!rhythm || daysApart(last.day, today) > rhythm.max * 1.5) return []
      const usual = median(recent.map((entry) => entry.grossCents))
      if (recent.some((entry) => Math.abs(entry.grossCents - usual) > usual * STEADY)) return []
      const earlier = recent
        .slice(0, -1)
        .reverse()
        .find((entry) => last.grossCents > entry.grossCents * (1 + DEARER))
      return [
        {
          partnerKey: last.partnerKey,
          partner: last.partner,
          every: rhythm.every,
          cents: last.grossCents,
          earlierCents: earlier?.grossCents ?? null,
          yearCents: last.grossCents * rhythm.perYear,
          lastDay: last.day
        }
      ]
    })
    .sort((a, b) => b.yearCents - a.yearCents)
}

/** Days within which the same amount again looks like the same receipt */
const DUPLICATE_DAYS = 5

/** Pairs that may be one expense entered twice. Two different numbers are two invoices */
export function possibleDuplicates(
  expenses: readonly FinanceEntry[]
): Array<[FinanceEntry, FinanceEntry]> {
  const number = (entry: FinanceEntry): string =>
    entry.reference.toLowerCase().replace(/[^a-z0-9]/g, '')
  return byPartner(expenses).flatMap((own) =>
    own.flatMap((entry, i) =>
      own
        .slice(i + 1)
        .filter((other) => {
          if (other.grossCents !== entry.grossCents || entry.grossCents <= 0) return false
          const [a, b] = [number(entry), number(other)]
          return a !== '' && b !== '' ? a === b : daysApart(entry.day, other.day) <= DUPLICATE_DAYS
        })
        .map((other): [FinanceEntry, FinanceEntry] => [entry, other])
    )
  )
}

export type SlowPayer = {
  partnerKey: string
  partner: string
  /** Days after the due date, on average over what was paid late or in time */
  lateDays: number
  invoices: number
  overdueCents: number
}

const isInvoice = (entry: FinanceEntry): boolean =>
  entry.source === 'invoice' && entry.grossCents > 0

export const isOverdue = (entry: FinanceEntry, today: string): boolean =>
  entry.openCents > 0 && entry.dueDate !== null && entry.dueDate < today

/** Customers who pay later than agreed: a week and more on average, or money overdue now */
export function slowPayers(income: readonly FinanceEntry[], today: string): SlowPayer[] {
  return byPartner(income.filter(isInvoice))
    .map((own) => {
      const paid = own.filter((entry) => entry.paidDay !== null && entry.dueDate !== null)
      const late = paid.map((entry) => daysApart(entry.dueDate!, entry.paidDay!))
      return {
        partnerKey: own[0].partnerKey,
        partner: own[own.length - 1].partner,
        lateDays:
          late.length === 0 ? 0 : Math.round(late.reduce((sum, n) => sum + n, 0) / late.length),
        invoices: paid.length,
        overdueCents: own
          .filter((entry) => isOverdue(entry, today))
          .reduce((sum, entry) => sum + entry.openCents, 0)
      }
    })
    .filter(({ lateDays, overdueCents }) => lateDays >= 7 || overdueCents > 0)
    .sort((a, b) => b.overdueCents - a.overdueCents || b.lateDays - a.lateDays)
}

/** A supplier or Kostenart must cost this much more to be named: by share and in cents */
const RISE = 0.2
const RISE_CENTS = 10_000

export const isRisen = ({ cents, beforeCents }: FinanceGroup): boolean =>
  beforeCents > 0 && cents - beforeCents >= RISE_CENTS && cents > beforeCents * (1 + RISE)

/** One customer with half of the income or more; null with too few to say */
export function dependence(groups: readonly FinanceGroup[]): { key: string; share: number } | null {
  const total = groups.reduce((sum, group) => sum + Math.max(0, group.cents), 0)
  const top = groups.reduce<FinanceGroup | null>(
    (a, b) => (a === null || b.cents > a.cents ? b : a),
    null
  )
  if (!top || total <= 0 || groups.filter(({ cents }) => cents > 0).length < 3) return null
  const share = top.cents / total
  return share >= 0.5 ? { key: top.key, share } : null
}
