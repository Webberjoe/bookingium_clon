import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { BAD_TEXT, euros, shortDay, wholeEuros } from '@/components/construction/labels'
import type {
  ExpenseKind,
  FinanceEntry,
  FinanceGroup,
  GroupBy
} from '../../../../main/finance/finance'
import { t } from '../../../../main/i18n/translate'
import { changeText, KIND_OPTIONS } from './labels'
import { EXPENSE, INCOME } from './MonthColumns'

const LINK =
  'rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const COLUMNS =
  'grid grid-cols-[1.25rem_minmax(8rem,1.2fr)_minmax(6rem,2fr)_7rem] items-center gap-x-3 @3xl:grid-cols-[1.25rem_minmax(12rem,1.2fr)_minmax(10rem,2fr)_7rem_3.5rem_8rem]'
const WIDE_ONLY = 'hidden @3xl:block'

/** Entries shown in an opened group before "Alle anzeigen" */
const FIRST = 12

/**
 * What a period's income or expenses are made of, largest first: this period as a bar, the same
 * days of the year before as a mark in it. A group opens to its invoices and receipts.
 */
export function GroupList({
  groups,
  total,
  by,
  direction,
  nameOf
}: {
  groups: FinanceGroup[]
  /** Of all groups, also those not listed */
  total: number
  by: GroupBy
  direction: 'in' | 'out'
  nameOf: (group: FinanceGroup) => string
}) {
  const [open, setOpen] = useState<string | null>(null)
  const most = Math.max(1, ...groups.flatMap(({ cents, beforeCents }) => [cents, beforeCents]))
  // The first year of use has none before it
  const compare = groups.some(({ beforeCents }) => beforeCents !== 0)
  const at = (cents: number): string => `${(Math.max(0, cents) / most) * 100}%`

  return (
    <div className="@container text-[15px]">
      <div className={cn(COLUMNS, 'border-b py-2 text-sm text-muted-foreground')}>
        <span className="col-start-2">{t('Name')}</span>
        <span className="flex items-center gap-2">
          {compare && (
            <>
              <span aria-hidden className="h-3.5 w-0.5 bg-foreground" />
              {t('Vorjahr')}
            </>
          )}
        </span>
        <span className="text-right">{t('Betrag')}</span>
        <span className={cn(WIDE_ONLY, 'text-right')}>{t('Anteil')}</span>
        <span className={cn(WIDE_ONLY, 'text-right')}>{compare && t('Zum Vorjahr')}</span>
      </div>
      <ul>
        {groups.map((group) => {
          const isOpen = open === group.key
          const change = changeText(group.cents, group.beforeCents)
          // Spending more is worth a look, earning less as well
          const worse =
            group.beforeCents > 0 &&
            (direction === 'out'
              ? group.cents > group.beforeCents * 1.2
              : group.cents < group.beforeCents * 0.8)
          return (
            <li key={group.key} className="border-b last:border-0">
              <button
                type="button"
                aria-expanded={isOpen}
                disabled={group.entries.length === 0}
                onClick={() => setOpen(isOpen ? null : group.key)}
                className={cn(
                  COLUMNS,
                  'w-full py-2.5 text-left transition-colors enabled:hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                )}
              >
                <ChevronRight
                  aria-hidden
                  className={cn(
                    'h-4 w-4 text-muted-foreground transition-transform',
                    isOpen && 'rotate-90',
                    group.entries.length === 0 && 'invisible'
                  )}
                />
                <span className="truncate">{nameOf(group)}</span>
                <span className="relative h-3">
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-y-0 left-0 rounded-r',
                      direction === 'in' ? INCOME : EXPENSE
                    )}
                    style={{ width: at(group.cents) }}
                  />
                  {group.beforeCents > 0 && (
                    <span
                      aria-hidden
                      className="absolute -inset-y-1 w-0.5 -translate-x-full bg-foreground ring-2 ring-background"
                      style={{ left: at(group.beforeCents) }}
                    />
                  )}
                </span>
                <span className="text-right tabular-nums">{wholeEuros(group.cents)}</span>
                <span
                  className={cn(WIDE_ONLY, 'text-right text-sm tabular-nums text-muted-foreground')}
                >
                  {total > 0 ? `${Math.round((group.cents / total) * 100)} %` : ''}
                </span>
                <span
                  className={cn(
                    WIDE_ONLY,
                    'text-right text-sm tabular-nums',
                    worse ? `font-medium ${BAD_TEXT}` : 'text-muted-foreground'
                  )}
                  title={t('Vorjahr: {{amount}}', { amount: wholeEuros(group.beforeCents) })}
                >
                  {compare && (change ?? t('neu'))}
                </span>
              </button>
              {isOpen && (
                <div className="space-y-4 pb-4 pl-8">
                  {direction === 'out' && by === 'kind' && group.key === '' && (
                    <Unsorted entries={group.entries} />
                  )}
                  {direction === 'out' && by === 'partner' && group.key !== '' && (
                    <PartnerKind entry={group.entries[0]} />
                  )}
                  <Entries entries={group.entries} showPartner={by !== 'partner'} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** "Everything of this supplier is …" */
function PartnerKind({ entry }: { entry: FinanceEntry }) {
  const utils = trpcReact.useUtils()
  const save = trpcReact.finance.setKind.useMutation({
    onSuccess: () => void utils.finance.invalidate(),
    onError: (error) =>
      void toast.error(t('Kostenart konnte nicht gespeichert werden'), {
        description: error.message
      })
  })
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span className="w-56 truncate">{entry.partner}</span>
      <div className="w-72">
        <SearchableSelect<ExpenseKind>
          aria-label={t('Kostenart für alles von {{name}}', { name: entry.partner })}
          value={entry.kind}
          onChange={(kind) =>
            save.mutate({
              receiptId: null,
              companyId: entry.partnerCompanyId,
              name: entry.partner,
              kind
            })
          }
          options={KIND_OPTIONS}
          noneLabel={t('Ohne Kostenart')}
          placeholder={t('Kostenart wählen')}
        />
      </div>
    </div>
  )
}

/** Suppliers nobody has given a Kostenart yet: one choice sorts all of theirs, future ones too */
function Unsorted({ entries }: { entries: FinanceEntry[] }) {
  const partners = new Map(
    entries.filter(({ partnerKey }) => partnerKey !== '').map((entry) => [entry.partnerKey, entry])
  )
  if (partners.size === 0) return null
  return (
    <div className="space-y-2">
      <p className="max-w-[70ch] text-sm text-muted-foreground">
        {t(
          'Wählen Sie je Lieferant eine Kostenart. Sie gilt für alles von ihm, auch für künftige Belege; ein einzelner Beleg kann abweichen.'
        )}
      </p>
      {[...partners.values()].map((entry) => (
        <PartnerKind key={entry.partnerKey} entry={entry} />
      ))}
    </div>
  )
}

function Entries({ entries, showPartner }: { entries: FinanceEntry[]; showPartner: boolean }) {
  const [all, setAll] = useState(false)
  const shown = all ? entries : entries.slice(0, FIRST)
  return (
    <div>
      <ul className="text-sm">
        {shown.map((entry) => (
          <li
            key={entry.key}
            className="grid grid-cols-[5rem_minmax(0,1fr)_7rem] gap-x-3 py-1 tabular-nums"
          >
            <span className="text-muted-foreground">{shortDay(entry.day)}</span>
            <span className="truncate">
              <EntryLink entry={entry}>
                {(showPartner && entry.partner) || entry.reference || t('Ohne Nummer')}
              </EntryLink>
              <span className="ml-2 text-muted-foreground">
                {[showPartner && entry.partner ? entry.reference : null, entry.project]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </span>
            <span className="text-right">{euros(entry.grossCents)}</span>
          </li>
        ))}
      </ul>
      {entries.length > FIRST && (
        <button
          type="button"
          className={cn(LINK, 'mt-1 text-sm text-muted-foreground')}
          onClick={() => setAll(!all)}
        >
          {all ? t('Weniger anzeigen') : t('Alle {{count}} anzeigen', { count: entries.length })}
        </button>
      )}
    </div>
  )
}

/** To where the entry comes from */
export function EntryLink({ entry, children }: { entry: FinanceEntry; children: React.ReactNode }) {
  if (entry.source === 'invoice') {
    return (
      <Link to="/invoices/$invoiceId" params={{ invoiceId: String(entry.id) }} className={LINK}>
        {children}
      </Link>
    )
  }
  if (entry.source === 'receipt') {
    return (
      <Link to="/receipts" search={{ open: entry.id }} className={LINK}>
        {children}
      </Link>
    )
  }
  return (
    <Link to="/bank-statements" className={LINK}>
      {children}
    </Link>
  )
}
