import { Link } from '@tanstack/react-router'
import { AlertTriangle } from 'lucide-react'
import { conflictName } from './conflicts'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import { t } from '../../../../main/i18n/translate'

// Branchenprofil (clone), rental edition: the warnings of a stay - too many guests or pets for
// the unit, and other bookings of the same unit on the same nights.

/** Amber notice with one line per problem; nothing without problems */
export function StayWarning({ problems }: { problems: string[] }) {
  if (problems.length === 0) return null
  return (
    <div
      role="alert"
      className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300"
    >
      {problems.map((problem) => (
        <p key={problem} className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {problem}
        </p>
      ))}
    </div>
  )
}

/** Bookings of the same unit that share a night with arrival..departure */
export function ConflictNotice({
  venueId,
  arrival,
  departure,
  excludeId
}: {
  venueId: number
  arrival: string
  departure: string
  excludeId?: number
}) {
  const conflicts = trpcReact.rental.findConflicts.useQuery({
    venueId,
    arrival,
    departure,
    excludeId
  }).data
  if (!conflicts || conflicts.length === 0) return null
  return (
    <div
      role="alert"
      className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm"
    >
      <p className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {t('Die Unterkunft ist in dieser Zeit schon belegt')}
      </p>
      <ul className="space-y-0.5 pl-6">
        {conflicts.map((conflict) => (
          <li key={`${conflict.dealMemoId}-${conflict.arrival}`} className="tabular-nums">
            {conflict.dealMemoId === null ? (
              conflictName(conflict)
            ) : (
              <Link
                to="/events/$eventId"
                params={{ eventId: String(conflict.dealMemoId) }}
                className="hover:underline"
              >
                {conflict.name}
              </Link>
            )}{' '}
            <span className="text-muted-foreground">
              {formatShortDate(conflict.arrival)} – {formatShortDate(conflict.departure)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
