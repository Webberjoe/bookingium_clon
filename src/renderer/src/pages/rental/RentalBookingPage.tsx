import { useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft, Ban, Check, RotateCcw, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { MoreActions } from '@/components/detail/MoreActions'
import { PageErrorState } from '@/components/load-states'
import { FollowUpButton, RecordFollowUps } from '@/components/follow-ups/RecordFollowUps'
import { DocumentsPanel } from '@/components/documents/DocumentsPanel'
import { MailHistoryPanel } from '@/components/mail/MailHistoryPanel'
import { StayDetails } from '@/components/rental/StayDetails'
import {
  BookingChecklist,
  EditButton,
  GuestSection,
  PaymentSection,
  Section,
  StaySection
} from '@/components/rental/BookingSections'
import { STATUS_STYLES } from '@/components/event-hub/constants'
import { useHasMailAccount } from '@/hooks/useHasMailAccount'
import { useRecentRecordVisit } from '@/hooks/useRecentRecords'
import { CancelBookingDialog } from '@/components/rental/CancelBookingDialog'
import { confirmConflicts } from '@/components/rental/conflicts'
import { confirmDelete } from '@/lib/confirm'
import { isNotFound } from '@/lib/queryErrors'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { nextDay } from '../../../../main/rental/stay'
import { RENTAL_STATUS_LABELS } from '@/components/rental/stayForm'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { UnitName } from '@/components/rental/UnitDot'
import { LetterSection } from '@/components/letters/LetterSection'

/** "Sa 28.11. bis Do 3.12.2026" */
function stayRange(arrival: string, departure: string): string {
  const day = (iso: string, year: boolean) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(uiLocale(), {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      ...(year ? { year: 'numeric' } : {})
    })
  return t('{{from}} bis {{to}}', { from: day(arrival, false), to: day(departure, true) })
}

/**
 * Branchenprofil (clone), rental edition: one booking on one page. At the top who, where and
 * when; then what is still to do as ticks; then stay, guest and payment, each changed where it
 * is shown - no page-wide edit mode, no tabs.
 */
export default function RentalBookingPage() {
  const { eventId } = useParams({ strict: false }) as { eventId?: string }
  const id = Number(eventId)
  const navigate = useNavigate()
  const utils = trpcReact.useUtils()
  const hasMailAccount = useHasMailAccount()
  const booking = trpcReact.dealMemo.getById.useQuery(id, { enabled: Number.isInteger(id) })
  const stay = trpcReact.rental.getStay.useQuery(id, { enabled: Number.isInteger(id) })
  const guest = trpcReact.rental.getGuest.useQuery(booking.data?.bandId ?? 0, {
    enabled: booking.data !== undefined
  })
  const invoices = trpcReact.invoice.getByDealMemoId.useQuery(id, {
    enabled: Number.isInteger(id)
  })
  const [notes, setNotes] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const steps = trpcReact.eventStep.list.useQuery(
    { eventId: id },
    { enabled: Number.isInteger(id) }
  )

  const update = trpcReact.dealMemo.update.useMutation({
    onSuccess: () => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      setNotes(null)
      toast.success(t('Buchung gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht gespeichert werden'), { description: error.message })
  })
  const remove = trpcReact.dealMemo.delete.useMutation({
    onSuccess: async () => {
      await navigate({ to: '/events' })
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      toast.success(t('Buchung gelöscht'))
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht gelöscht werden'), { description: error.message })
  })

  const data = booking.data
  useRecentRecordVisit(
    data ? { kind: 'event', label: data.name } : null,
    !booking.isLoading && !(booking.isError && !isNotFound(booking.error)) && !data
  )

  if (booking.isLoading) {
    return <p className="p-6 text-muted-foreground">{t('Buchung wird geladen…')}</p>
  }
  if (booking.isError && !isNotFound(booking.error)) {
    return <PageErrorState error={booking.error} onRetry={() => void booking.refetch()} />
  }
  if (!data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{t('Buchung nicht gefunden.')}</p>
        <Button variant="outline" onClick={() => navigate({ to: '/events' })}>
          {t('Zu allen Buchungen')}
        </Button>
      </div>
    )
  }

  const cancelled = data.status === 'cancelled'
  const departure = stay.data?.departure ?? nextDay(data.date)
  const record = { type: 'event' as const, id: data.id, name: data.name }
  // A cancelled invoice and its Storno do not bill the stay any more
  const hasIssuedInvoice = (invoices.data ?? []).some(
    (invoice) =>
      invoice.kind === 'invoice' && invoice.status !== 'draft' && invoice.status !== 'cancelled'
  )

  // The nights may be sold again since the cancellation
  const reopen = async (): Promise<void> => {
    const conflicts = data.venueId
      ? await utils.rental.findConflicts.fetch(
          { venueId: data.venueId, arrival: data.date, departure, excludeId: data.id },
          { staleTime: 0 }
        )
      : []
    if (await confirmConflicts(conflicts)) update.mutate({ id: data.id, status: 'confirmed' })
  }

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
          {t('Alle Buchungen')}
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            {data.venueName && (
              <p className="mb-1 text-[15px] font-medium">
                <UnitName venueId={data.venueId} name={data.venueName} />
              </p>
            )}
            <h1 className="text-3xl font-semibold tracking-tight">
              {guest.data?.name ?? data.name}
            </h1>
            <p className="mt-1 text-lg tabular-nums text-muted-foreground">
              {stayRange(data.date, departure)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={STATUS_STYLES[data.status] ?? ''}>
              {RENTAL_STATUS_LABELS[data.status] ?? data.status}
            </Badge>
            {data.status === 'pending' && (
              <Button
                size="sm"
                className="gap-1.5"
                disabled={update.isPending}
                onClick={() => update.mutate({ id: data.id, status: 'confirmed' })}
              >
                <Check className="h-3.5 w-3.5" />
                {t('Fest buchen')}
              </Button>
            )}
            <FollowUpButton record={record} />
            <MoreActions
              actions={[
                cancelled
                  ? {
                      label: t('Storno zurücknehmen'),
                      icon: <RotateCcw className="h-3.5 w-3.5" />,
                      onSelect: () => void reopen()
                    }
                  : {
                      label: t('Stornieren…'),
                      icon: <Ban className="h-3.5 w-3.5" />,
                      destructive: true,
                      onSelect: () => setCancelling(true)
                    },
                {
                  label: t('Löschen…'),
                  icon: <Trash2 className="h-3.5 w-3.5" />,
                  destructive: true,
                  disabled: remove.isPending,
                  onSelect: () =>
                    void confirmDelete(t('Buchung „{{name}}“ löschen?', { name: data.name })).then(
                      (ok) => ok && remove.mutate(data.id)
                    )
                }
              ]}
            />
          </div>
        </div>
        {cancelled && (
          <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {t('Diese Buchung ist storniert. Die Nächte sind wieder frei.')}
          </p>
        )}
      </div>

      <RecordFollowUps record={record} />
      {cancelling && (
        <CancelBookingDialog
          dealMemoId={data.id}
          open
          paid={(steps.data ?? []).some((step) => step.step === 'deposit')}
          invoiced={hasIssuedInvoice}
          onClose={() => setCancelling(false)}
        />
      )}

      {/* One column on narrow windows: what is to do, the stay, then letters and notes */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="contents xl:block xl:space-y-6">
          <StaySection booking={data} stay={stay.data ?? null} />
          {guest.data && <GuestSection guest={guest.data} />}
          <PaymentSection booking={data} stay={stay.data ?? null} />
          {stay.data && (
            <Section title={t('Ankunft und Meldeschein')}>
              <StayDetails
                stay={stay.data}
                cancelled={cancelled}
                grossPriceCents={stay.data.grossCents}
              />
            </Section>
          )}
        </div>
        <div className="contents xl:block xl:space-y-6">
          {!cancelled && (
            <div className="order-first xl:order-none">
              <Section title={t('Zu erledigen')}>
                <BookingChecklist
                  booking={data}
                  stay={stay.data ?? null}
                  hasIssuedInvoice={hasIssuedInvoice}
                />
              </Section>
            </div>
          )}
          {!cancelled && <LetterSection booking={data} rental />}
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
