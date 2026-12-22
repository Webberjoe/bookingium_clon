import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EInvoiceStatus } from '@/components/invoice/EInvoiceStatus'
import { confirmAction } from '@/lib/confirm'
import { formatMoney } from '@/lib/invoiceLabels'
import { trpcReact } from '@/lib/trpc'
import type { InvoiceDto } from '../../../../main/api/schemas/invoice.schema'
import { t } from '../../../../main/i18n/translate'
import { localIsoDate } from '../../../../main/utils/localDate'
import { quickIssueDates } from './invoiceFormState'

/**
 * Branchenprofil (clone): a draft on one screen for hosts and small businesses - who pays what
 * for which stay or job, and by when. Checked and issued here; anything else to change is in
 * the full form behind "Bearbeiten".
 */
export function InvoiceQuickIssue({
  invoice,
  onEdit,
  onIssue,
  isSubmitting
}: {
  invoice: InvoiceDto
  onEdit: () => void
  onIssue: (dates: { issueDate: string; dueDate: string }) => void
  isSubmitting: boolean
}) {
  const [dates, setDates] = useState(() => quickIssueDates(invoice, localIsoDate()))
  const check = trpcReact.invoice.eInvoiceCheck.useQuery(invoice.id).data
  const badDates = !dates.issueDate || !dates.dueDate || dates.dueDate < dates.issueDate
  const money = (amount: number): string => formatMoney(amount, invoice.currency)

  const issue = async (): Promise<void> => {
    if (
      await confirmAction({
        title: t('Rechnung jetzt stellen?'),
        description: t(
          'Sie erhält die nächste Rechnungsnummer und kann danach nicht mehr bearbeitet oder gelöscht werden.'
        ),
        confirmLabel: t('Rechnung stellen')
      })
    )
      onIssue(dates)
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">{t('Rechnungsempfänger')}</p>
        <p className="text-lg font-semibold">{invoice.recipientName}</p>
      </div>
      <table className="w-full text-[15px]">
        <tbody>
          {invoice.lineItems.map((line) => (
            <tr key={line.id} className="border-b align-top">
              <td className="py-2 pr-4">{line.description}</td>
              <td className="py-2 text-right tabular-nums">{money(line.lineNetAmount)}</td>
            </tr>
          ))}
          {invoice.subtotalTaxAmount !== 0 && (
            <tr className="text-muted-foreground">
              <td className="py-2 pr-4">{t('Steuerbetrag')}</td>
              <td className="py-2 text-right tabular-nums">{money(invoice.subtotalTaxAmount)}</td>
            </tr>
          )}
          <tr className="text-lg font-semibold">
            <td className="py-2 pr-4">{t('Gesamt brutto')}</td>
            <td className="py-2 text-right tabular-nums">{money(invoice.totalGrossAmount)}</td>
          </tr>
        </tbody>
      </table>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="quick-issue-date">{t('Rechnungsdatum')}</Label>
          <Input
            id="quick-issue-date"
            type="date"
            value={dates.issueDate}
            onChange={(event) => setDates({ ...dates, issueDate: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="quick-due-date">{t('Fälligkeitsdatum')}</Label>
          <Input
            id="quick-due-date"
            type="date"
            value={dates.dueDate}
            onChange={(event) => setDates({ ...dates, dueDate: event.target.value })}
          />
        </div>
      </div>
      {badDates && (
        <p className="text-sm text-destructive">
          {t('Die Rechnung kann nicht vor ihrem Datum fällig sein.')}
        </p>
      )}
      {check && <EInvoiceStatus check={check} />}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onEdit}>
          {t('Bearbeiten')}
        </Button>
        <Button disabled={isSubmitting || badDates} onClick={() => void issue()}>
          {t('Rechnung stellen')}
        </Button>
      </div>
    </div>
  )
}
