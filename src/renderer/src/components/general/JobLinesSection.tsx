import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { EditButton, Section } from '@/components/rental/BookingSections'
import { formatMoney } from '@/lib/invoiceLabels'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { INVOICE_UNITS, unitLabelOf } from '../../../../main/einvoice/codes'
import { jobLineCents, jobLinesTotal, type JobLine } from '../../../../main/rental/job'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { lineFormOf, lineOf, linesOf, type JobLineForm } from './jobLines'

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')

/**
 * Branchenprofil (clone), general edition: the lines of a job's offer. Offer, order confirmation
 * and invoice all take them from here, and the job's price is their sum - typed once, never
 * added up by hand.
 */
export function JobLinesSection({
  job,
  lines
}: {
  job: { id: number; name: string; guaranteeAmount: number | null }
  lines: JobLine[]
}) {
  const utils = trpcReact.useUtils()
  const [forms, setForms] = useState<JobLineForm[] | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const save = trpcReact.rental.setJobLines.useMutation({
    onSuccess: () => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      setForms(null)
      toast.success(t('Positionen gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Auftrag konnte nicht gespeichert werden'), { description: error.message })
  })

  const edit = (): void => {
    setProblem(null)
    // A price typed so far becomes the first line, so nothing is lost
    setForms(
      lines.length > 0
        ? lines.map(lineFormOf)
        : [
            job.guaranteeAmount === null
              ? { key: 0, description: '', quantity: '1', unit: 'hour', price: '' }
              : lineFormOf(
                  {
                    description: job.name,
                    quantity: 1,
                    unit: 'service',
                    unitPriceCents: Math.round(job.guaranteeAmount * 100)
                  },
                  0
                )
          ]
    )
  }

  if (forms) {
    const change = (key: number, next: Partial<JobLineForm>): void =>
      setForms(forms.map((form) => (form.key === key ? { ...form, ...next } : form)))
    const typed = forms.map(lineOf).filter((line): line is JobLine => !('error' in line))
    const submit = (): void => {
      const result = linesOf(forms)
      if ('error' in result) return setProblem(result.error)
      setProblem(null)
      save.mutate({ dealMemoId: job.id, lines: result })
    }
    return (
      <Section title={t('Positionen')}>
        <div className="space-y-4">
          <ul className="space-y-3">
            {forms.map((form, index) => {
              const line = lineOf(form)
              const label = (name: string): string =>
                t('Position {{number}}: {{name}}', { number: index + 1, name })
              return (
                <li key={form.key} className="space-y-2 rounded-md border p-3">
                  <div className="flex items-start gap-2">
                    <Textarea
                      rows={1}
                      className="min-h-9"
                      aria-label={label(t('Bezeichnung'))}
                      placeholder={t('z. B. Aufbau und Technik')}
                      value={form.description}
                      onChange={(event) => change(form.key, { description: event.target.value })}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={label(t('Entfernen'))}
                      onClick={() => setForms(forms.filter((item) => item.key !== form.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Input
                      className="w-20 text-right"
                      inputMode="decimal"
                      aria-label={label(t('Menge'))}
                      value={form.quantity}
                      onChange={(event) => change(form.key, { quantity: event.target.value })}
                    />
                    <Select
                      value={form.unit}
                      onValueChange={(unit) =>
                        change(form.key, { unit: unit as JobLineForm['unit'] })
                      }
                    >
                      <SelectTrigger className="w-36" aria-label={label(t('Einheit'))}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INVOICE_UNITS.map((unit) => (
                          <SelectItem key={unit.value} value={unit.value}>
                            {unit.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-muted-foreground">{t('zu je')}</span>
                    <Input
                      className="w-28 text-right"
                      inputMode="decimal"
                      aria-label={label(t('Einzelpreis'))}
                      value={form.price}
                      onChange={(event) => change(form.key, { price: event.target.value })}
                    />
                    <span className="text-muted-foreground">{t('€ netto')}</span>
                    <span className="ml-auto font-medium tabular-nums">
                      {'error' in line ? '–' : money(jobLineCents(line))}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() =>
                setForms([
                  ...forms,
                  {
                    key: Math.max(-1, ...forms.map((form) => form.key)) + 1,
                    description: '',
                    quantity: '1',
                    unit: 'hour',
                    price: ''
                  }
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              {t('Position hinzufügen')}
            </Button>
            <p className="font-semibold tabular-nums">
              {t('Summe netto: {{amount}}', { amount: money(jobLinesTotal(typed)) })}
            </p>
          </div>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <div className="flex gap-2">
            <Button disabled={save.isPending} onClick={submit}>
              {t('Speichern')}
            </Button>
            <Button variant="ghost" onClick={() => setForms(null)}>
              {t('Abbrechen')}
            </Button>
          </div>
        </div>
      </Section>
    )
  }

  return (
    <Section title={t('Positionen')} action={<EditButton onClick={edit} />}>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t(
            'Noch keine. Mit Positionen stehen Menge und Einzelpreis im Angebot und auf der Rechnung, die Summe rechnet Bookingium.'
          )}
        </p>
      ) : (
        <ul className="divide-y text-sm">
          {lines.map((line, index) => (
            <li key={index} className="flex items-start justify-between gap-4 py-2 first:pt-0">
              <span className="min-w-0">
                <span className="block whitespace-pre-line">{line.description}</span>
                <span className="block text-muted-foreground tabular-nums">
                  {line.quantity.toLocaleString(uiLocale(), { maximumFractionDigits: 3 })} ×{' '}
                  {money(line.unitPriceCents)} ({unitLabelOf(line.unit)})
                </span>
              </span>
              <span className="shrink-0 font-medium tabular-nums">{money(jobLineCents(line))}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
