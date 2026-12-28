import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { confirmDelete } from '@/lib/confirm'
import { formatMoney } from '@/lib/invoiceLabels'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import type { UnitReport } from '../../../../main/rental/RentalReportService'
import {
  RentalCostBasis,
  type RentalCost,
  type RentalCostInput
} from '../../../../main/rental/costs'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { Section } from './BookingSections'
import { centsOf } from './bookingForm'
import { profitOf, totalsOf } from './reportSums'

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')

const BASIS_LABELS: Record<RentalCostBasis, string> = {
  year: t('€ im Jahr'),
  month: t('€ im Monat'),
  bed: t('€ je Bett und Jahr'),
  stay: t('€ je Aufenthalt'),
  percent: t('% vom Umsatz')
}

const SUGGESTIONS: Array<{ label: string; basis: RentalCostBasis }> = [
  { label: t('Bettenpauschale'), basis: 'bed' },
  { label: t('Verwaltung (Provision)'), basis: 'percent' },
  { label: t('Webseitengebühr'), basis: 'year' }
]

type CostForm = { id: number | null; label: string; basis: RentalCostBasis; amount: string }

/** "12,5 % vom Umsatz" */
const basisText = (cost: RentalCost): string =>
  `${(cost.amount / 100).toLocaleString(uiLocale(), {
    minimumFractionDigits: cost.basis === 'percent' ? 0 : 2
  })} ${BASIS_LABELS[cost.basis]}`

/**
 * Branchenprofil (clone), rental edition: from the year's revenue to its Reingewinn - commission,
 * VAT and the costs the host enters per year (Bettenpauschale, Verwaltung, website …).
 */
export function CostSection({ year, units }: { year: number; units: UnitReport[] }) {
  const utils = trpcReact.useUtils()
  const [form, setForm] = useState<CostForm | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { data: stored } = trpcReact.rental.costs.useQuery(year)
  const { data: before } = trpcReact.rental.costs.useQuery(year - 1)
  const changed = {
    onSuccess: () => {
      void utils.rental.costs.invalidate()
      setForm(null)
    },
    onError: (error: { message: string }) =>
      void toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  }
  const save = trpcReact.rental.saveCost.useMutation(changed)
  const remove = trpcReact.rental.deleteCost.useMutation(changed)
  const copy = trpcReact.rental.copyCosts.useMutation(changed)
  if (!stored) return null

  const total = totalsOf(units)
  const { costs, profitCents } = profitOf(units, stored)
  const has = (label: string): boolean =>
    stored.some((cost) => cost.label.toLowerCase() === label.toLowerCase())
  const missing = SUGGESTIONS.filter(({ label }) => !has(label))
  const copyable = (before ?? []).filter((cost) => !has(cost.label))
  const withoutBeds = units.filter((unit) => unit.beds === null)

  const start = (next: CostForm): void => {
    setProblem(null)
    setForm(next)
  }
  const submit = (): void => {
    if (!form) return
    // Percent is typed and kept like an amount: 12,5 is 1250
    const amount = centsOf(form.amount)
    if (!form.label.trim()) return setProblem(t('Bitte eine Bezeichnung eintragen.'))
    if (amount === null || amount === undefined)
      return setProblem(t('Bitte eine Zahl eintragen, z. B. 12,50.'))
    if (form.basis === 'percent' && amount > 10_000)
      return setProblem(t('Mehr als 100 % vom Umsatz geht nicht.'))
    const input: RentalCostInput = { ...form, label: form.label.trim(), year, amount }
    save.mutate(input)
  }

  const line = (label: string, cents: number): React.ReactNode => (
    <tr>
      <td className="py-2 pr-3">{label}</td>
      <td />
      <td className="px-3 py-2 text-right tabular-nums">{money(cents)}</td>
      <td />
    </tr>
  )

  return (
    <Section
      title={t('Abgaben und Reingewinn')}
      action={
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => start({ id: null, label: '', basis: 'year', amount: '' })}
        >
          <Plus className="h-3.5 w-3.5" />
          {t('Abgabe eintragen')}
        </Button>
      }
    >
      <div className="space-y-4">
        <table className="w-full max-w-2xl text-sm" data-testid="profit">
          <tbody className="divide-y">
            {line(t('Umsatz'), total.revenueCents)}
            {total.feeCents > 0 && line(t('Stornogebühren'), total.feeCents)}
            {line(t('Provision der Portale'), -total.commissionCents)}
            {total.vatCents > 0 && line(t('Enthaltene MwSt.'), -total.vatCents)}
            {costs.map((cost) => (
              <tr key={cost.id}>
                <td className="py-2 pr-3">{cost.label}</td>
                <td className="text-muted-foreground">{basisText(cost)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{money(-cost.cents)}</td>
                <td className="w-20 whitespace-nowrap text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={t('{{name}} ändern', { name: cost.label })}
                    onClick={() =>
                      start({
                        id: cost.id,
                        label: cost.label,
                        basis: cost.basis,
                        amount: (cost.amount / 100).toFixed(2).replace('.', ',')
                      })
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={t('{{name}} löschen', { name: cost.label })}
                    onClick={() =>
                      void confirmDelete(t('„{{name}}“ löschen?', { name: cost.label })).then(
                        (ok) => ok && remove.mutate(cost.id)
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 text-base font-semibold">
            <tr>
              <td className="py-2 pr-3">{t('Reingewinn')}</td>
              <td />
              <td className="px-3 py-2 text-right tabular-nums">{money(profitCents)}</td>
              <td />
            </tr>
          </tfoot>
        </table>

        {total.withoutCommission > 0 && (
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
            {t(
              '{{count}} Portal-Aufenthalte ohne Provision: Der Reingewinn ist zu hoch. Der Prozentsatz steht bei der Unterkunft unter „Preise“.',
              { count: total.withoutCommission }
            )}
          </p>
        )}
        {withoutBeds.length > 0 && costs.some((cost) => cost.basis === 'bed') && (
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
            {t('Anzahl der Betten fehlt bei {{names}}: bitte bei der Unterkunft eintragen.', {
              names: withoutBeds.map((unit) => unit.unit).join(', ')
            })}
          </p>
        )}

        {form ? (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_8rem_14rem]">
              <div className="space-y-1.5">
                <Label htmlFor="cost-label">{t('Bezeichnung')}</Label>
                <Input
                  id="cost-label"
                  value={form.label}
                  onChange={(event) => setForm({ ...form, label: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cost-amount">{t('Höhe')}</Label>
                <Input
                  id="cost-amount"
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(event) => setForm({ ...form, amount: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('Berechnung')}</Label>
                <SearchableSelect
                  value={form.basis}
                  onChange={(basis) => basis && setForm({ ...form, basis })}
                  options={RentalCostBasis.options.map((basis) => ({
                    value: basis,
                    label: BASIS_LABELS[basis]
                  }))}
                />
              </div>
            </div>
            {problem && (
              <p role="alert" className="text-sm text-destructive">
                {problem}
              </p>
            )}
            <div className="flex gap-2">
              <Button size="sm" onClick={submit} disabled={save.isPending}>
                {t('Speichern')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setForm(null)}>
                {t('Abbrechen')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {copyable.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                disabled={copy.isPending}
                onClick={() => copy.mutate(year)}
              >
                {t('Aus {{year}} übernehmen', { year: year - 1 })}
              </Button>
            )}
            {missing.map(({ label, basis }) => (
              <Button
                key={label}
                variant="ghost"
                size="sm"
                onClick={() => start({ id: null, label, basis, amount: '' })}
              >
                + {label}
              </Button>
            ))}
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          {t(
            'Vor Einkommensteuer. Der Kurbeitrag ist nicht dabei, er geht an die Gemeinde. Abgaben gelten je Jahr, eine Änderung lässt frühere Jahre unverändert.'
          )}
        </p>
      </div>
    </Section>
  )
}
