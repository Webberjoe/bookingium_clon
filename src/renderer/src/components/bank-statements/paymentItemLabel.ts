import type { PaymentItemDto } from '../../../../main/api/schemas/bank_statement.schema'
import { t } from '../../../../main/i18n/translate'

/** "Rechnung #2026013 · Muster Band" / "Beleg H-77 · Beispiel Hotel" */
export function paymentItemLabel(
  item: Pick<PaymentItemDto, 'kind' | 'reference' | 'partyName'>
): string {
  const what =
    item.kind === 'invoice'
      ? t('Rechnung {{number}}', { number: item.reference ? `#${item.reference}` : '' })
      : item.reference
        ? t('Beleg {{reference}}', { reference: item.reference })
        : t('Beleg')
  return item.partyName ? `${what.trim()} · ${item.partyName}` : what.trim()
}
