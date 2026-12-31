import { useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { MoreActions } from '@/components/detail/MoreActions'
import { EditButton, GuestSection, Section } from '@/components/rental/BookingSections'
import { CreateEventWizard } from '@/components/forms/CreateEventWizard'
import { STATUS_LABELS, STATUS_STYLES } from '@/components/event-hub/constants'
import { confirmDelete } from '@/lib/confirm'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatShortDate } from '@/lib/utils'
import { guestInputOf } from '@/components/rental/bookingForm'
import { FollowUpButton, RecordFollowUps } from '@/components/follow-ups/RecordFollowUps'
import { DocumentsPanel } from '@/components/documents/DocumentsPanel'
import { MailHistoryPanel } from '@/components/mail/MailHistoryPanel'
import { RecordInvoicesTable } from '@/components/invoice/RecordInvoicesTable'
import { NotesAbout } from '@/components/construction/NotesAbout'
import { useHasMailAccount } from '@/hooks/useHasMailAccount'
import { isModuleShown } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'

/** Branchenprofil (clone), rental edition: one guest - contact, notes and every stay */
export default function RentalGuestPage() {
  const { bandId } = useParams({ strict: false }) as { bandId?: string }
  const id = Number(bandId)
  const navigate = useNavigate()
  const utils = trpcReact.useUtils()
  const guest = trpcReact.rental.getGuest.useQuery(id, { enabled: Number.isInteger(id) })
  const bookings = trpcReact.dealMemo.listByBand.useQuery(id, { enabled: Number.isInteger(id) })
  const invoices = trpcReact.invoice.listByBand.useQuery(id, { enabled: Number.isInteger(id) })
  const projectNotes = trpcReact.construction.notesOfCustomer.useQuery(id, {
    enabled: Number.isInteger(id) && isModuleShown('construction')
  })
  const hasMailAccount = useHasMailAccount()
  const [notes, setNotes] = useState<string | null>(null)
  // A new booking (rental) or job (general) for this guest or customer
  const [booking, setBooking] = useState(false)

  const saveNotes = trpcReact.rental.saveGuest.useMutation({
    onSuccess: () => {
      void utils.rental.invalidate()
      setNotes(null)
      toast.success(t('Gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  const remove = trpcReact.rental.deleteGuest.useMutation({
    onSuccess: async () => {
      await navigate({ to: '/band' })
      void utils.rental.invalidate()
      void utils.band.invalidate()
      toast.success(t('Gast gelöscht'))
    },
    onError: (error) =>
      toast.error(t('Gast konnte nicht gelöscht werden'), { description: error.message })
  })

  if (guest.isLoading) return <p className="p-6 text-muted-foreground">{t('Gast wird geladen…')}</p>
  if (!guest.data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{t('Gast nicht gefunden.')}</p>
        <Button variant="outline" onClick={() => navigate({ to: '/band' })}>
          {t('Zu allen Gästen')}
        </Button>
      </div>
    )
  }
  const data = guest.data
  const record = { type: 'band' as const, id: data.id, name: data.name }
  const list = [...(bookings.data ?? [])].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 p-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-3 gap-1.5 text-muted-foreground"
          onClick={() => navigate({ to: '/band' })}
        >
          <ArrowLeft className="h-4 w-4" />
          {t('Alle Gäste')}
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-2xl font-bold">{data.name}</h1>
          <div className="flex items-center gap-2">
            <FollowUpButton record={record} />
            <Button className="gap-1.5" onClick={() => setBooking(true)}>
              <Plus className="h-4 w-4" />
              {t('Neue Buchung für diesen Gast')}
            </Button>
            <MoreActions
              actions={[
                {
                  label: t('Löschen…'),
                  icon: <Trash2 className="h-3.5 w-3.5" />,
                  destructive: true,
                  disabled: list.length > 0 || remove.isPending,
                  title:
                    list.length > 0
                      ? t('Ein Gast mit Buchungen kann nicht gelöscht werden.')
                      : undefined,
                  onSelect: () =>
                    void confirmDelete(t('Gast „{{name}}“ löschen?', { name: data.name })).then(
                      (ok) => ok && remove.mutate(data.id)
                    )
                }
              ]}
            />
          </div>
        </div>
      </div>

      <RecordFollowUps record={record} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <GuestSection guest={data} />
        <Section
          title={t('Notizen')}
          action={notes === null ? <EditButton onClick={() => setNotes(data.notes)} /> : undefined}
        >
          {notes === null ? (
            <p className="whitespace-pre-line text-sm">
              {data.notes || (
                <span className="text-muted-foreground">
                  {t('z. B. Stammgast, mag die Wohnung im Erdgeschoss')}
                </span>
              )}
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
                  disabled={saveNotes.isPending}
                  onClick={() =>
                    saveNotes.mutate({ id: data.id, guest: guestInputOf(data), notes })
                  }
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

      <Section title={t('Aufenthalte')}>
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('Noch keine Buchung.')}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {list.map((booking) => (
              <li key={booking.id}>
                <Link
                  to="/events/$eventId"
                  params={{ eventId: String(booking.id) }}
                  className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-muted/60"
                >
                  <span>
                    <span className="font-medium tabular-nums">
                      {formatShortDate(booking.date)}
                    </span>
                    <span className="text-muted-foreground"> · {booking.venueName ?? ''}</span>
                  </span>
                  <Badge variant="outline" className={STATUS_STYLES[booking.status] ?? ''}>
                    {STATUS_LABELS[booking.status] ?? booking.status}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {isModuleShown('construction') && (
        <Section title={t('Notizen zu Projekten')}>
          <NotesAbout notes={projectNotes.data ?? []} about={{ customerId: data.id }} />
        </Section>
      )}
      <Section title={t('Rechnungen')}>
        <RecordInvoicesTable
          label={t('Rechnungen an {{name}}', { name: data.name })}
          query={invoices}
          recipient={false}
          empty={t('Noch keine Rechnung.')}
        />
      </Section>
      <Section title={t('Dokumente')}>
        <DocumentsPanel ownerType="band" ownerId={data.id} />
      </Section>
      {hasMailAccount && (
        <Section title={t('E-Mails')}>
          <MailHistoryPanel entityType="band" entityId={data.id} />
        </Section>
      )}

      <CreateEventWizard
        isOpen={booking}
        prefill={{ bandId: data.id }}
        onClose={() => setBooking(false)}
        onSuccess={(created) =>
          void navigate({ to: '/events/$eventId', params: { eventId: String(created.id) } })
        }
      />
    </div>
  )
}
