import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, Circle, LogIn, LogOut, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OpenItemsCard } from '@/components/open-items/OpenItemsCard'
import { OccupancyPlan } from '@/components/rental/OccupancyPlan'
import { PortalGaps } from '@/components/rental/PortalGaps'
import { PortalLosses } from '@/components/rental/PortalLosses'
import { CHANNEL_LABELS } from '@/components/rental/stayForm'
import type { Period } from '../../../../main/rental/availability'
import { RefillBookings } from '@/components/rental/RefillBookings'
import { UnitName } from '@/components/rental/UnitDot'
import { unitTint, useUnitColor } from '@/components/rental/unitColor'
import {
  RentalBookingDialog,
  type RentalBookingPrefill
} from '@/components/rental/RentalBookingDialog'
import { trpcReact } from '@/lib/trpc'
import { localIsoDate } from '@/lib/followUps'
import { formatMoney } from '@/lib/invoiceLabels'
import { cn } from '@/lib/utils'
import { addDaysIso, type OccupancyStay, type RentalSetupState } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'

const HORIZON = 7

/** "Freitag, 4.12." */
function weekdayDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric'
  })
}

/** "Fr 4.12." */
function shortDay(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric'
  })
}

const guestOf = (stay: OccupancyStay): string => stay.guestName ?? stay.name

const persons = (stay: OccupancyStay): string =>
  stay.persons ? t('{{count}} Pers.', { count: stay.persons }) : ''

/**
 * Branchenprofil (clone), rental edition: the start page. "Heute im Haus" - one line per unit,
 * who is there, who comes, who leaves, how long it stays free - then the next days, the to-dos
 * and the month. The one button used most, "Neue Buchung", sits at the top.
 */
export default function RentalTodayPage() {
  const navigate = useNavigate()
  const today = localIsoDate()
  const [prefill, setPrefill] = useState<RentalBookingPrefill | null>(null)
  // From yesterday, so stays leaving today are in; 30 days ahead for the next arrival
  const plan = trpcReact.rental.occupancy.useQuery({
    from: addDaysIso(today, -1),
    to: addDaysIso(today, 30)
  }).data
  const stats = trpcReact.dashboard.getStats.useQuery().data
  const setup = trpcReact.rental.setupState.useQuery().data

  const stays = plan?.stays ?? []
  const unitName = new Map((plan?.units ?? []).map((unit) => [unit.id, unit.name]))
  const heading = new Date(`${today}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  })
  const days = Array.from({ length: HORIZON }, (_, i) => addDaysIso(today, i + 1))
  const moves = days
    .map((day) => ({
      day,
      arrivals: stays.filter((stay) => stay.arrival === day),
      departures: stays.filter((stay) => stay.departure === day)
    }))
    .filter((group) => group.arrivals.length + group.departures.length > 0)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[15px] text-muted-foreground">{t('Heute')}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
        </div>
        <Button size="lg" className="h-11 gap-2 px-5 text-[15px]" onClick={() => setPrefill({})}>
          <Plus className="h-4 w-4" />
          {t('Neue Buchung')}
        </Button>
      </header>

      {setup && <FirstSteps setup={setup} onBook={() => setPrefill({})} />}

      <RefillBookings />

      <PortalLosses />

      <PortalGaps onBook={setPrefill} />

      <section aria-labelledby="house-today" className="space-y-3">
        <h2 id="house-today" className="text-lg font-semibold">
          {t('Heute im Haus')}
        </h2>
        {plan && plan.units.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">
            {t('Noch keine Unterkunft angelegt.')}
          </p>
        ) : (
          <ul className="space-y-2">
            {(plan?.units ?? []).map((unit) => (
              <UnitToday
                key={unit.id}
                unit={unit}
                stays={stays.filter((stay) => stay.venueId === unit.id)}
                closed={[
                  ...(plan?.blocks ?? []).map((block) => ({
                    ...block,
                    label: block.reason
                      ? t('Sperrzeit: {{reason}}', { reason: block.reason })
                      : t('Sperrzeit')
                  })),
                  ...(plan?.portals ?? []).map((gap) => ({
                    ...gap,
                    label: t('Belegt laut {{channel}}', { channel: CHANNEL_LABELS[gap.channel] })
                  }))
                ].filter((period) => period.venueId === unit.id)}
                today={today}
                onBook={() => setPrefill({ venueId: unit.id, arrival: today })}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="next-days" className="space-y-3">
        <h2 id="next-days" className="text-lg font-semibold">
          {t('Die nächsten 7 Tage')}
        </h2>
        {moves.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">
            {t('Keine An- oder Abreisen in den nächsten 7 Tagen.')}
          </p>
        ) : (
          <ol className="divide-y rounded-xl border">
            {moves.map((group) => (
              <li key={group.day} className="grid gap-2 px-4 py-3 sm:grid-cols-[11rem_1fr]">
                <span className="text-[15px] font-medium">{weekdayDate(group.day)}</span>
                <ul className="space-y-1.5">
                  {group.departures.map((stay) => (
                    <MoveLine
                      key={`out-${stay.dealMemoId}`}
                      stay={stay}
                      unit={unitName.get(stay.venueId) ?? ''}
                      kind="out"
                    />
                  ))}
                  {group.arrivals.map((stay) => (
                    <MoveLine
                      key={`in-${stay.dealMemoId}`}
                      stay={stay}
                      unit={unitName.get(stay.venueId) ?? ''}
                      kind="in"
                    />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>

      <OpenItemsCard />

      {stats && stats.openInvoicesCount > 0 && (
        <p className="text-[15px]">
          <Link to="/invoices" className="underline-offset-4 hover:underline">
            {stats.openInvoicesCount === 1
              ? t('1 Rechnung ist noch nicht bezahlt ({{amount}}).', {
                  amount: formatMoney(stats.openInvoiceAmount, 'EUR')
                })
              : t('{{count}} Rechnungen sind noch nicht bezahlt ({{amount}}).', {
                  count: stats.openInvoicesCount,
                  amount: formatMoney(stats.openInvoiceAmount, 'EUR')
                })}
          </Link>
          {stats.overdueInvoicesCount > 0 && (
            <span className="ml-2 font-medium text-amber-700 dark:text-amber-400">
              {t('{{count}} davon überfällig', { count: stats.overdueInvoicesCount })}
            </span>
          )}
        </p>
      )}

      <OccupancyPlan
        onBook={setPrefill}
        title={t('Belegung')}
        onPickDay={(venueId, day) => setPrefill({ venueId, arrival: day })}
      />

      <RentalBookingDialog
        isOpen={prefill !== null}
        prefill={prefill ?? undefined}
        onClose={() => setPrefill(null)}
        onSuccess={(booking) =>
          void navigate({ to: '/events/$eventId', params: { eventId: String(booking.id) } })
        }
      />
    </div>
  )
}

/** One unit today: who leaves, who comes, who stays, or until when it is free */
function UnitToday({
  unit,
  stays,
  closed,
  today,
  onBook
}: {
  unit: { id: number; name: string }
  stays: OccupancyStay[]
  /** Blocked periods, and nights a portal reports as taken */
  closed: Array<Period & { label: string }>
  today: string
  onBook: () => void
}) {
  const colorOf = useUnitColor()
  const leaving = stays.find((stay) => stay.departure === today)
  const arriving = stays.find((stay) => stay.arrival === today)
  const staying = stays.find((stay) => stay.arrival < today && today < stay.departure)
  const closedNow = closed.find((period) => period.from <= today && today < period.until)
  const next = [...stays.map((stay) => stay.arrival), ...closed.map((period) => period.from)]
    .filter((day) => day > today)
    .sort()[0]
  const lines: Array<{ stay: OccupancyStay; text: string; strong?: boolean }> = []
  if (leaving) lines.push({ stay: leaving, text: t('reist heute ab'), strong: true })
  if (arriving) {
    lines.push({
      stay: arriving,
      text: [t('kommt heute'), persons(arriving)].filter(Boolean).join(', '),
      strong: true
    })
  }
  if (staying) {
    lines.push({
      stay: staying,
      text: t('bis {{day}}', { day: shortDay(staying.departure) })
    })
  }
  const free = !arriving && !staying && !closedNow

  return (
    <li
      className="grid items-center gap-x-6 gap-y-1 rounded-xl border border-l-4 px-4 py-3 sm:grid-cols-[12rem_1fr_auto]"
      style={unitTint(colorOf(unit.id), free ? 0 : 10)}
    >
      <span className="text-[15px] font-semibold">
        <UnitName venueId={unit.id} name={unit.name} />
      </span>
      <div className="space-y-0.5">
        {lines.map(({ stay, text, strong }) => (
          <p key={`${stay.dealMemoId}-${text}`} className="text-[15px]">
            <Link
              to="/events/$eventId"
              params={{ eventId: String(stay.dealMemoId) }}
              className="font-medium underline-offset-4 hover:underline"
            >
              {guestOf(stay)}
            </Link>{' '}
            <span
              className={cn(
                strong ? 'font-medium text-foreground' : 'text-muted-foreground',
                stay.status === 'pending' && 'italic'
              )}
            >
              {text}
              {stay.status === 'pending' && ` (${t('nur angefragt')})`}
            </span>
          </p>
        ))}
        {closedNow && (
          <p className="text-[15px] text-muted-foreground">
            {closedNow.label}, {t('bis {{day}}', { day: shortDay(closedNow.until) })}
          </p>
        )}
        {free && (
          <p className="text-[15px] text-muted-foreground">
            {next
              ? t('frei bis {{day}}', { day: shortDay(next) })
              : t('frei in den nächsten 30 Tagen')}
          </p>
        )}
      </div>
      {free && (
        <Button size="sm" variant="ghost" className="justify-self-start" onClick={onBook}>
          {t('Buchung eintragen')}
        </Button>
      )}
    </li>
  )
}

function MoveLine({ stay, unit, kind }: { stay: OccupancyStay; unit: string; kind: 'in' | 'out' }) {
  const Icon = kind === 'in' ? LogIn : LogOut
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[15px]">
      <Icon
        className={cn('h-4 w-4', kind === 'in' ? 'text-emerald-600' : 'text-muted-foreground')}
        aria-label={kind === 'in' ? t('Anreise') : t('Abreise')}
      />
      <Link
        to="/events/$eventId"
        params={{ eventId: String(stay.dealMemoId) }}
        className="font-medium underline-offset-4 hover:underline"
      >
        {guestOf(stay)}
      </Link>
      <span className="text-muted-foreground">
        {kind === 'in' ? t('kommt in {{unit}}', { unit }) : t('reist aus {{unit}} ab', { unit })}
        {kind === 'in' && stay.persons ? `, ${persons(stay)}` : ''}
      </span>
    </li>
  )
}

/** The first steps until the house is set up: units, prices, own data, a first booking */
function FirstSteps({ setup, onBook }: { setup: RentalSetupState; onBook: () => void }) {
  const link = 'font-medium text-primary underline underline-offset-4'
  const steps: Array<{ done: boolean; label: string; action: React.ReactNode }> = [
    {
      done: setup.units > 0,
      label: t('Unterkünfte anlegen (Ferienwohnungen oder Zimmer)'),
      action: (
        <Link to="/clubs" className={link}>
          {t('Zu den Unterkünften')}
        </Link>
      )
    },
    {
      done: setup.unitsWithPrice > 0,
      label: t('Preise eintragen, damit Bookingium jeden Aufenthalt selbst ausrechnet'),
      action: (
        <Link to="/clubs" className={link}>
          {t('Unterkunft öffnen › Preisliste')}
        </Link>
      )
    },
    {
      done: setup.hasHost,
      label: t('Eigene Daten für die Rechnungen (Name, Adresse, Bank)'),
      action: (
        <Link to="/settings" className={link}>
          {t('Zu den Einstellungen')}
        </Link>
      )
    },
    {
      done: setup.bookings > 0,
      label: t('Die erste Buchung eintragen'),
      action: (
        <button type="button" onClick={onBook} className={link}>
          {t('Neue Buchung')}
        </button>
      )
    }
  ]
  if (steps.every((step) => step.done)) return null
  return (
    <section
      aria-labelledby="first-steps"
      className="rounded-xl border border-primary/20 bg-primary/[0.03] p-5"
    >
      <h2 id="first-steps" className="mb-3 text-lg font-semibold">
        {t('Erste Schritte')}
      </h2>
      <ol className="space-y-2.5">
        {steps.map((step) => (
          <li key={step.label} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
            {step.done ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label={t('Erledigt')} />
            ) : (
              <Circle className="h-5 w-5 text-muted-foreground" aria-label={t('Offen')} />
            )}
            <span className={cn(step.done && 'text-muted-foreground line-through')}>
              {step.label}
            </span>
            {!step.done && step.action}
          </li>
        ))}
      </ol>
    </section>
  )
}
