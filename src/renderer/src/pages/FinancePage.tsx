// Branchenprofil (clone): the Auswertung - what came in, what it was spent on and where to look
// closer, by period, customer, supplier, project and Kostenart. The main app's evaluation of the
// jobs stays as a tab of its own.
import type { ReactNode } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Download } from 'lucide-react'
import { ListPageHeader } from '@/components/ListPageHeader'
import { PageErrorState } from '@/components/load-states'
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { useExportToast } from '@/components/export/useExportToast'
import { BAD_TEXT, fullDay, wholeEuros } from '@/components/construction/labels'
import { FinanceFilterBar } from '@/components/finance/FinanceFilterBar'
import {
  rangeOfSearch,
  type FinanceSearch,
  type View,
  upToToday
} from '@/components/finance/filterState'
import { GroupList } from '@/components/finance/GroupList'
import { Hints } from '@/components/finance/Hints'
import { changeText, KIND_LABELS, monthName, PERIOD_LABELS } from '@/components/finance/labels'
import { MonthColumns } from '@/components/finance/MonthColumns'
import { RunningCosts } from '@/components/finance/RunningCosts'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import ReportPage from '@/pages/ReportPage'
import type { ExportTableInput } from '../../../main/api/schemas/export.schema'
import { TERMS } from '../../../main/api/terms'
import { currentEdition } from '../../../main/edition/edition'
import {
  byMonth,
  expensesOf,
  filterEntries,
  groupEntries,
  incomeOf,
  rangeBefore,
  reachesBack,
  runningCosts,
  sumOf,
  within,
  type FinanceData,
  type FinanceEntry,
  type FinanceGroup,
  type GroupBy,
  type Range
} from '../../../main/finance/finance'
import { t } from '../../../main/i18n/translate'
import { localIsoDate } from '../../../main/utils/localDate'

const VIEW_LABELS: Record<View, string> = {
  overview: t('Übersicht'),
  expenses: t('Ausgaben'),
  income: t('Einnahmen'),
  jobs: TERMS.event.plural
}

/** A group's own name, or what it means to have none */
function nameOf(by: GroupBy, group: FinanceGroup, all: readonly FinanceEntry[]): string {
  if (by === 'month') return monthName(group.key)
  if (group.key === '') {
    if (by === 'kind') return t('Noch ohne Kostenart')
    if (by === 'project') return t('Ohne {{name}}', { name: TERMS.event.singular })
    return t('Ohne Namen')
  }
  if (by === 'kind') return KIND_LABELS[group.key as keyof typeof KIND_LABELS]
  // A group of the year before only has no entries of its own
  const entry =
    group.entries[0] ??
    all.find((other) =>
      by === 'partner' ? other.partnerKey === group.key : String(other.projectId) === group.key
    )
  return (by === 'partner' ? entry?.partner : entry?.project) ?? ''
}

export default function FinancePage() {
  const search = useSearch({ strict: false }) as FinanceSearch
  const navigate = useNavigate()
  // The booking office opens with its shows and fees as before
  const view = search.view ?? (currentEdition() === 'music' ? 'jobs' : 'overview')
  const update = (changes: Partial<FinanceSearch>): void =>
    void navigate({ to: '/reports', search: { ...search, view, ...changes }, replace: true })

  return (
    <div className="flex min-h-full w-full min-w-0 flex-col">
      <div className="sticky top-0 z-20 border-b bg-background px-6 py-3 lg:px-8">
        <Tabs
          value={view}
          // What the expenses are grouped by means nothing to the income
          onValueChange={(next) => update({ view: next as View, by: undefined })}
        >
          <TabsList aria-label={t('Bereiche der Auswertung')}>
            {(Object.keys(VIEW_LABELS) as View[]).map((name) => (
              <TabsTrigger key={name} value={name}>
                {VIEW_LABELS[name]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {view === 'jobs' ? <ReportPage /> : <Finance view={view} search={search} onChange={update} />}
    </div>
  )
}

function Finance({
  view,
  search,
  onChange
}: {
  view: Exclude<View, 'jobs'>
  search: FinanceSearch
  onChange: (changes: Partial<FinanceSearch>) => void
}) {
  // Invoices, receipts and bookings change on many other pages
  const query = trpcReact.finance.data.useQuery(undefined, { refetchOnMount: 'always' })
  if (query.isError)
    return <PageErrorState error={query.error} onRetry={() => void query.refetch()} />
  if (!query.data) return null

  const today = localIsoDate()
  const range = rangeOfSearch(search, today)
  const entries = filterEntries(query.data.entries, {
    partners: search.partners ?? [],
    projects: search.projects ?? [],
    kinds: search.kinds ?? []
  })
  const now = upToToday(entries, range, today)
  const compared = rangeBefore(range, today)
  const before = reachesBack(query.data.entries, compared) ? within(entries, compared) : []
  const period =
    search.period === 'custom'
      ? `${fullDay(range.from)} – ${fullDay(range.to)}`
      : PERIOD_LABELS[search.period ?? 'this_year']
  const shown = view === 'expenses' ? expensesOf(now) : view === 'income' ? incomeOf(now) : now

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-8 p-6 lg:p-8">
      <div>
        <ListPageHeader
          title={VIEW_LABELS[view] === t('Übersicht') ? t('Auswertung') : VIEW_LABELS[view]}
          description={`${fullDay(range.from)} – ${fullDay(range.to)}. ${t('Alle Beträge brutto, nach Rechnungs- und Belegdatum.')}`}
        >
          <ExportButton
            label={t('Einzelposten exportieren')}
            table={() => entryTable(`${VIEW_LABELS[view]} ${period}`, shown)}
          />
        </ListPageHeader>
        <FinanceFilterBar
          entries={query.data.entries}
          search={search}
          range={range}
          onChange={onChange}
        />
      </div>
      {query.data.entries.length === 0 ? (
        <p className="max-w-[60ch] text-muted-foreground">
          {t(
            'Noch keine Zahlen. Gestellte Rechnungen erscheinen als Einnahmen, Belege mit Datum und Betrag als Ausgaben.'
          )}
        </p>
      ) : view === 'overview' ? (
        <Overview
          entries={entries}
          now={now}
          before={before}
          range={range}
          today={today}
          filtered={Boolean(search.partners || search.projects || search.kinds)}
          data={query.data}
          onChange={onChange}
        />
      ) : (
        <Direction
          key={view}
          direction={view === 'expenses' ? 'out' : 'in'}
          entries={entries}
          now={shown}
          before={view === 'expenses' ? expensesOf(before) : incomeOf(before)}
          by={search.by ?? (view === 'expenses' ? 'kind' : 'partner')}
          period={period}
          today={today}
          onChange={onChange}
        />
      )}
      <NotCounted data={query.data} />
    </div>
  )
}

function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </div>
  )
}

/** Income, expenses and what was left, each next to the year before */
function Sums({ now, before }: { now: FinanceEntry[]; before: FinanceEntry[] }) {
  const income = sumOf(incomeOf(now))
  const expenses = sumOf(expensesOf(now))
  const incomeBefore = sumOf(incomeOf(before))
  const expensesBefore = sumOf(expensesOf(before))
  const left = income - expenses
  const row = (label: string, cents: number, beforeCents: number, change: string | null) => (
    <tr className="[&>*]:py-1.5">
      <th scope="row" className="pr-8 text-left font-normal text-muted-foreground">
        {label}
      </th>
      <td className={cn('pr-8 text-right text-xl font-semibold', cents < 0 && BAD_TEXT)}>
        {wholeEuros(cents)}
      </td>
      {before.length > 0 && (
        <td className="text-sm text-muted-foreground">
          {t('Vorjahr: {{amount}}', { amount: wholeEuros(beforeCents) })}
          {change && ` (${change})`}
        </td>
      )}
    </tr>
  )
  return (
    <table className="tabular-nums" data-testid="finance-sums">
      <tbody>
        {row(t('Einnahmen'), income, incomeBefore, changeText(income, incomeBefore))}
        {row(t('Ausgaben'), expenses, expensesBefore, changeText(expenses, expensesBefore))}
        {row(t('Übrig'), left, incomeBefore - expensesBefore, null)}
      </tbody>
    </table>
  )
}

function Overview({
  entries,
  now,
  before,
  range,
  today,
  filtered,
  data,
  onChange
}: {
  entries: FinanceEntry[]
  now: FinanceEntry[]
  before: FinanceEntry[]
  range: Range
  today: string
  filtered: boolean
  data: FinanceData
  onChange: (changes: Partial<FinanceSearch>) => void
}) {
  const top = (direction: 'in' | 'out') => {
    const by = direction === 'out' ? 'kind' : 'partner'
    const only = direction === 'out' ? expensesOf : incomeOf
    const groups = groupEntries(only(now), only(before), by).filter(({ cents }) => cents !== 0)
    return (
      <section className="min-w-0 space-y-3">
        <Heading
          title={direction === 'out' ? t('Wofür Geld ausgegeben wird') : t('Wer Geld bringt')}
        >
          <Button
            variant="ghost"
            onClick={() =>
              onChange({ view: direction === 'out' ? 'expenses' : 'income', by: undefined })
            }
          >
            {direction === 'out' ? t('Alle Ausgaben') : t('Alle Einnahmen')}
          </Button>
        </Heading>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('Nichts in diesem Zeitraum.')}</p>
        ) : (
          <GroupList
            groups={groups.slice(0, 6)}
            total={sumOf(only(now))}
            by={by}
            direction={direction}
            nameOf={(group) => nameOf(by, group, entries)}
          />
        )}
      </section>
    )
  }
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-12">
        <Sums now={now} before={before} />
        <MonthColumns months={byMonth(now, range)} />
      </div>
      <section aria-label={t('Hier lohnt ein Blick')} className="space-y-3">
        <Heading title={t('Hier lohnt ein Blick')} />
        <Hints
          entries={entries}
          now={now}
          before={before}
          range={range}
          today={today}
          // A booking without a receipt has neither project nor Kostenart
          withoutReceipt={filtered ? [] : data.withoutReceipt}
          onShow={onChange}
        />
      </section>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 2xl:grid-cols-2">
        {top('out')}
        {top('in')}
      </div>
    </>
  )
}

function Direction({
  direction,
  entries,
  now,
  before,
  by,
  period,
  today,
  onChange
}: {
  direction: 'in' | 'out'
  entries: FinanceEntry[]
  now: FinanceEntry[]
  before: FinanceEntry[]
  by: GroupBy
  period: string
  today: string
  onChange: (changes: Partial<FinanceSearch>) => void
}) {
  const groups = groupEntries(now, before, by)
  const total = sumOf(now)
  const change = changeText(total, sumOf(before))
  // Without bank statements no receipt is ever paid here: then the figure would say nothing
  const tracked = direction === 'in' || entries.some((e) => e.source === 'receipt' && e.paidDay)
  const open = tracked ? now.reduce((sum, { openCents }) => sum + openCents, 0) : 0
  const running = direction === 'out' ? runningCosts(expensesOf(entries), today) : []
  const byOptions: Array<{ value: GroupBy; label: string }> = [
    ...(direction === 'out' ? [{ value: 'kind' as const, label: t('Kostenart') }] : []),
    { value: 'partner', label: direction === 'out' ? t('Lieferant') : TERMS.band.singular },
    ...(entries.some(({ projectId }) => projectId !== null)
      ? [{ value: 'project' as const, label: TERMS.event.singular }]
      : []),
    { value: 'month', label: t('Monat') }
  ]
  const name = (group: FinanceGroup): string => nameOf(by, group, entries)
  const byLabel = byOptions.find(({ value }) => value === by)?.label ?? ''

  return (
    <>
      <p className="tabular-nums">
        <span className="text-xl font-semibold">{wholeEuros(total)}</span>
        <span className="ml-3 text-sm text-muted-foreground">
          {[
            change && t('{{change}} zum Vorjahr', { change }),
            open > 0 && t('davon noch nicht bezahlt: {{amount}}', { amount: wholeEuros(open) })
          ]
            .filter(Boolean)
            .join(', ')}
        </span>
      </p>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ChoiceButtons
            label={t('Aufteilen nach')}
            options={byOptions}
            value={by}
            onChange={(value) => onChange({ by: value })}
          />
          <ExportButton
            label={t('Tabelle exportieren')}
            table={() => ({
              name: `${direction === 'out' ? t('Ausgaben') : t('Einnahmen')} ${t('nach {{name}}', { name: byLabel })} ${period}`,
              columns: [
                { header: byLabel, kind: 'text' },
                { header: t('Betrag'), kind: 'money' },
                { header: t('Vorjahr'), kind: 'money' },
                { header: t('Noch offen'), kind: 'money' },
                { header: t('Anzahl'), kind: 'number' }
              ],
              rows: groups.map((group) => [
                name(group),
                group.cents / 100,
                group.beforeCents / 100,
                group.openCents / 100,
                group.entries.length
              ])
            })}
          />
        </div>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('Nichts in diesem Zeitraum.')}</p>
        ) : (
          <GroupList
            key={by}
            groups={groups}
            total={total}
            by={by}
            direction={direction}
            nameOf={name}
          />
        )}
      </section>
      {running.length > 0 && <RunningCosts costs={running} />}
    </>
  )
}

/** What the sums leave out, so nobody takes them for the whole */
function NotCounted({ data }: { data: FinanceData }) {
  const parts = [
    data.incomplete > 0 && t('{{count}} Belege ohne Datum oder Betrag', { count: data.incomplete }),
    data.otherCurrency > 0 &&
      t('{{count}} Posten in anderer Währung', { count: data.otherCurrency })
  ].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <p className="text-sm text-muted-foreground">
      {t('Nicht mitgezählt: {{parts}}.', { parts: parts.join(', ') })}
    </p>
  )
}

function entryTable(name: string, entries: readonly FinanceEntry[]): ExportTableInput {
  return {
    name,
    columns: [
      { header: t('Datum'), kind: 'date' },
      { header: t('Art'), kind: 'text' },
      { header: t('Kunde oder Lieferant'), kind: 'text' },
      { header: t('Kostenart'), kind: 'text' },
      { header: TERMS.event.singular, kind: 'text' },
      { header: t('Nummer'), kind: 'text' },
      { header: t('Netto'), kind: 'money' },
      { header: t('Brutto'), kind: 'money' },
      { header: t('Noch offen'), kind: 'money' },
      { header: t('Fällig am'), kind: 'date' },
      { header: t('Bezahlt am'), kind: 'date' }
    ],
    rows: entries.map((entry) => [
      entry.day,
      entry.direction === 'in' ? t('Einnahme') : t('Ausgabe'),
      entry.partner,
      entry.kind ? KIND_LABELS[entry.kind] : '',
      entry.project ?? '',
      entry.reference,
      entry.netCents === null ? null : entry.netCents / 100,
      entry.grossCents / 100,
      entry.openCents / 100,
      entry.dueDate,
      entry.paidDay
    ])
  }
}

function ExportButton({ label, table }: { label: string; table: () => ExportTableInput }) {
  const showResult = useExportToast()
  const exportTable = trpcReact.dataExport.exportTable.useMutation({
    onSuccess: showResult,
    onError: (error) => void toast.error(t('Export fehlgeschlagen'), { description: error.message })
  })
  return (
    <Button
      variant="outline"
      disabled={exportTable.isPending}
      onClick={() => exportTable.mutate(table())}
    >
      <Download aria-hidden className="h-4 w-4" />
      {label}
    </Button>
  )
}
