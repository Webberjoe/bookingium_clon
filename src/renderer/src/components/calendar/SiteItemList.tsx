import { Link } from '@tanstack/react-router'
import type { CalendarEntry } from './gridWeeks'
import { cn } from '@/lib/utils'
import { BAD_TEXT } from '@/components/construction/labels'
import { EntryMark } from './EntryMark'

const LINK =
  'rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** Branchenprofil (clone), construction edition: the sites' tasks, milestones and to-dos of a day */
export function SiteItemList({ entries }: { entries: CalendarEntry[] }) {
  return (
    <ul className="space-y-2">
      {entries.map((entry) => (
        <li key={entry.key} className="flex items-baseline gap-2 text-sm">
          <EntryMark kind={entry.kind} />
          <span className="min-w-0">
            {typeof entry.open === 'object' ? (
              <Link
                to="/events/$eventId"
                params={{ eventId: String(entry.open.eventId) }}
                search={{ tab: entry.open.tab }}
                className={cn(LINK, entry.late && BAD_TEXT)}
              >
                {entry.title}
              </Link>
            ) : (
              <Link to="/notes" className={LINK}>
                {entry.title}
              </Link>
            )}
            {entry.detail && (
              <span className="block text-xs text-muted-foreground">{entry.detail}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
