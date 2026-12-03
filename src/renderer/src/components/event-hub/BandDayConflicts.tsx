import { Link } from '@tanstack/react-router'
import { trpcReact } from '@/lib/trpc'
import { isIsoDate } from '@/components/event-wizard/wizardState'
import { statusText } from './constants'
import { t } from '../../../../main/i18n/translate'

/**
 * Warns of a double booking: the band's other events on the day and its Sperrtermine. Says
 * nothing while band or date are missing or the day is free.
 */
export function BandDayConflicts({
  bandId,
  date,
  excludeId
}: {
  bandId: number | null
  date: string
  excludeId?: number
}) {
  const ready = bandId !== null && isIsoDate(date)
  const query = trpcReact.dealMemo.bandDayConflicts.useQuery(
    { bandId: bandId ?? 0, date, excludeId },
    { enabled: ready }
  )
  if (!ready || !query.data) return null
  const { events, blocks } = query.data
  if (events.length === 0 && blocks.length === 0) return null
  return (
    <div role="status" className="space-y-1 text-sm text-amber-700 dark:text-amber-400">
      {events.length > 0 && (
        <p>
          {t('Die Band hat an diesem Tag schon:')}{' '}
          {events.map((event, index) => (
            <span key={event.id}>
              {index > 0 && '; '}
              <Link
                to="/events/$eventId"
                params={{ eventId: String(event.id) }}
                className="underline underline-offset-2"
              >
                {event.name}
              </Link>
              {event.venueName
                ? ` (${event.venueName}, ${statusText(event)})`
                : ` (${statusText(event)})`}
            </span>
          ))}
        </p>
      )}
      {blocks.length > 0 && (
        <p>
          {t('Sperrtermin der Band:')} {blocks.map((block) => block.title).join('; ')}
        </p>
      )}
    </div>
  )
}
