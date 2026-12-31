import { useId, useState } from 'react'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import {
  isFrom,
  type BuildInvoice,
  type Cost,
  type Party
} from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { signedCents, typedAmount } from './amounts'
import { EntryDialog, TextField } from './EntryDialog'
import { euros, fullDay } from './labels'
import { useAfterChange } from './useAfterChange'

/** Branchenprofil (clone), construction edition: a checked invoice of a cost line, with its Beleg */
export function InvoiceDialog({
  cost,
  invoice,
  party = null,
  receiptId: presetReceipt = null,
  onClose
}: {
  cost: Cost
  invoice: BuildInvoice | null
  /** The line's Auftragnehmer: their Belege come first */
  party?: Party | null
  /** A Beleg to start a new entry with */
  receiptId?: number | null
  onClose: () => void
}) {
  const [receiptId, setReceiptId] = useState(invoice?.receiptId ?? presetReceipt)
  const [typedDay, setDay] = useState(invoice?.day ?? null)
  const [typedNumber, setNumber] = useState(invoice?.number ?? null)
  const [net, setNet] = useState(typedAmount(invoice?.netCents ?? null))
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()
  const open = trpcReact.construction.openReceipts.useQuery().data ?? []
  const own = party ? open.filter((receipt) => isFrom(receipt, party)) : []
  const receipts = [...own, ...open.filter((receipt) => !own.includes(receipt))]
  const after = useAfterChange(onClose)
  const save = trpcReact.construction.saveInvoice.useMutation(after)
  const remove = trpcReact.construction.deleteInvoice.useMutation(after)
  const picked = receipts.find((receipt) => receipt.id === receiptId)

  // Day and number come from the Beleg until typed
  const day = typedDay ?? picked?.day ?? localIsoDate()
  const number = typedNumber ?? picked?.reference ?? ''
  const pick = (value: number | null): void => {
    setReceiptId(value)
    if (value === null) return
    setDay(null)
    setNumber(null)
  }
  const submit = (): void => {
    const netCents = signedCents(net)
    if (!netCents) return setProblem(t('Bitte den Nettobetrag in Euro eintragen.'))
    if (!day) return setProblem(t('Bitte das Rechnungsdatum eintragen.'))
    setProblem(null)
    save.mutate({ id: invoice?.id ?? null, costId: cost.id, receiptId, day, number, netCents })
  }

  return (
    <EntryDialog
      title={invoice ? t('Rechnung') : t('Rechnung eintragen')}
      description={cost.name}
      problem={problem}
      saving={save.isPending || remove.isPending}
      onSave={submit}
      onClose={onClose}
      onDelete={invoice ? () => remove.mutate(invoice.id) : undefined}
      deleteQuestion={t('Rechnung löschen? Der Beleg bleibt erhalten.')}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-receipt`}>{t('Beleg')}</Label>
        <SearchableSelect
          id={`${id}-receipt`}
          value={receiptId}
          onChange={pick}
          options={[
            // The one entered here is not among the open ones any more
            ...(invoice?.receiptId
              ? [{ value: invoice.receiptId, label: invoice.receiptName ?? invoice.number }]
              : []),
            ...receipts.map((receipt) => ({
              value: receipt.id,
              label: receipt.supplier || t('Beleg ohne Aussteller'),
              hint: [receipt.reference, receipt.day && fullDay(receipt.day)]
                .filter(Boolean)
                .join(', ')
            }))
          ]}
          emptyText={t('Kein Eingangsbeleg offen. Belege legen Sie unter „Belege“ ab.')}
          noneLabel={t('Ohne Beleg')}
          placeholder={t('Ohne Beleg')}
        />
        {picked?.grossCents != null && (
          <p className="text-xs text-muted-foreground">
            {t('Auf dem Beleg stehen {{amount}} brutto.', { amount: euros(picked.grossCents) })}
          </p>
        )}
      </div>
      <TextField
        label={t('Rechnungsnummer')}
        value={number}
        placeholder={t('z. B. 2. Abschlagsrechnung')}
        onChange={setNumber}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t('Rechnungsdatum')} type="date" value={day} onChange={setDay} />
        <TextField
          label={t('Betrag netto')}
          hint={t('Gutschriften mit Minus')}
          inputMode="decimal"
          className="tabular-nums"
          value={net}
          onChange={setNet}
        />
      </div>
    </EntryDialog>
  )
}
