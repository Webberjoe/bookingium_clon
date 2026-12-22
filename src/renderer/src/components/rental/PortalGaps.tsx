import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import type { RentalFeedDto } from '../../../../main/rental/availability'
import { t } from '../../../../main/i18n/translate'
import { BlockDialog } from './BlockDialog'
import type { BlockForm } from './blockForm'
import type { RentalBookingPrefill } from './RentalBookingDialog'
import { CHANNEL_LABELS } from './stayForm'
import { UnitName } from './UnitDot'

const DAY_MS = 24 * 60 * 60 * 1000

/** A portal's calendar that could not be read for a day: nights may be taken there unseen */
const isStale = (feed: RentalFeedDto, now: number): boolean =>
  feed.error !== '' && (!feed.fetchedAt || now - Date.parse(feed.fetchedAt) > DAY_MS)

/**
 * Branchenprofil (clone), rental edition: nights Booking.com, Airbnb and Co. report as taken
 * while nothing is entered here - to be entered as a booking or blocked, by the host. Nothing
 * when all agree.
 */
export function PortalGaps({ onBook }: { onBook: (prefill: RentalBookingPrefill) => void }) {
  const [block, setBlock] = useState<BlockForm | null>(null)
  const [now] = useState(() => Date.now())
  // Read in the background every half hour, so look again now and then
  const gaps = trpcReact.rental.portalGaps.useQuery(undefined, { refetchInterval: 60_000 }).data
  const feeds = trpcReact.rental.feeds.useQuery().data
  const units = trpcReact.rental.units.useQuery().data
  const nameOf = (id: number): string => units?.find((unit) => unit.id === id)?.name ?? ''
  const stale = (feeds ?? []).filter((feed) => isStale(feed, now))
  if (!gaps?.length && !stale.length) return null
  return (
    <section
      aria-labelledby="portal-gaps"
      className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5"
    >
      <h2 id="portal-gaps" className="flex items-center gap-2 text-lg font-semibold">
        <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden />
        {t('Auf den Portalen belegt, hier noch nicht eingetragen')}
      </h2>
      <ul className="space-y-2 text-[15px]">
        {(gaps ?? []).map((gap) => (
          <li
            key={`${gap.venueId}-${gap.channel}-${gap.from}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          >
            <span className="font-medium">
              <UnitName venueId={gap.venueId} name={nameOf(gap.venueId)} />
            </span>
            <span className="tabular-nums">
              {formatShortDate(gap.from)} – {formatShortDate(gap.until)}
            </span>
            <span className="text-muted-foreground">{CHANNEL_LABELS[gap.channel]}</span>
            <span className="ml-auto flex gap-2">
              <Button
                size="sm"
                onClick={() =>
                  onBook({
                    venueId: gap.venueId,
                    arrival: gap.from,
                    departure: gap.until,
                    channel: gap.channel
                  })
                }
              >
                {t('Buchung eintragen')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setBlock({ venueId: gap.venueId, from: gap.from, until: gap.until, reason: '' })
                }
              >
                {t('Als Sperrzeit')}
              </Button>
            </span>
          </li>
        ))}
        {stale.map((feed) => (
          <li key={feed.id}>
            {t(
              'Der Kalender von {{channel}} für {{unit}} ist nicht lesbar: {{error}} Bitte dort selbst nachsehen, ob etwas gebucht ist.',
              {
                channel: CHANNEL_LABELS[feed.channel],
                unit: nameOf(feed.venueId),
                error: feed.error
              }
            )}
          </li>
        ))}
      </ul>
      <BlockDialog start={block} onClose={() => setBlock(null)} />
    </section>
  )
}
