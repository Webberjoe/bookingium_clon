import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, Circle, LogIn, LogOut, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusLine } from '@/components/detail/CompactParts'
import { OpenItemsCard } from '@/components/open-items/OpenItemsCard'
import { OccupancyPlan } from '@/components/rental/OccupancyPlan'
import {
  RentalBookingDialog,
  type RentalBookingPrefill
} from '@/components/rental/RentalBookingDialog'
import { trpcReact } from '@/lib/trpc'
import { localIsoDate } from '@/lib/followUps'
import { formatMoney } from '@/lib/invoiceLabels'
import { cn } from '@/lib/utils'
import { addDaysIso, type RentalSetupState } from '../../../../main/rental/stay'
import type { OccupancyStay } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'

/** "Heute", "Morgen" or "Freitag, 4.12." */
function dayLabel(day: string, today: string): string {
  if (day === today) return t('Heute')
  if (day === addDaysIso(today, 1)) return t('Morgen')
  return new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric'
  })
}

/**
 * Branchenprofil (clone), rental edition: the start page. Who comes and goes in the next days,
 * what is to do, how full the house is - and the one button used most, "Neue Buchung".
 */
export default function RentalTodayPage() {
  const navigate = useNavigate()
  const today = localIsoDate()
  const horizon = addDaysIso(today, 7)
  const [prefill, setPrefill] = useState<RentalBookingPrefill | null>(null)
  const plan = trpcReact.rental.occupancy.useQuery({ from: today, to: horizon }).data
  const stats = trpcReact.dashboard.getStats.useQuery().data
  const setup = trpcReact.rental.setupState.useQuery().data

  const stays = plan?.stays ?? []
  const unitName = new Map((plan?.units ?? []).map((unit) => [unit.id, unit.name]))
  const arrivals = stays.filter((stay) => stay.arrival >= today && stay.arrival <= horizon)
  const departures = stays
    .filter((stay) => stay.departure >= today && stay.departure <= horizon)
    .sort((a, b) => a.departure.localeCompare(b.departure))
  const occupiedNow = new Set(
    stays.filter((stay) => stay.arrival <= today && today < stay.departure).map((s) => s.venueId)
  )
  const heading = new Date(`${today}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  })

  return (
    <div className="flex h-full w-full flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('Heute')}</h1>
          <p className="text-sm text-muted-foreground">{heading}</p>
        </div>
        <Button size="lg" className="gap-2" onClick={() => setPrefill({})}>
          <Plus className="h-4 w-4" />
          {t('Neue Buchung')}
        </Button>
      </div>

      {setup && <FirstSteps setup={setup} onBook={() => setPrefill({})} />}

      <StatusLine
        items={[
          {
            label: t('Anreisen heute'),
            value: String(arrivals.filter((stay) => stay.arrival === today).length),
            onClick: () => navigate({ to: '/occupancy' })
          },
          {
            label: t('Abreisen heute'),
            value: String(departures.filter((stay) => stay.departure === today).length),
            onClick: () => navigate({ to: '/occupancy' })
          },
          {
            label: t('Heute belegt'),
            value: plan
              ? t('{{taken}} von {{all}}', { taken: occupiedNow.size, all: plan.units.length })
              : '–',
            onClick: () => navigate({ to: '/occupancy' })
          },
          {
            label: t('Offene Rechnungen'),
            value: `${stats?.openInvoicesCount ?? '–'} · ${formatMoney(stats?.openInvoiceAmount ?? 0, 'EUR')}`,
            tone: stats?.overdueInvoicesCount ? 'warn' : undefined,
            onClick: () => navigate({ to: '/invoices' })
          }
        ]}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <MovesCard
          title={t('Anreisen in den nächsten 7 Tagen')}
          icon={<LogIn className="h-4 w-4" />}
          empty={t('Keine Anreisen in den nächsten 7 Tagen.')}
          stays={arrivals}
          dayOf={(stay) => stay.arrival}
          today={today}
          unitName={unitName}
        />
        <MovesCard
          title={t('Abreisen in den nächsten 7 Tagen')}
          icon={<LogOut className="h-4 w-4" />}
          empty={t('Keine Abreisen in den nächsten 7 Tagen.')}
          stays={departures}
          dayOf={(stay) => stay.departure}
          today={today}
          unitName={unitName}
        />
      </div>

      <OpenItemsCard />

      <OccupancyPlan
        title={t('Belegung diesen Monat')}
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

function MovesCard({
  title,
  icon,
  empty,
  stays,
  dayOf,
  today,
  unitName
}: {
  title: string
  icon: React.ReactNode
  empty: string
  stays: OccupancyStay[]
  dayOf: (stay: OccupancyStay) => string
  today: string
  unitName: Map<number, string>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {stays.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {stays.map((stay) => (
              <li key={stay.dealMemoId}>
                <Link
                  to="/events/$eventId"
                  params={{ eventId: String(stay.dealMemoId) }}
                  className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-muted/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {stay.guestName ?? stay.name}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {unitName.get(stay.venueId) ?? ''}
                      {stay.persons ? ` · ${t('{{count}} Pers.', { count: stay.persons })}` : ''}
                      {stay.status === 'pending' ? ` · ${t('nur angefragt')}` : ''}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-sm',
                      dayOf(stay) === today ? 'font-semibold text-primary' : 'text-muted-foreground'
                    )}
                  >
                    {dayLabel(dayOf(stay), today)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** The first steps until the house is set up: units, prices, own data, a first booking */
function FirstSteps({ setup, onBook }: { setup: RentalSetupState; onBook: () => void }) {
  const steps: Array<{ done: boolean; label: string; action: React.ReactNode }> = [
    {
      done: setup.units > 0,
      label: t('Unterkünfte anlegen (Ferienwohnungen oder Zimmer)'),
      action: (
        <Link to="/clubs" className="inline-flex items-center gap-1 text-primary hover:underline">
          {t('Zu den Unterkünften')} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )
    },
    {
      done: setup.unitsWithPrice > 0,
      label: t('Preise eintragen, damit Bookingium jeden Aufenthalt selbst ausrechnet'),
      action: (
        <Link to="/clubs" className="inline-flex items-center gap-1 text-primary hover:underline">
          {t('Unterkunft öffnen › Preisliste')} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )
    },
    {
      done: setup.hasHost,
      label: t('Eigene Daten für die Rechnungen (Name, Adresse, Bank)'),
      action: (
        <Link
          to="/settings"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          {t('Zu den Einstellungen')} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )
    },
    {
      done: setup.bookings > 0,
      label: t('Die erste Buchung eintragen'),
      action: (
        <button
          type="button"
          onClick={onBook}
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          {t('Neue Buchung')} <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )
    }
  ]
  if (steps.every((step) => step.done)) return null
  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader>
        <CardTitle className="text-base">{t('Erste Schritte')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-2">
          {steps.map((step) => (
            <li key={step.label} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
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
      </CardContent>
    </Card>
  )
}
