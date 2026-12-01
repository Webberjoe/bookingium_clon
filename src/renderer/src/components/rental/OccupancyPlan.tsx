import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { addDaysIso } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { planLanes } from './occupancyLanes'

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
  title = t('Belegung')
}: {
  /** A click on a free night of a unit: a new booking from that day */
  onPickDay?: (venueId: number, day: string) => void
  title?: string
} = {}) {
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
        <div className="min-w-[48rem] space-y-1 text-xs">
          <div className="grid grid-cols-[10rem_1fr] items-end">
            <span />
            <div className="grid" style={columns}>
              {days.map((day) => {
                const date = new Date(`${day}T12:00:00`)
                const weekend = date.getDay() === 0 || date.getDay() === 6
                return (
                  <span
                    key={day}
                    className={cn(
                      'text-center tabular-nums text-muted-foreground',
                      weekend && 'text-foreground',
                      day === today && 'font-semibold text-primary'
                    )}
                  >
                    {date.getDate()}
                  </span>
                )
              })}
            </div>
          </div>
          {(plan.data?.units ?? []).map((unit) => {
            const lanes = planLanes(
              (plan.data?.stays ?? []).filter((stay) => stay.venueId === unit.id)
            )
            return (
              <div key={unit.id} className="grid grid-cols-[10rem_1fr] items-center border-t py-1">
                <span className="truncate pr-3 text-sm">{unit.name}</span>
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
                        className="min-h-7 rounded-sm hover:bg-muted"
                      />
                    ))}
                  {lanes.map(({ stay, lane }) => {
                    const start = stay.arrival < first ? 0 : days.indexOf(stay.arrival)
                    const lastNight = addDaysIso(stay.departure, -1)
                    const end = lastNight > last ? days.length - 1 : days.indexOf(lastNight)
                    return (
                      <Link
                        key={stay.dealMemoId}
                        to="/events/$eventId"
                        params={{ eventId: String(stay.dealMemoId) }}
                        title={`${stay.name}${stay.persons ? ` · ${t('{{count}} Pers.', { count: stay.persons })}` : ''}`}
                        style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 1 }}
                        className={cn(
                          'relative z-10 truncate rounded-sm px-1.5 py-1 transition-colors',
                          lane === 0
                            ? 'bg-primary/15 hover:bg-primary/25'
                            : 'bg-amber-500/25 text-amber-900 hover:bg-amber-500/35 dark:text-amber-200',
                          stay.status === 'pending' && 'border border-dashed border-primary/40'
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
    </Card>
  )
}
