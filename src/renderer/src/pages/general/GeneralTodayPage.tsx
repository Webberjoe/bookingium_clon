import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, Circle, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { OpenItemsCard } from '@/components/open-items/OpenItemsCard'
import { JobDialog, type JobPrefill } from '@/components/general/JobDialog'
import { STATUS_LABELS, STATUS_STYLES } from '@/components/event-hub/constants'
import { trpcReact } from '@/lib/trpc'
import { localIsoDate } from '@/lib/followUps'
import { formatMoney } from '@/lib/invoiceLabels'
import { cn } from '@/lib/utils'
import { stayCovers } from '@/components/rental/stayDays'
import { maxJobDays } from '../../../../main/rental/job'
import { addDaysIso } from '../../../../main/rental/stay'
import type { DealMemoListItemDto } from '../../../../main/api/schemas/deal_memo.schema'
import { isModuleShown } from '../../../../main/edition/edition'
import { ProjectOverview } from '@/components/construction/ProjectOverview'
import { Upcoming } from '@/components/construction/Upcoming'
import { t, uiLocale } from '../../../../main/i18n/translate'

const HORIZON = 7

function weekdayDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric'
  })
}

/**
 * Branchenprofil (clone), general edition: the start page. Today's jobs, the next days, what is
 * to do and unpaid invoices - and "Neuer Auftrag" at the top.
 */
export default function GeneralTodayPage() {
  const navigate = useNavigate()
  const today = localIsoDate()
  // Building projects go on for months: listing them day by day says nothing
  const isProjects = isModuleShown('construction')
  const [prefill, setPrefill] = useState<JobPrefill | null>(null)
  const jobs = trpcReact.dealMemo.listBetween.useQuery({
    // Jobs begun earlier may still go on
    from: addDaysIso(today, -maxJobDays()),
    to: addDaysIso(today, HORIZON)
  }).data
  const ends = new Map(
    (trpcReact.rental.departures.useQuery().data ?? []).map((job) => [
      job.dealMemoId,
      job.departure
    ])
  )
  const stats = trpcReact.dashboard.getStats.useQuery().data
  const setup = trpcReact.rental.setupState.useQuery().data
  const customers = trpcReact.rental.guests.useQuery().data

  const active = (jobs ?? []).filter((job) => job.status !== 'cancelled')
  const todays = active.filter((job) => stayCovers(job.date, ends.get(job.id), today))
  const days = Array.from({ length: HORIZON }, (_, i) => addDaysIso(today, i + 1))
    .map((day) => ({
      day,
      jobs: active.filter((job) => stayCovers(job.date, ends.get(job.id), day))
    }))
    .filter((group) => group.jobs.length > 0)
  const heading = new Date(`${today}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  })

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[15px] text-muted-foreground">{t('Heute')}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
        </div>
        <Button size="lg" className="h-11 gap-2 px-5 text-[15px]" onClick={() => setPrefill({})}>
          <Plus className="h-4 w-4" />
          {t('Neuer Auftrag')}
        </Button>
      </header>

      {setup && customers && (
        <FirstSteps
          hasHost={setup.hasHost}
          hasCustomer={customers.length > 0}
          hasJob={setup.bookings > 0}
          onJob={() => setPrefill({})}
        />
      )}

      {isProjects && (
        <>
          <ProjectOverview />
          <Upcoming />
        </>
      )}

      {!isProjects && (
        <>
          <section aria-labelledby="jobs-today" className="space-y-3">
            <h2 id="jobs-today" className="text-lg font-semibold">
              {t('Aufträge heute')}
            </h2>
            {todays.length === 0 ? (
              <p className="text-[15px] text-muted-foreground">
                {t('Heute steht kein Auftrag an.')}{' '}
                <button
                  type="button"
                  className="font-medium text-primary underline underline-offset-4"
                  onClick={() => setPrefill({ date: today })}
                >
                  {t('Auftrag für heute eintragen')}
                </button>
              </p>
            ) : (
              <ul className="space-y-2">
                {todays.map((job) => (
                  <JobLine key={job.id} job={job} large />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="jobs-next" className="space-y-3">
            <h2 id="jobs-next" className="text-lg font-semibold">
              {t('Die nächsten 7 Tage')}
            </h2>
            {days.length === 0 ? (
              <p className="text-[15px] text-muted-foreground">
                {t('Keine Aufträge in den nächsten 7 Tagen.')}
              </p>
            ) : (
              <ol className="divide-y rounded-xl border">
                {days.map((group) => (
                  <li key={group.day} className="grid gap-2 px-4 py-3 sm:grid-cols-[11rem_1fr]">
                    <span className="text-[15px] font-medium">{weekdayDate(group.day)}</span>
                    <ul className="space-y-1.5">
                      {group.jobs.map((job) => (
                        <JobLine key={job.id} job={job} />
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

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

      <JobDialog
        isOpen={prefill !== null}
        prefill={prefill ?? undefined}
        onClose={() => setPrefill(null)}
        onSuccess={(job) =>
          void navigate({ to: '/events/$eventId', params: { eventId: String(job.id) } })
        }
      />
    </div>
  )
}

function JobLine({ job, large = false }: { job: DealMemoListItemDto; large?: boolean }) {
  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1',
        large ? 'rounded-xl border px-4 py-3 text-[15px]' : 'text-[15px]'
      )}
    >
      <Link
        to="/events/$eventId"
        params={{ eventId: String(job.id) }}
        className="font-medium underline-offset-4 hover:underline"
      >
        {job.name}
      </Link>
      <span className="text-muted-foreground">
        {[job.bandName, job.venueName].filter(Boolean).join(', ')}
      </span>
      {job.status !== 'confirmed' && (
        <span
          className={cn('rounded-md border px-1.5 py-0.5 text-xs', STATUS_STYLES[job.status] ?? '')}
        >
          {STATUS_LABELS[job.status] ?? job.status}
        </span>
      )}
    </li>
  )
}

function FirstSteps({
  hasHost,
  hasCustomer,
  hasJob,
  onJob
}: {
  hasHost: boolean
  hasCustomer: boolean
  hasJob: boolean
  onJob: () => void
}) {
  const link = 'font-medium text-primary underline underline-offset-4'
  const steps: Array<{ done: boolean; label: string; action: React.ReactNode }> = [
    {
      done: hasHost,
      label: t('Eigene Daten für die Rechnungen (Name, Adresse, Bank)'),
      action: (
        <Link to="/settings" className={link}>
          {t('Zu den Einstellungen')}
        </Link>
      )
    },
    {
      done: hasCustomer,
      label: t('Den ersten Kunden anlegen'),
      action: (
        <Link to="/band" search={{ create: true } as never} className={link}>
          {t('Neuer Kunde')}
        </Link>
      )
    },
    {
      done: hasJob,
      label: t('Den ersten Auftrag eintragen'),
      action: (
        <button type="button" onClick={onJob} className={link}>
          {t('Neuer Auftrag')}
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
