import { Badge } from '@/components/ui/badge'
import { formatMoney } from '@/lib/invoiceLabels'
import { fromCents } from '../../../main/einvoice/amounts'
import { paymentState } from '../../../main/payment/matchPayments'
import { t } from '../../../main/i18n/translate'

/**
 * How far an invoice or receipt is paid by the bank bookings assigned to it (Kontoauszüge).
 * Nothing shows while nothing is assigned: the invoice status says the rest.
 */
export function PaymentBadge({
  paidCents,
  totalCents,
  currency = 'EUR',
  paidLabel = t('Bezahlt')
}: {
  paidCents: number
  totalCents: number | null
  currency?: string
  paidLabel?: string
}) {
  const state = paymentState(paidCents, totalCents)
  if (state === 'open') return null
  if (state === 'paid') return <Badge variant="secondary">{paidLabel}</Badge>
  return (
    <Badge variant="outline">
      {t('Teilweise bezahlt: {{paid}} von {{total}}', {
        paid: formatMoney(fromCents(paidCents), currency),
        total: formatMoney(fromCents(Math.abs(totalCents ?? 0)), currency)
      })}
    </Badge>
  )
}
