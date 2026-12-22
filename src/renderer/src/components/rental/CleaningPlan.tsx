import { Copy, SprayCan } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { UnitName } from '@/components/rental/UnitDot'
import { localIsoDate } from '@/lib/followUps'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import type { CleaningDto } from '../../../../main/rental/RentalReportService'
import { addDaysIso } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'
import { cleaningText, dayLabel, nextGuests } from './cleaning'

const DAYS = 14

/**
 * Branchenprofil (clone), rental edition: the Putzplan of the next two weeks - one block per day,
 * one line per unit, with the time left until the next guests. A day with a change of guests is
 * marked. Copied as text it goes to whoever cleans, without the guests' names.
 */
export function CleaningPlan() {
  const today = localIsoDate()
  const utils = trpcReact.useUtils()
  const plan = trpcReact.rental.cleaning.useQuery({ from: today, to: addDaysIso(today, DAYS) })
  const mark = trpcReact.rental.markCleaned.useMutation({
    onSettled: () => void utils.rental.cleaning.invalidate(),
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  const rows = plan.data ?? []
  const days = [...new Set(rows.map((row) => row.day))]
  const open = rows.filter((row) => !row.done)

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(cleaningText(open))
    toast.success(t('Putzplan kopiert'), {
      description: t('Zum Einfügen in WhatsApp oder eine E-Mail, ohne Namen der Gäste.')
    })
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {t('Abreisen der nächsten 14 Tage. Nicht abgehakte bleiben eine Woche stehen.')}
        </p>
        <Button
          variant="outline"
          className="gap-2"
          disabled={open.length === 0}
          onClick={() => void copy()}
        >
          <Copy className="h-4 w-4" />
          {t('Als Text kopieren')}
        </Button>
      </div>
      {plan.data && rows.length === 0 && (
        <p className="flex items-center gap-2 rounded-xl border p-6 text-muted-foreground">
          <SprayCan className="h-5 w-5" />
          {t('In den nächsten 14 Tagen reist niemand ab.')}
        </p>
      )}
      {days.map((day) => (
        <div key={day} className="rounded-xl border">
          <h2
            className={cn(
              'border-b px-4 py-2.5 font-semibold',
              day < today && 'text-amber-700 dark:text-amber-400'
            )}
          >
            {day === today ? t('Heute, {{day}}', { day: dayLabel(day) }) : dayLabel(day)}
          </h2>
          <ul className="divide-y">
            {rows
              .filter((row) => row.day === day)
              .map((row) => (
                <CleaningRow
                  key={row.dealMemoId}
                  row={row}
                  onTick={(done) => mark.mutate({ dealMemoId: row.dealMemoId, done })}
                />
              ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function CleaningRow({ row, onTick }: { row: CleaningDto; onTick: (done: boolean) => void }) {
  const sameDay = row.next?.arrival === row.day
  return (
    <li>
      <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-muted/60">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          checked={row.done}
          onChange={(event) => onTick(event.target.checked)}
        />
        <span className={cn('min-w-0 flex-1', row.done && 'text-muted-foreground line-through')}>
          <span className="block font-medium">
            <UnitName venueId={row.venueId} name={row.unit} />
          </span>
          <span
            className={cn(
              'block text-sm',
              sameDay && !row.done
                ? 'font-medium text-amber-700 dark:text-amber-400'
                : 'text-muted-foreground'
            )}
          >
            {nextGuests(row)}
          </span>
        </span>
        {row.checkOutUntil && (
          <span className="shrink-0 text-sm text-muted-foreground">
            {t('Abreise {{time}}', { time: row.checkOutUntil })}
          </span>
        )}
      </label>
    </li>
  )
}
