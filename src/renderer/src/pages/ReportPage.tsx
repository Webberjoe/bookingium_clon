import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { trpcReact } from '@/lib/trpc'
import { ListPageHeader } from '@/components/ListPageHeader'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { formatMoney } from '../../../main/invoice/money'
import type { YearReportDto } from '../../../main/api/schemas/report.schema'
import { t, uiLocale } from '../../../main/i18n/translate'

const euro = (value: number): string => formatMoney(value, 'EUR', uiLocale())

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Fees per month as bars, one series: the title names it, each bar has its tooltip */
function MonthChart({ months }: { months: YearReportDto['months'] }) {
  const max = Math.max(...months.map((month) => month.fees), 0)
  const monthName = (month: number) =>
    new Date(2000, month - 1, 1).toLocaleDateString(uiLocale(), { month: 'short' })
  return (
    <figure className="rounded-lg border bg-card p-4">
      <figcaption className="mb-4 font-medium">{t('Gagen pro Monat (netto)')}</figcaption>
      <div className="flex h-40 items-end gap-2 border-b border-border" role="list">
        {months.map((month) => {
          const label = t('{{month}}: {{fees}} aus {{count}} Shows', {
            month: monthName(month.month),
            fees: euro(month.fees),
            count: month.shows
          })
          return (
            <div
              key={month.month}
              role="listitem"
              aria-label={label}
              title={label}
              className="group flex h-full flex-1 items-end"
            >
              <div
                className="w-full rounded-t bg-primary/80 transition-colors group-hover:bg-primary"
                style={{ height: max > 0 ? `${(month.fees / max) * 100}%` : 0 }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-1 flex gap-2 text-center text-xs text-muted-foreground">
        {months.map((month) => (
          <span key={month.month} className="flex-1">
            {monthName(month.month)}
          </span>
        ))}
      </div>
    </figure>
  )
}

/** Auswertung: what a year brought, per band and month */
export default function ReportPage() {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const years = trpcReact.report.years.useQuery()
  const report = trpcReact.report.year.useQuery({ year })
  const choices = [...new Set([thisYear, ...(years.data ?? [])])].sort((a, b) => b - a)
  const data = report.data

  return (
    <div className="w-full space-y-6 p-6">
      <ListPageHeader
        title={t('Auswertung')}
        description={t(
          'Shows, Gagen und Rechnungen eines Jahres, je Band und Monat. Abgesagte Shows zählen nicht, Beträge netto in Euro.'
        )}
      >
        <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
          <SelectTrigger className="w-32" aria-label={t('Jahr')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {choices.map((choice) => (
              <SelectItem key={choice} value={String(choice)}>
                {choice}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ListPageHeader>

      {report.isError && <p className="text-destructive">{report.error.message}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatTile
              label={t('Shows')}
              value={data.shows.toLocaleString(uiLocale())}
              note={t('davon {{count}} bestätigt', { count: data.confirmed })}
            />
            <StatTile label={t('Gagen (netto)')} value={euro(data.fees)} />
            <StatTile label={t('Abgerechnet (netto)')} value={euro(data.invoiced)} />
            <StatTile label={t('Bezahlt')} value={euro(data.paid)} />
            <StatTile
              label={t('Offen')}
              value={euro(data.open)}
              note={
                data.otherCurrencyInvoices > 0
                  ? t('{{count}} Rechnungen in anderer Währung nicht mitgerechnet', {
                      count: data.otherCurrencyInvoices
                    })
                  : undefined
              }
            />
          </div>

          <MonthChart months={data.months} />

          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">{t('Band')}</th>
                  <th className="px-4 py-2 text-right font-medium">{t('Shows')}</th>
                  <th className="px-4 py-2 text-right font-medium">{t('Gagen (netto)')}</th>
                  <th className="px-4 py-2 text-right font-medium">{t('Abgerechnet (netto)')}</th>
                  <th className="px-4 py-2 text-right font-medium">{t('Bezahlt')}</th>
                </tr>
              </thead>
              <tbody>
                {data.bands.map((row) => (
                  <tr key={row.bandId ?? 'none'} className="border-t">
                    <td className="px-4 py-2">
                      {row.bandId === null ? (
                        <span className="text-muted-foreground">{t('Ohne Band')}</span>
                      ) : (
                        <Link
                          to="/band/$bandId"
                          params={{ bandId: String(row.bandId) }}
                          className="font-medium hover:underline"
                        >
                          {row.bandName}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {row.shows}
                      {row.confirmed !== row.shows && (
                        <span className="text-muted-foreground"> ({row.confirmed})</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{euro(row.fees)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{euro(row.invoiced)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{euro(row.paid)}</td>
                  </tr>
                ))}
                {data.bands.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      {t('In diesem Jahr gibt es noch keine Shows und Rechnungen.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {data.bands.some((row) => row.confirmed !== row.shows) && (
              <p className="border-t px-4 py-2 text-xs text-muted-foreground">
                {t('In Klammern: davon bestätigt.')}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
