import { cn } from '@/lib/utils'
import { BAD_TEXT, wholeEuros } from '@/components/construction/labels'
import type { MonthSums } from '../../../../main/finance/finance'
import { t } from '../../../../main/i18n/translate'
import { monthName } from './labels'

export const INCOME = 'bg-[#338ced]'
export const EXPENSE = 'bg-foreground/35'

/** Income next to expenses, month by month on one scale, with what was left written below */
export function MonthColumns({ months }: { months: MonthSums[] }) {
  const most = Math.max(1, ...months.flatMap(({ inCents, outCents }) => [inCents, outCents]))
  const height = (cents: number): string => `${(Math.max(0, cents) / most) * 100}%`
  return (
    <div className="min-w-0 space-y-3">
      <ul className="flex gap-6 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span aria-hidden className={cn('h-2.5 w-2.5 rounded-sm', INCOME)} />
          {t('Einnahmen')}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className={cn('h-2.5 w-2.5 rounded-sm', EXPENSE)} />
          {t('Ausgaben')}
        </li>
      </ul>
      <div className="overflow-x-auto">
        <ol className="flex h-56 gap-1" data-testid="finance-months">
          {months.map(({ month, inCents, outCents }) => {
            const left = inCents - outCents
            return (
              <li
                key={month}
                className="flex min-w-14 flex-1 flex-col text-center text-xs"
                title={`${monthName(month)}\n${t('Einnahmen')}: ${wholeEuros(inCents)}\n${t('Ausgaben')}: ${wholeEuros(outCents)}`}
              >
                <span className="sr-only">
                  {t('Einnahmen')}: {wholeEuros(inCents)}, {t('Ausgaben')}: {wholeEuros(outCents)}
                </span>
                <span
                  aria-hidden
                  className="flex min-h-0 flex-1 items-end justify-center gap-0.5 border-b"
                >
                  <span
                    className={cn('w-4 rounded-t', INCOME)}
                    style={{ height: height(inCents) }}
                  />
                  <span
                    className={cn('w-4 rounded-t', EXPENSE)}
                    style={{ height: height(outCents) }}
                  />
                </span>
                <span className="whitespace-nowrap pt-1.5 text-muted-foreground">
                  {monthName(month, 'short')}
                </span>
                <span
                  className={cn(
                    'whitespace-nowrap tabular-nums',
                    left < 0 ? `font-medium ${BAD_TEXT}` : 'text-foreground'
                  )}
                >
                  {inCents === 0 && outCents === 0 ? '–' : wholeEuros(left)}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('Unter jedem Monat steht, was übrig blieb.')}
      </p>
    </div>
  )
}
