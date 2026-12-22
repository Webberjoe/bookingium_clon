import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { addDaysIso } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'
import type { Period, RentalBlock } from '../../../../main/rental/availability'
import { BlockDialog } from './BlockDialog'
import type { BlockForm } from './blockForm'
import type { RentalBookingPrefill } from './RentalBookingDialog'
import { CHANNEL_LABELS } from './stayForm'
import { planLanes } from './occupancyLanes'
import { UnitName } from './UnitDot'
import { unitTint, useUnitColor } from './unitColor'

/** Nights taken without a booking here: a blocked period or a portal's */
type PlanBar = { venueId: number; arrival: string; departure: string; label: string } & (
  | { kind: 'block'; block: RentalBlock }
  | { kind: 'portal'; prefill: RentalBookingPrefill }
)

const bar = (period: Period & { venueId: number }) => ({
  venueId: period.venueId,
  arrival: period.from,
  departure: period.until
})

const pad = (n: number): string => String(n).padStart(2, '0')

/** The month's days as ISO days */
function monthDays(year: number, month: number): string[] {
  const count = new Date(year, month + 1, 0).getDate()
  return Array.from({ length: count }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`)
}

/**
 * Branchenprofil (clone), rental edition: the Belegungsplan - one row per unit, one column per
 * night of the month, each booking a bar over its nights. Bookings that share a night of one
 * unit stack, the later one in amber: an overbooking shows at a glance.
 */
export function OccupancyPlan({
  onPickDay,
  onBook,
  title = t('Belegung')
}: {
  /** A click on nights a portal reports as taken: that booking, to be completed */
  onBook?: (prefill: RentalBookingPrefill) => void
  /** A click on a free night of a unit: a new booking from that day */
  onPickDay?: (venueId: number, day: string) => void
  title?: string
} = {}) {
  const colorOf = useUnitColor()
  const [block, setBlock] = useState<BlockForm | null>(null)
  const now = new Date()
  const [month, setMonth] = useState({ year: now.getFullYear(), month: now.getMonth() })
  const days = monthDays(month.year, month.month)
  const first = days[0]
  const last = days[days.length - 1]
  const plan = trpcReact.rental.occupancy.useQuery({ from: first, to: last })
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

  const shift = (by: number) =>
    setMonth(({ year, month: m }) => {
      const next = new Date(year, m + by, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  const monthTitle = new Date(month.year, month.month, 1).toLocaleDateString(uiLocale(), {
    month: 'long',
    year: 'numeric'
  })
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(1.25rem, 1fr))` }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label={t('Vormonat')} onClick={() => shift(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="w-36 text-center text-sm tabular-nums">{monthTitle}</span>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('Nächster Monat')}
            onClick={() => shift(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="relative min-w-[48rem] text-xs">
          {/* Weekends tinted and today marked, behind every row */}
          <div
            className="pointer-events-none absolute inset-y-0 left-40 right-0 grid"
            style={columns}
          >
            {days.map((day) => {
              const weekday = new Date(`${day}T12:00:00`).getDay()
              return (
                <span
                  key={day}
                  className={cn(
                    (weekday === 0 || weekday === 6) && 'bg-muted/60',
                    day === today && 'bg-primary/[0.07] ring-1 ring-inset ring-primary/30'
                  )}
                />
              )
            })}
          </div>
          <div className="relative grid grid-cols-[10rem_1fr] items-end pb-1">
            <span />
            <div className="grid" style={columns}>
              {days.map((day) => {
                const date = new Date(`${day}T12:00:00`)
                return (
                  <span
                    key={day}
                    className={cn(
                      'flex flex-col items-center leading-tight tabular-nums text-muted-foreground',
                      day === today && 'font-semibold text-foreground'
                    )}
                  >
                    <span className="text-[10px]">
                      {date.toLocaleDateString(uiLocale(), { weekday: 'narrow' })}
                    </span>
                    {date.getDate()}
                  </span>
                )
              })}
            </div>
          </div>
          {(plan.data?.units ?? []).map((unit) => {
            const lanes = planLanes(
              [
                ...(plan.data?.stays ?? []),
                ...(plan.data?.blocks ?? []).map(
                  (block): PlanBar => ({
                    ...bar(block),
                    kind: 'block',
                    block,
                    label: block.reason || t('Gesperrt')
                  })
                ),
                ...(plan.data?.portals ?? []).map(
                  (gap): PlanBar => ({
                    ...bar(gap),
                    kind: 'portal',
                    label: CHANNEL_LABELS[gap.channel],
                    prefill: {
                      venueId: gap.venueId,
                      arrival: gap.from,
                      departure: gap.until,
                      channel: gap.channel
                    }
                  })
                )
              ].filter((stay) => stay.venueId === unit.id)
            )
            return (
              <div
                key={unit.id}
                className="relative grid grid-cols-[10rem_1fr] items-center border-t py-1.5"
              >
                <span className="truncate pr-3 text-sm font-medium">
                  <UnitName venueId={unit.id} name={unit.name} />
                </span>
                <div className="grid gap-y-0.5" style={columns}>
                  {onPickDay &&
                    days.map((day, index) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => onPickDay(unit.id, day)}
                        title={t('Neue Buchung: {{unit}} ab {{date}}', {
                          unit: unit.name,
                          date: new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale())
                        })}
                        aria-label={t('Neue Buchung: {{unit}} ab {{date}}', {
                          unit: unit.name,
                          date: new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale())
                        })}
                        style={{
                          gridColumn: `${index + 1} / ${index + 2}`,
                          gridRow: `1 / span ${Math.max(1, ...lanes.map((item) => item.lane + 1))}`
                        }}
                        className="min-h-8 rounded-sm hover:bg-foreground/[0.06] focus-visible:outline-2 focus-visible:outline-ring"
                      />
                    ))}
                  {lanes.map(({ stay, lane }) => {
                    const start = stay.arrival < first ? 0 : days.indexOf(stay.arrival)
                    const lastNight = addDaysIso(stay.departure, -1)
                    const end = lastNight > last ? days.length - 1 : days.indexOf(lastNight)
                    const place = { gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1 }
                    if ('kind' in stay) {
                      const portal = stay.kind === 'portal'
                      return (
                        <button
                          key={`${stay.kind}-${stay.arrival}-${stay.label}`}
                          type="button"
                          style={place}
                          title={
                            portal
                              ? t('Belegt laut {{channel}}, hier noch nicht eingetragen', {
                                  channel: stay.label
                                })
                              : t('Sperrzeit ändern')
                          }
                          onClick={() =>
                            stay.kind === 'block' ? setBlock(stay.block) : onBook?.(stay.prefill)
                          }
                          className={cn(
                            'relative z-10 truncate rounded-md border px-2 py-1.5 text-left text-[13px] font-medium',
                            portal
                              ? 'border-dashed border-amber-500 bg-amber-500/15'
                              : 'bg-[repeating-linear-gradient(45deg,var(--muted),var(--muted)_6px,transparent_6px,transparent_10px)] text-muted-foreground'
                          )}
                        >
                          {stay.label}
                        </button>
                      )
                    }
                    return (
                      <Link
                        key={stay.dealMemoId}
                        to="/events/$eventId"
                        params={{ eventId: String(stay.dealMemoId) }}
                        title={`${stay.name}${stay.persons ? ` · ${t('{{count}} Pers.', { count: stay.persons })}` : ''}`}
                        style={{
                          ...place,
                          ...(lane === 0 ? unitTint(colorOf(unit.id), 26) : {})
                        }}
                        className={cn(
                          'relative z-10 truncate rounded-md border-l-4 px-2 py-1.5 text-[13px] font-medium hover:brightness-95',
                          lane > 0 &&
                            'border-amber-500 bg-amber-500/25 text-amber-900 dark:text-amber-200',
                          stay.status === 'pending' &&
                            'border-y border-r border-dashed border-y-current/30 border-r-current/30 italic'
                        )}
                      >
                        {stay.guestName ?? stay.name}
                      </Link>
                    )
                  })}
                  {lanes.length === 0 && !onPickDay && (
                    <span className="h-5" style={{ gridColumn: `1 / ${days.length + 1}` }} />
                  )}
                </div>
              </div>
            )
          })}
          {plan.data && plan.data.units.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">
              {t('Noch keine Unterkunft angelegt.')}
            </p>
          )}
        </div>
      </CardContent>
      <BlockDialog start={block} onClose={() => setBlock(null)} />
    </Card>
  )
}
