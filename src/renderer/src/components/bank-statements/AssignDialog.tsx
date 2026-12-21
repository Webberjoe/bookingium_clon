import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatMoney } from '@/lib/invoiceLabels'
import { parseAmountCents } from '../../../../main/payment/bankStatement'
import { fromCents } from '../../../../main/einvoice/amounts'
import type { BankTransactionDto } from '../../../../main/api/schemas/bank_statement.schema'
import { t } from '../../../../main/i18n/translate'
import { paymentItemLabel } from './paymentItemLabel'

/** Assigns (part of) a booking to an open invoice (money in) or receipt (money out) by hand */
export function AssignDialog({
  transaction,
  onClose
}: {
  transaction: BankTransactionDto
  onClose: () => void
}) {
  const utils = trpcReact.useUtils()
  const items = trpcReact.bankStatement.openItemsFor.useQuery({ id: transaction.id })
  const [target, setTarget] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const allocate = trpcReact.bankStatement.allocate.useMutation({
    onSuccess: () => {
      void utils.bankStatement.invalidate()
      void utils.invoice.invalidate()
      void utils.receipt.invalidate()
      onClose()
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht zugeordnet werden'), { description: error.message })
  })

  const options = (items.data ?? []).map((item) => ({
    value: `${item.kind}:${item.id}`,
    label: paymentItemLabel(item),
    hint: t('offen {{amount}}', { amount: formatMoney(fromCents(item.openCents), 'EUR') })
  }))
  const amountCents = amount.trim() ? parseAmountCents(amount) : undefined
  const submit = () => {
    if (!target) return
    const [kind, id] = target.split(':')
    allocate.mutate({
      transactionId: transaction.id,
      target: { kind: kind as 'invoice' | 'receipt', id: Number(id) },
      amountCents:
        amountCents === undefined || amountCents === null ? undefined : Math.abs(amountCents)
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {transaction.amountCents > 0 ? t('Rechnung zuordnen') : t('Beleg zuordnen')}
          </DialogTitle>
          <DialogDescription>
            {transaction.counterpartyName || transaction.counterpartyIban}{' '}
            {formatMoney(fromCents(transaction.amountCents), transaction.currency)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="assign-target">
              {transaction.amountCents > 0 ? t('Offene Rechnung') : t('Offener Beleg')}
            </Label>
            <SearchableSelect<string>
              id="assign-target"
              value={target}
              onChange={setTarget}
              options={options}
              emptyText={
                transaction.amountCents > 0 ? t('Keine offene Rechnung.') : t('Kein offener Beleg.')
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="assign-amount">{t('Betrag (leer = was passt)')}</Label>
            <Input
              id="assign-amount"
              value={amount}
              placeholder={formatMoney(
                fromCents(transaction.unassignedCents),
                transaction.currency
              )}
              onChange={(e) => setAmount(e.target.value)}
            />
            {amountCents === null && (
              <p className="text-sm text-destructive">{t('Kein gültiger Betrag')}</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button disabled={!target || amountCents === null || allocate.isPending} onClick={submit}>
            {t('Zuordnen')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
