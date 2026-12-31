import { euros, fullDay, wholeEuros } from '@/components/construction/labels'
import type { RunningCost } from '../../../../main/finance/finance'
import { t } from '../../../../main/i18n/translate'
import { RHYTHM_LABELS } from './labels'

/** Subscriptions, rent, insurance: found by their even distance, with what they cost in a year */
export function RunningCosts({ costs }: { costs: RunningCost[] }) {
  const total = costs.reduce((sum, { yearCents }) => sum + yearCents, 0)
  return (
    <section aria-label={t('Laufende Kosten')} className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{t('Laufende Kosten')}</h2>
        <p className="max-w-[70ch] text-sm text-muted-foreground">
          {t(
            'Kommt regelmäßig vom selben Lieferanten in ähnlicher Höhe, zusammen etwa {{amount}} im Jahr. Brauchen Sie noch alles davon?',
            { amount: wholeEuros(total) }
          )}
        </p>
      </div>
      <table className="w-full max-w-3xl text-[15px]">
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b [&>th]:py-2 [&>th]:font-normal">
            <th className="text-left">{t('Lieferant')}</th>
            <th className="text-right">{t('Betrag')}</th>
            <th className="text-right">{t('Aufs Jahr')}</th>
            <th className="text-right">{t('Zuletzt')}</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {costs.map((cost) => (
            <tr key={cost.partnerKey} className="border-b last:border-0 [&>td]:py-2">
              <td>{cost.partner}</td>
              <td className="text-right">
                {euros(cost.cents)}{' '}
                <span className="text-sm text-muted-foreground">{RHYTHM_LABELS[cost.every]}</span>
              </td>
              <td className="text-right">{wholeEuros(cost.yearCents)}</td>
              <td className="text-right text-sm text-muted-foreground">{fullDay(cost.lastDay)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
