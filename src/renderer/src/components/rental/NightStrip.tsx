import { stayNights } from './stayDays'
import { uiLocale } from '../../../../main/i18n/translate'

const dayLabel = (day: string): string =>
  new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit'
  })

/**
 * Branchenprofil (clone), rental edition: a stay as its nights - arrival, one mark per night,
 * departure. The weekdays show at a glance whether it is a Saturday-to-Saturday week.
 */
export function NightStrip({ arrival, departure }: { arrival: string; departure: string }) {
  const nights = stayNights(arrival, departure)
  // shortcut: past three weeks the marks get too thin to count, one bar instead
  const marks = nights.length > 21 ? [arrival] : nights
  return (
    <div
      className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums"
      aria-hidden="true"
    >
      <span className="shrink-0">{dayLabel(arrival)}</span>
      <span className="flex h-1.5 w-full max-w-56 min-w-16 gap-0.5">
        {marks.map((night) => (
          <span key={night} className="h-full flex-1 rounded-sm bg-primary/70" />
        ))}
      </span>
      <span className="shrink-0">{dayLabel(departure)}</span>
    </div>
  )
}
