import { formatMoney } from '@/lib/invoiceLabels'
import { CHANNEL_LABELS } from './stayForm'
import {
  COMMISSION_CHANNELS,
  transferCents,
  type RentalChannel
} from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')

/**
 * Branchenprofil (clone), rental edition: what a stay costs as a confirmation lists it - unit,
 * pets, Kurbeitrag, total - and for a portal's booking who the guest pays which part.
 */
export function CostBreakdown({
  channel,
  grossCents,
  petFeeCents,
  taxCents
}: {
  channel: RentalChannel
  grossCents: number
  petFeeCents: number | null
  taxCents: number | null
}) {
  const transfer = transferCents(channel, { grossCents, petFeeCents, taxCents })
  const lodging = grossCents - (petFeeCents ?? 0)
  const row = 'flex justify-between gap-6'
  return (
    <dl className="max-w-sm space-y-1 text-sm tabular-nums" data-testid="cost-breakdown">
      <div className={row}>
        <dt>{t('Unterkunft')}</dt>
        <dd>{money(lodging)}</dd>
      </div>
      {petFeeCents ? (
        <div className={row}>
          <dt>{t('Aufpreis Haustier')}</dt>
          <dd>{money(petFeeCents)}</dd>
        </div>
      ) : null}
      <div className={row}>
        <dt>{t('Kurbeitrag')}</dt>
        <dd className={taxCents === null ? 'text-muted-foreground' : undefined}>
          {taxCents === null ? t('nicht eingetragen') : money(taxCents)}
        </dd>
      </div>
      <div className={`${row} border-t pt-1 text-base font-semibold`}>
        <dt>{t('Gesamt')}</dt>
        <dd>{money(grossCents + (taxCents ?? 0))}</dd>
      </div>
      {COMMISSION_CHANNELS.includes(channel) && transfer > 0 && (
        <>
          <div className={`${row} text-muted-foreground`}>
            <dt>{t('davon über {{channel}}', { channel: CHANNEL_LABELS[channel] })}</dt>
            <dd>{money(lodging)}</dd>
          </div>
          <div className={`${row} text-muted-foreground`}>
            <dt>{t('davon überweist der Gast an Sie')}</dt>
            <dd>{money(transfer)}</dd>
          </div>
        </>
      )}
    </dl>
  )
}
