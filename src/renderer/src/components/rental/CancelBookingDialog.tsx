import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { t } from '../../../../main/i18n/translate'
import { centsOf } from './bookingForm'

/**
 * Branchenprofil (clone), rental edition: cancels a booking - the fee is asked here, and what
 * the host still has to do by hand (money back, invoice) is named before it happens.
 */
export function CancelBookingDialog({
  dealMemoId,
  open,
  paid,
  invoiced,
  onClose
}: {
  dealMemoId: number
  open: boolean
  /** The guest's payment is ticked as received */
  paid: boolean
  /** An issued invoice bills the stay */
  invoiced: boolean
  onClose: () => void
}) {
  const utils = trpcReact.useUtils()
  const [fee, setFee] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const cancel = trpcReact.rental.cancelBooking.useMutation({
    onSuccess: () => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      toast.success(t('Buchung storniert'))
      onClose()
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht gespeichert werden'), { description: error.message })
  })
  const submit = (): void => {
    const feeCents = centsOf(fee)
    if (feeCents === undefined)
      return setProblem(t('Bitte die Gebühr in Euro, z. B. 120 oder 120,50.'))
    setProblem(null)
    cancel.mutate({ dealMemoId, feeCents })
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('Buchung stornieren?')}</DialogTitle>
          <DialogDescription>
            {t(
              'Die Nächte werden wieder frei. Die Buchung bleibt mit dem Vermerk „Storniert“ erhalten.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cancel-fee">{t('Stornogebühr (€, inkl. MwSt.)')}</Label>
            <Input
              id="cancel-fee"
              inputMode="decimal"
              className="max-w-40"
              placeholder={t('keine')}
              value={fee}
              onChange={(event) => setFee(event.target.value)}
            />
          </div>
          {(paid || invoiced) && (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {invoiced && (
                <li>
                  {t(
                    'Für den Aufenthalt gibt es schon eine Rechnung: bitte danach in der Rechnung stornieren.'
                  )}
                </li>
              )}
              {paid && (
                <li>
                  {t(
                    'Die Zahlung ist als erhalten vermerkt: bitte zurückzahlen, was über die Gebühr hinausgeht.'
                  )}
                </li>
              )}
            </ul>
          )}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button variant="destructive" disabled={cancel.isPending} onClick={submit}>
            {t('Stornieren')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
