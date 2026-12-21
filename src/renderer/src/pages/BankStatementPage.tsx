import { useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Check, EyeOff, Link2, Undo2, X } from 'lucide-react'
import {
  LIST_CHUNK_SIZE,
  infiniteListOptions,
  listRows,
  listTotal,
  useListSearch
} from '@/hooks/useListQuery'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatShortDate } from '@/lib/utils'
import { formatMoney } from '@/lib/invoiceLabels'
import { DataTable } from '@/components/data-table'
import { ListPageHeader } from '@/components/ListPageHeader'
import { MonthFilter } from '@/components/MonthFilter'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { AssignDialog } from '@/components/bank-statements/AssignDialog'
import { paymentItemLabel } from '@/components/bank-statements/paymentItemLabel'
import { CsvMappingDialog } from '@/components/bank-statements/CsvMappingDialog'
import { fromCents } from '../../../main/einvoice/amounts'
import type {
  BankTransactionDto,
  CsvMappingInput
} from '../../../main/api/schemas/bank_statement.schema'
import { t } from '../../../main/i18n/translate'

/** Bank statements (Kontoauszüge): imported bookings and the invoices and receipts they pay */
export default function BankStatementPage() {
  const utils = trpcReact.useUtils()
  const [search, setSearch] = useListSearch('bankStatements')
  const [all, setAll] = useState(false)
  const [month, setMonth] = useState('')
  const [assigning, setAssigning] = useState<BankTransactionDto | null>(null)
  const [mapping, setMapping] = useState<{ path: string; headers: string[] } | null>(null)

  const bookings = trpcReact.bankStatement.list.useInfiniteQuery(
    {
      pageSize: LIST_CHUNK_SIZE,
      search: search || undefined,
      filter: all ? 'all' : 'open',
      month: month || undefined
    },
    infiniteListOptions
  )

  const changed = () => {
    void utils.bankStatement.invalidate()
    void utils.invoice.invalidate()
    void utils.receipt.invalidate()
    void utils.settlement.invalidate()
  }
  const failed = (title: string) => (error: { message: string }) =>
    toast.error(title, { description: error.message })

  const importFile = trpcReact.bankStatement.import.useMutation({
    onSuccess: (result, input) => {
      if (result.kind === 'mapping') {
        setMapping({ path: input.path, headers: result.headers })
        return
      }
      setMapping(null)
      changed()
      toast.success(t('Kontoauszug importiert'), {
        description: [
          t('{{added}} neue Buchungen, {{skipped}} schon vorhanden', {
            added: result.added,
            skipped: result.skipped
          }),
          result.linked > 0 &&
            t('{{count}} schon bezahlten Rechnungen zugeordnet', { count: result.linked }),
          result.ignored > 0 &&
            t('{{count}} ohne Bezug zu Rechnungen oder Belegen ausgeblendet', {
              count: result.ignored
            })
        ]
          .filter(Boolean)
          .join(' · ')
      })
    },
    onError: failed(t('Kontoauszug konnte nicht importiert werden'))
  })
  const allocate = trpcReact.bankStatement.allocate.useMutation({
    onSuccess: changed,
    onError: failed(t('Buchung konnte nicht zugeordnet werden'))
  })
  const removeAllocation = trpcReact.bankStatement.removeAllocation.useMutation({
    onSuccess: changed,
    onError: failed(t('Zuordnung konnte nicht entfernt werden'))
  })
  const setIgnored = trpcReact.bankStatement.setIgnored.useMutation({
    onSuccess: changed,
    onError: failed(t('Buchung konnte nicht geändert werden'))
  })
  const acceptSure = trpcReact.bankStatement.acceptSure.useMutation({
    onSuccess: (count) => {
      changed()
      toast.success(t('{{count}} Buchungen zugeordnet', { count }))
    },
    onError: failed(t('Vorschläge konnten nicht übernommen werden'))
  })

  const pickFile = async () => {
    const path = await window.api.pickBankStatementFile()
    if (path) importFile.mutate({ path })
  }
  const importWithMapping = (columns: CsvMappingInput) => {
    if (mapping) importFile.mutate({ path: mapping.path, mapping: columns })
  }

  const columns: ColumnDef<BankTransactionDto>[] = [
    {
      id: 'bookingDate',
      header: t('Datum'),
      enableSorting: false,
      cell: ({ row }) => formatShortDate(row.original.bookingDate)
    },
    {
      id: 'counterparty',
      header: t('Gegenseite'),
      enableSorting: false,
      cell: ({ row }) => (
        <div className="max-w-56">
          <div className="truncate">{row.original.counterpartyName || '–'}</div>
          <div className="truncate text-xs text-muted-foreground">
            {row.original.counterpartyIban}
          </div>
        </div>
      )
    },
    {
      id: 'purpose',
      header: t('Verwendungszweck'),
      enableSorting: false,
      cell: ({ row }) => (
        <div className="max-w-80 truncate" title={row.original.purpose}>
          {row.original.purpose}
        </div>
      )
    },
    {
      id: 'amount',
      header: t('Betrag'),
      enableSorting: false,
      cell: ({ row }) => (
        <span
          className={
            row.original.amountCents > 0 ? 'text-emerald-700 dark:text-emerald-400' : undefined
          }
        >
          {formatMoney(fromCents(row.original.amountCents), row.original.currency)}
        </span>
      )
    },
    {
      id: 'assignment',
      header: t('Zuordnung'),
      enableSorting: false,
      cell: ({ row }) => {
        const booking = row.original
        const best = booking.suggestions[0]
        return (
          <div className="flex max-w-md flex-wrap items-center gap-1.5">
            {booking.allocations.map((allocation) => (
              <Badge key={allocation.id} variant="secondary" className="gap-1">
                {paymentItemLabel(allocation)}
                {allocation.amountCents !== Math.abs(booking.amountCents) &&
                  ` (${formatMoney(fromCents(allocation.amountCents), booking.currency)})`}
                <button
                  type="button"
                  aria-label={t('Zuordnung entfernen')}
                  className="rounded hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeAllocation.mutate({ id: allocation.id })
                  }}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            {booking.ignored ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIgnored.mutate({ id: booking.id, ignored: false })}
              >
                <Undo2 className="h-4 w-4" />
                {t('Ignoriert – zurücknehmen')}
              </Button>
            ) : (
              booking.unassignedCents > 0 && (
                <>
                  {best && (
                    <Button
                      size="sm"
                      variant={best.sure ? 'default' : 'outline'}
                      title={best.sure ? t('Sicherer Treffer') : t('Möglicher Treffer')}
                      onClick={() =>
                        allocate.mutate({
                          transactionId: booking.id,
                          target: { kind: best.kind, id: best.id }
                        })
                      }
                    >
                      <Check className="h-4 w-4" />
                      {paymentItemLabel(best)}
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setAssigning(booking)}>
                    <Link2 className="h-4 w-4" />
                    {t('Zuordnen…')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title={t(
                      'Braucht keine Rechnung und keinen Beleg (Gebühren, Gehälter, Umbuchungen)'
                    )}
                    onClick={() => setIgnored.mutate({ id: booking.id, ignored: true })}
                  >
                    <EyeOff className="h-4 w-4" />
                    {t('Ignorieren')}
                  </Button>
                </>
              )
            )}
          </div>
        )
      }
    }
  ]

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col p-6">
      <ListPageHeader
        title={t('Kontoauszüge')}
        description={t(
          'Zahlungseingänge den Rechnungen, Abbuchungen den Belegen zuordnen. CAMT (XML oder ZIP) oder CSV deiner Bank oder das PDF „Bank Kontoumsätze“ aus DATEV importieren.'
        )}
      >
        <MonthFilter value={month} onChange={setMonth} />
        <div className="flex items-center gap-2">
          <Switch id="bank-statements-all" checked={all} onCheckedChange={setAll} />
          <Label htmlFor="bank-statements-all">{t('Auch zugeordnete und ignorierte')}</Label>
        </div>
      </ListPageHeader>

      <DataTable
        columns={columns}
        data={listRows(bookings.data)}
        // Branchenprofil (clone): not „Buchungen“, which the editions read as their jobs/bookings
        itemLabel={{ singular: t('Kontoumsatz'), plural: t('Kontoumsätze') }}
        hasMore={bookings.hasNextPage ?? false}
        isLoadingMore={bookings.isFetchingNextPage}
        onLoadMore={() => void bookings.fetchNextPage()}
        filtered={Boolean(search) || Boolean(month)}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('Buchungen filtern…')}
        isLoading={bookings.isLoading}
        error={bookings.error}
        onRetry={() => void bookings.refetch()}
        total={listTotal(bookings.data)}
        actionButton={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={acceptSure.isPending}
              onClick={() => acceptSure.mutate()}
            >
              <Check className="h-4 w-4" />
              {t('Sichere Treffer übernehmen')}
            </Button>
            <Button disabled={importFile.isPending} onClick={() => void pickFile()}>
              {t('Kontoauszug importieren')}
            </Button>
          </div>
        }
      />

      {assigning && <AssignDialog transaction={assigning} onClose={() => setAssigning(null)} />}
      {mapping && (
        <CsvMappingDialog
          headers={mapping.headers}
          onSubmit={importWithMapping}
          onClose={() => setMapping(null)}
        />
      )}
    </div>
  )
}
