import { cn } from '@/lib/utils'
import { localIsoDate } from '@/lib/followUps'
import {
  forecastTasks,
  moneyNeeded,
  type MoneyMonth,
  type ProjectData
} from '../../../../main/construction/project'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { AGREED, aboutEuros, EXPECTED, wholeEuros } from './labels'

/** With more months, only the largest amount is written above its column */
const MAX_LABELS = 9

const monthLabel = (month: string, first: boolean): string =>
  new Date(`${month}-15T12:00:00`).toLocaleDateString(uiLocale(), {
    month: 'short',
    ...(first || month.endsWith('-01') ? { year: '2-digit' } : {})
  })

/**
 * When the rest of the costs will be asked for, month by month: costs and schedule together. A
 * delay moves the columns.
 */
export function MoneyPlan({ data }: { data: ProjectData }) {
  const today = localIsoDate()
  const forecasts = forecastTasks(data.tasks, today)
  const { months, undatedCents } = moneyNeeded(data.costs, data.tasks, forecasts, today)
  if (months.length === 0 && undatedCents === 0) return null
  const sum = (month: MoneyMonth): number => month.openCents + month.expectedCents
  const most = Math.max(...months.map(sum), 1)

  return (
    <section aria-labelledby="cost-months" className="space-y-3">
      <div>
        <h2 id="cost-months" className="text-lg font-semibold">
          {t('Wann noch Geld gebraucht wird')}
        </h2>
        <p className="max-w-[70ch] text-sm text-muted-foreground">
          {t(
            'Was noch nicht abgerechnet ist, verteilt auf die Tage, an denen laut Terminplan gearbeitet wird. Nebenkosten laufen über das ganze Projekt.'
          )}
        </p>
      </div>
      {months.length > 0 && (
        <div className="overflow-x-auto">
          <ol className="flex h-48 max-w-5xl gap-2" data-testid="money-months">
            {months.map((month, index) => {
              const total = sum(month)
              const words = [
                month.openCents > 0 &&
                  `${t('Beauftragt, noch offen')}: ${aboutEuros(month.openCents)}`,
                month.expectedCents > 0 &&
                  `${t('Noch nicht vergeben')}: ${aboutEuros(month.expectedCents)}`
              ].filter(Boolean)
              const labelled = total > 0 && (months.length <= MAX_LABELS || total === most)
              return (
                <li
                  key={month.month}
                  title={words.join('\n')}
                  className="flex min-w-10 flex-1 flex-col text-center text-xs"
                >
                  <span className="flex min-h-0 flex-1 flex-col justify-end border-b">
                    <span
                      className={cn('whitespace-nowrap pb-1 tabular-nums', !labelled && 'sr-only')}
                    >
                      {aboutEuros(total)}
                    </span>
                    <span
                      aria-hidden
                      className="mx-auto flex w-full max-w-14 flex-col gap-0.5"
                      style={{ height: `${(total / most) * 82}%` }}
                    >
                      {month.expectedCents > 0 && (
                        <span
                          className={cn('min-h-0.5 rounded-t', EXPECTED)}
                          style={{ flex: `${month.expectedCents} 0 0` }}
                        />
                      )}
                      {month.openCents > 0 && (
                        <span
                          className={cn(
                            'min-h-0.5',
                            AGREED,
                            month.expectedCents === 0 && 'rounded-t'
                          )}
                          style={{ flex: `${month.openCents} 0 0` }}
                        />
                      )}
                    </span>
                  </span>
                  <span className="whitespace-nowrap pt-1.5 text-muted-foreground">
                    {monthLabel(month.month, index === 0)}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}
      {undatedCents > 0 && (
        <p className="max-w-[70ch] text-sm text-muted-foreground">
          {t(
            'Ohne Termin: {{amount}}. Tragen Sie bei diesen Positionen einen Auftragnehmer oder eine Bauphase ein, die im Terminplan vorkommt.',
            { amount: wholeEuros(undatedCents) }
          )}
        </p>
      )}
    </section>
  )
}
