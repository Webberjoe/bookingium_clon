import { Link } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import type { Upcoming as Item } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { BAD_TEXT, dayAndMonth, weekday } from './labels'

const KINDS: Record<Item['kind'], string> = {
  start: t('Beginnt'),
  end: t('Endet'),
  milestone: t('Meilenstein'),
  todo: t('Fällig')
}
const LINK =
  'rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** Start page: what begins, ends or is due on all sites in the next two weeks, day by day */
export function Upcoming() {
  const items = trpcReact.construction.upcoming.useQuery().data
  if (!items || items.length === 0) return null
  const days = [...new Set(items.map((item) => item.day))]
  return (
    <section aria-labelledby="upcoming" className="space-y-3">
      <h2 id="upcoming" className="text-lg font-semibold">
        {t('Die nächsten 14 Tage')}
      </h2>
      <ol className="divide-y rounded-xl border">
        {days.map((day) => (
          <li key={day} className="grid gap-2 px-4 py-3 sm:grid-cols-[11rem_1fr]">
            <span className="text-[15px]">
              <span className="font-medium">{weekday(day)}</span>{' '}
              <span className="text-muted-foreground">{dayAndMonth(day)}</span>
            </span>
            <ul className="space-y-1.5">
              {items
                .filter((item) => item.day === day)
                .map((item) => (
                  <li
                    key={item.key}
                    className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 text-[15px]"
                  >
                    <span className="text-muted-foreground">{KINDS[item.kind]}</span>
                    <span>
                      <ItemLink item={item} />
                      <span className="ml-3 text-sm text-muted-foreground">
                        {[item.projectName, item.partyName].filter(Boolean).join(', ')}
                      </span>
                      {item.late && (
                        <span
                          className={cn(
                            'ml-3 inline-flex items-center gap-1 text-sm font-medium',
                            BAD_TEXT
                          )}
                        >
                          <TriangleAlert aria-hidden className="h-3.5 w-3.5" />
                          {t('später als geplant')}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ItemLink({ item }: { item: Item }) {
  if (item.projectId === null) {
    return (
      <Link to="/notes" className={LINK}>
        {item.name}
      </Link>
    )
  }
  return (
    <Link
      to="/events/$eventId"
      params={{ eventId: String(item.projectId) }}
      search={{ tab: item.kind === 'todo' ? 'notes' : 'schedule' }}
      className={LINK}
    >
      {item.name}
    </Link>
  )
}
