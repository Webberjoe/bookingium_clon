import { useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft, Ban, Check, MapPin, Repeat, RotateCcw, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { EntityCombobox } from '@/components/ui/entity-combobox'
import { MoreActions } from '@/components/detail/MoreActions'
import { PageErrorState } from '@/components/load-states'
import { FollowUpButton, RecordFollowUps } from '@/components/follow-ups/RecordFollowUps'
import { DocumentsPanel } from '@/components/documents/DocumentsPanel'
import { MailHistoryPanel } from '@/components/mail/MailHistoryPanel'
import {
  EditButton,
  GuestSection,
  PaymentSection,
  Section
} from '@/components/rental/BookingSections'
import { STATUS_LABELS, STATUS_STYLES } from '@/components/event-hub/constants'
import { LetterSection } from '@/components/letters/LetterSection'
import { JobLinesSection } from '@/components/general/JobLinesSection'
import { JobTimeFields } from '@/components/general/JobTimeFields'
import type { JobWhen } from '@/components/general/jobWhen'
import { RepeatJobDialog } from '@/components/general/RepeatJobDialog'
import { PapersSection } from '@/components/general/PapersSection'
import { useHasMailAccount } from '@/hooks/useHasMailAccount'
import { useRecentRecordVisit } from '@/hooks/useRecentRecords'
import { confirmAction, confirmDelete } from '@/lib/confirm'
import { isNotFound } from '@/lib/queryErrors'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { jobTimesProblem, NO_JOB_DETAILS, type JobTimes } from '../../../../main/rental/job'
import { t, uiLocale } from '../../../../main/i18n/translate'

/** "Freitag, 4. Dezember 2026" */
function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

/** "Freitag, 4. Dezember 2026 – Sonntag, 6. Dezember 2026, 09:00 – 17:00" */
function whenText(date: string, { endDate, startTime, endTime }: JobTimes): string {
  const days = endDate ? `${longDate(date)} – ${longDate(endDate)}` : longDate(date)
  return [days, [startTime, endTime].filter(Boolean).join(' – ')].filter(Boolean).join(', ')
}

/**
 * Branchenprofil (clone), general edition: one job on one page, like a rental booking - what,
 * when and where at the top, then customer, price with invoices, notes and documents, each
 * changed where it is shown. No tabs, no music modules.
 */
export default function GeneralJobPage() {
  const { eventId } = useParams({ strict: false }) as { eventId?: string }
  const id = Number(eventId)
  const navigate = useNavigate()
  const utils = trpcReact.useUtils()
  const hasMailAccount = useHasMailAccount()
  const job = trpcReact.dealMemo.getById.useQuery(id, { enabled: Number.isInteger(id) })
  const customer = trpcReact.rental.getGuest.useQuery(job.data?.bandId ?? 0, {
    enabled: job.data !== undefined
  })
  const [notes, setNotes] = useState<string | null>(null)
  const [repeating, setRepeating] = useState(false)
  const details = trpcReact.rental.job.useQuery(id, { enabled: Number.isInteger(id) }).data

  const update = trpcReact.dealMemo.update.useMutation({
    onSuccess: () => {
      void utils.dealMemo.invalidate()
      void utils.dashboard.invalidate()
      setNotes(null)
      toast.success(t('Auftrag gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Auftrag konnte nicht gespeichert werden'), { description: error.message })
  })
  const remove = trpcReact.dealMemo.delete.useMutation({
    onSuccess: async () => {
      await navigate({ to: '/events' })
      void utils.dealMemo.invalidate()
      toast.success(t('Auftrag gelöscht'))
    },
    onError: (error) =>
      toast.error(t('Auftrag konnte nicht gelöscht werden'), { description: error.message })
  })

  const data = job.data
  useRecentRecordVisit(
    data ? { kind: 'event', label: data.name } : null,
    !job.isLoading && !(job.isError && !isNotFound(job.error)) && !data
  )

  if (job.isLoading) {
    return <p className="p-6 text-muted-foreground">{t('Auftrag wird geladen…')}</p>
  }
  if (job.isError && !isNotFound(job.error)) {
    return <PageErrorState error={job.error} onRetry={() => void job.refetch()} />
  }
  if (!data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{t('Auftrag nicht gefunden.')}</p>
        <Button variant="outline" onClick={() => navigate({ to: '/events' })}>
          {t('Zu allen Aufträgen')}
        </Button>
      </div>
    )
  }

  const cancelled = data.status === 'cancelled'
  const record = { type: 'event' as const, id: data.id, name: data.name }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 p-6 lg:p-8">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-3 gap-1.5 text-muted-foreground"
          onClick={() => navigate({ to: '/events' })}
        >
          <ArrowLeft className="h-4 w-4" />
          {t('Alle Aufträge')}
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            {customer.data && <p className="mb-1 text-[15px] font-medium">{customer.data.name}</p>}
            <h1 className="text-3xl font-semibold tracking-tight">{data.name}</h1>
            <p className="mt-1 text-lg text-muted-foreground">
              {whenText(data.date, details ?? NO_JOB_DETAILS)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={STATUS_STYLES[data.status] ?? ''}>
              {STATUS_LABELS[data.status] ?? data.status}
            </Badge>
            {data.status === 'pending' && (
              <Button
                size="sm"
                className="gap-1.5"
                disabled={update.isPending}
                onClick={() => update.mutate({ id: data.id, status: 'confirmed' })}
              >
                <Check className="h-3.5 w-3.5" />
                {t('Zusagen')}
              </Button>
            )}
            <FollowUpButton record={record} />
            <MoreActions
              actions={[
                {
                  label: t('Wiederholen…'),
                  icon: <Repeat className="h-3.5 w-3.5" />,
                  disabled: cancelled,
                  onSelect: () => setRepeating(true)
                },
                cancelled
                  ? {
                      label: t('Absage zurücknehmen'),
                      icon: <RotateCcw className="h-3.5 w-3.5" />,
                      onSelect: () => update.mutate({ id: data.id, status: 'confirmed' })
                    }
                  : {
                      label: t('Absagen…'),
                      icon: <Ban className="h-3.5 w-3.5" />,
                      destructive: true,
                      onSelect: () =>
                        void confirmAction({
                          title: t('Auftrag absagen?'),
                          description: t(
                            'Der Auftrag bleibt mit dem Vermerk „Abgesagt“ erhalten und lässt sich wieder zusagen.'
                          ),
                          confirmLabel: t('Absagen'),
                          destructive: true
                        }).then((ok) => ok && update.mutate({ id: data.id, status: 'cancelled' }))
                    },
                {
                  label: t('Löschen…'),
                  icon: <Trash2 className="h-3.5 w-3.5" />,
                  destructive: true,
                  disabled: remove.isPending,
                  onSelect: () =>
                    void confirmDelete(t('Auftrag „{{name}}“ löschen?', { name: data.name })).then(
                      (ok) => ok && remove.mutate(data.id)
                    )
                }
              ]}
            />
          </div>
        </div>
        {cancelled && (
          <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {t('Dieser Auftrag ist abgesagt.')}
          </p>
        )}
      </div>

      <RecordFollowUps record={record} />
      {repeating && <RepeatJobDialog job={data} onClose={() => setRepeating(false)} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <JobSection job={data} times={details ?? NO_JOB_DETAILS} />
          {customer.data && <GuestSection guest={customer.data} />}
          {details && <JobLinesSection job={data} lines={details.lines} />}
          <PaymentSection
            booking={data}
            stay={null}
            job
            priceFromLines={(details?.lines.length ?? 0) > 0}
          />
        </div>
        <div className="space-y-6">
          {data.status !== 'cancelled' && <LetterSection booking={data} rental={false} />}
          <PapersSection eventId={data.id} />
          <Section
            title={t('Notizen')}
            action={
              notes === null ? <EditButton onClick={() => setNotes(data.notes)} /> : undefined
            }
          >
            {notes === null ? (
              <p className="whitespace-pre-line text-sm">
                {data.notes || <span className="text-muted-foreground">{t('Keine Notizen.')}</span>}
              </p>
            ) : (
              <div className="space-y-2">
                <Textarea
                  rows={4}
                  value={notes}
                  autoFocus
                  onChange={(event) => setNotes(event.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => update.mutate({ id: data.id, notes })}
                    disabled={update.isPending}
                  >
                    {t('Speichern')}
                  </Button>
                  <Button variant="ghost" onClick={() => setNotes(null)}>
                    {t('Abbrechen')}
                  </Button>
                </div>
              </div>
            )}
          </Section>
        </div>
      </div>

      <Section title={hasMailAccount ? t('Dokumente und E-Mails') : t('Dokumente')}>
        <div className="space-y-6">
          <DocumentsPanel ownerType="event" ownerId={data.id} />
          {hasMailAccount && <MailHistoryPanel entityType="event" entityId={data.id} />}
        </div>
      </Section>
    </div>
  )
}

/** What, when and where - changed right here */
function JobSection({
  job,
  times
}: {
  job: { id: number; name: string; date: string; venueId: number | null; venueName: string | null }
  times: JobTimes
}) {
  const utils = trpcReact.useUtils()
  const [form, setForm] = useState<({ name: string; venueId: number | null } & JobWhen) | null>(
    null
  )
  const [problem, setProblem] = useState<string | null>(null)
  const venues = trpcReact.venue.getListItems.useQuery(undefined, { enabled: form !== null })
  const save = trpcReact.rental.updateJob.useMutation({
    onSuccess: () => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      setForm(null)
      toast.success(t('Auftrag gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Auftrag konnte nicht gespeichert werden'), { description: error.message })
  })

  if (form) {
    return (
      <Section title={t('Auftrag')}>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="job-name">{t('Bezeichnung')}</Label>
            <Input
              id="job-name"
              value={form.name}
              autoFocus
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </div>
          <JobTimeFields value={form} onChange={(when) => setForm({ ...form, ...when })} />
          <div>
            <div className="space-y-1.5">
              <Label>{t('Einsatzort')}</Label>
              <EntityCombobox
                items={(venues.data ?? []).map((venue) => ({ id: venue.id, label: venue.name }))}
                value={form.venueId}
                onChange={(venueId) => setForm({ ...form, venueId })}
                placeholder={t('Ort suchen…')}
                searchPlaceholder={t('Name eingeben…')}
                emptyText={t('Kein Ort mit diesem Namen.')}
                isLoading={venues.isLoading}
              />
            </div>
          </div>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              disabled={save.isPending || !form.name.trim() || !form.date}
              onClick={() => {
                const wrong = jobTimesProblem(form.date, form)
                if (wrong) return setProblem(wrong)
                setProblem(null)
                save.mutate({ dealMemoId: job.id, job: form })
              }}
            >
              {t('Speichern')}
            </Button>
            <Button variant="ghost" onClick={() => setForm(null)}>
              {t('Abbrechen')}
            </Button>
          </div>
        </div>
      </Section>
    )
  }
  return (
    <Section
      title={t('Auftrag')}
      action={
        <EditButton
          onClick={() => {
            const { endDate, startTime, endTime } = times
            const { name, date, venueId } = job
            setProblem(null)
            setForm({ name, date, venueId, endDate, startTime, endTime })
          }}
        />
      }
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t('Datum')}</dt>
        <dd>{whenText(job.date, times)}</dd>
        <dt className="text-muted-foreground">{t('Einsatzort')}</dt>
        <dd className="flex items-center gap-1.5">
          {job.venueName ? (
            <>
              <MapPin className="h-4 w-4 text-muted-foreground" />
              {job.venueName}
            </>
          ) : (
            <span className="text-muted-foreground">{t('kein Ort eingetragen')}</span>
          )}
        </dd>
      </dl>
    </Section>
  )
}
