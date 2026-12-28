import { useState } from 'react'
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/rental/BookingSections'
import { UnitName } from '@/components/rental/UnitDot'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { formatMoney } from '@/lib/invoiceLabels'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { CostSection } from './CostSection'
import { taxByMonth, totalsOf } from './reportSums'

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')
const number = 'px-3 py-2 text-right tabular-nums'

const monthLabel = (month: string): string =>
  new Date(`${month}-15T12:00:00`).toLocaleDateString(uiLocale(), { month: 'long' })

/**
 * Branchenprofil (clone), rental edition: a year in numbers - per unit how many nights were
 * booked and what they brought, and the Kurbeitrag per month as the municipality asks for it.
 */
export function YearReport() {
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [unitId, setUnitId] = useState<number | null>(null)
  const { data } = trpcReact.rental.yearReport.useQuery(year)
  if (!data) return null
  const total = totalsOf(data.units)
  const months = taxByMonth(data.tax, unitId)
  const sum = taxByMonth(data.tax, unitId, true)[0]
  const occupancy = (nights: number, available: number): string =>
    available > 0 ? `${Math.round((nights / available) * 100)} %` : '–'

  const copyTax = async (): Promise<void> => {
    const head = [
      t('Monat'),
      t('Nächte Erwachsene'),
      t('Nächte Kinder'),
      t('Nächte frei'),
      t('Betrag')
    ]
    const lines = months.map((row) => [
      `${monthLabel(row.month)} ${year}`,
      row.adultNights,
      row.childNights,
      row.freeNights,
      (row.cents / 100).toLocaleString(uiLocale(), { minimumFractionDigits: 2, useGrouping: false })
    ])
    await navigator.clipboard.writeText([head, ...lines].map((row) => row.join('\t')).join('\n'))
    toast.success(t('Tabelle kopiert, zum Einfügen in Excel'))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label={t('Voriges Jahr')}
          onClick={() => setYear(year - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="w-16 text-center text-lg font-semibold tabular-nums">{year}</span>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('Nächstes Jahr')}
          onClick={() => setYear(year + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <Section title={t('Belegung und Umsatz')}>
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 text-left font-medium">{t('Unterkunft')}</th>
                  <th className={`${number} font-medium`}>{t('Aufenthalte')}</th>
                  <th className={`${number} font-medium`}>{t('Nächte')}</th>
                  <th className={`${number} font-medium`}>{t('Auslastung')}</th>
                  <th className={`${number} font-medium`}>{t('Umsatz')}</th>
                  <th className={`${number} font-medium`}>{t('Provision')}</th>
                  {total.feeCents > 0 && (
                    <th className={`${number} font-medium`}>{t('Stornogebühren')}</th>
                  )}
                  <th className={`${number} font-medium`}>{t('Bleibt')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.units.map((unit) => (
                  <tr key={unit.venueId}>
                    <td className="py-2 pr-3">
                      <UnitName venueId={unit.venueId} name={unit.unit} />
                    </td>
                    <td className={number}>{unit.stays}</td>
                    <td className={number}>{unit.nights}</td>
                    <td className={number}>{occupancy(unit.nights, unit.availableNights)}</td>
                    <td className={number}>{money(unit.revenueCents)}</td>
                    <td className={number}>{money(unit.commissionCents)}</td>
                    {total.feeCents > 0 && <td className={number}>{money(unit.feeCents)}</td>}
                    <td className={number}>
                      {money(unit.revenueCents - unit.commissionCents + unit.feeCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t font-semibold">
                <tr>
                  <td className="py-2 pr-3">{t('Gesamt')}</td>
                  <td className={number}>{total.stays}</td>
                  <td className={number}>{total.nights}</td>
                  <td className={number}>{occupancy(total.nights, total.availableNights)}</td>
                  <td className={number}>{money(total.revenueCents)}</td>
                  <td className={number}>{money(total.commissionCents)}</td>
                  {total.feeCents > 0 && <td className={number}>{money(total.feeCents)}</td>}
                  <td className={number}>
                    {money(total.revenueCents - total.commissionCents + total.feeCents)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {total.withoutPrice > 0 && (
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {t('{{count}} Aufenthalte ohne Preis: Der Umsatz ist nicht vollständig.', {
                count: total.withoutPrice
              })}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {t(
              'Fest gebuchte Aufenthalte. Beträge inkl. MwSt. und ohne Kurbeitrag, im Jahr der Abreise. Gesperrte Nächte zählen nicht zur Auslastung.'
            )}
          </p>
        </div>
      </Section>

      <CostSection year={year} units={data.units} />

      <Section
        title={t('Kurbeitrag je Monat')}
        action={
          months.length > 0 ? (
            <Button variant="outline" size="sm" className="gap-2" onClick={() => void copyTax()}>
              <Copy className="h-3.5 w-3.5" />
              {t('Für Excel kopieren')}
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-3">
          {data.tax.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t(
                'Nichts zu melden. Der Kurbeitrag je Nacht steht bei der Unterkunft unter „Preise“.'
              )}
            </p>
          ) : (
            <>
              <div className="max-w-xs">
                <SearchableSelect
                  value={unitId}
                  onChange={setUnitId}
                  options={data.units.map((unit) => ({ value: unit.venueId, label: unit.unit }))}
                  noneLabel={t('Alle Unterkünfte')}
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 text-left font-medium">{t('Monat')}</th>
                      <th className={`${number} font-medium`}>{t('Nächte Erwachsene')}</th>
                      <th className={`${number} font-medium`}>{t('Nächte Kinder')}</th>
                      <th className={`${number} font-medium`}>{t('Nächte frei')}</th>
                      <th className={`${number} font-medium`}>{t('Betrag')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {months.map((row) => (
                      <tr key={row.month}>
                        <td className="py-2 pr-3">{monthLabel(row.month)}</td>
                        <td className={number}>{row.adultNights}</td>
                        <td className={number}>{row.childNights}</td>
                        <td className={number}>{row.freeNights}</td>
                        <td className={number}>{money(row.cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                  {sum && (
                    <tfoot className="border-t font-semibold">
                      <tr>
                        <td className="py-2 pr-3">{t('Gesamt')}</td>
                        <td className={number}>{sum.adultNights}</td>
                        <td className={number}>{sum.childNights}</td>
                        <td className={number}>{sum.freeNights}</td>
                        <td className={number}>{money(sum.cents)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              <p className="text-sm text-muted-foreground">
                {t(
                  'Jede Nacht zählt in ihrem Monat, mit dem heute eingetragenen Kurbeitrag. Nach einer Änderung des Satzes bitte ältere Monate mit den Rechnungen vergleichen.'
                )}
              </p>
            </>
          )}
        </div>
      </Section>
    </div>
  )
}
