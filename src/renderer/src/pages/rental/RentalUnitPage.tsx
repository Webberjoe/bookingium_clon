import { useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MoreActions } from '@/components/detail/MoreActions'
import { DocumentsPanel } from '@/components/documents/DocumentsPanel'
import { STATUS_STYLES } from '@/components/event-hub/constants'
import { EditButton, Section } from '@/components/rental/BookingSections'
import { UnitDetailsPanel } from '@/components/rental/UnitDetailsPanel'
import { UnitPricePanel } from '@/components/rental/UnitPricePanel'
import { RentalUnitDialog } from '@/components/rental/RentalUnitDialog'
import {
  RentalBookingDialog,
  type RentalBookingPrefill
} from '@/components/rental/RentalBookingDialog'
import { UnitDot } from '@/components/rental/UnitDot'
import { RENTAL_STATUS_LABELS } from '@/components/rental/stayForm'
import { unitSummary, type RentalUnitStart } from '@/components/rental/unitDetails'
import { confirmDelete } from '@/lib/confirm'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatShortDate } from '@/lib/utils'
import { parseRecordId } from '@/lib/recordId'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: one Ferienwohnung or Zimmer - what it is, what it
 * costs, its bookings and documents. "Bearbeiten" opens the unit's window; the club page and its
 * company, genres and territory belong to the music edition.
 */
export default function RentalUnitPage() {
  const { venueId } = useParams({ strict: false }) as { venueId?: string }
  const id = parseRecordId(venueId)
  const navigate = useNavigate()
  const utils = trpcReact.useUtils()
  const venue = trpcReact.venue.getById.useQuery({ id: id ?? 0 }, { enabled: id !== null })
  const details = trpcReact.rental.getUnitDetails.useQuery(id ?? 0, { enabled: id !== null })
  const bookings = trpcReact.dealMemo.listByVenue.useQuery(id ?? 0, { enabled: id !== null })
  const [editing, setEditing] = useState<RentalUnitStart | null>(null)
  const [prefill, setPrefill] = useState<RentalBookingPrefill | null>(null)
  const remove = trpcReact.rental.deleteUnit.useMutation({
    onSuccess: async () => {
      await navigate({ to: '/clubs' })
      void utils.venue.invalidate()
      void utils.rental.invalidate()
      toast.success(t('Unterkunft gelöscht'))
    },
    onError: (error) =>
      toast.error(t('Unterkunft konnte nicht gelöscht werden'), { description: error.message })
  })

  if (venue.isLoading) return <p className="p-6 text-muted-foreground">{t('Wird geladen…')}</p>
  const data = venue.data
  if (!data || id === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{t('Unterkunft nicht gefunden.')}</p>
        <Button variant="outline" onClick={() => navigate({ to: '/clubs' })}>
          {t('Zu allen Unterkünften')}
        </Button>
      </div>
    )
  }

  const kindLabel = data.kind === 'festival' ? t('Zimmer') : t('Ferienwohnung')
  const city = data.address?.city
  const edit = (): void =>
    setEditing({
      venueId: data.id,
      name: data.name,
      kind: data.kind === 'festival' ? 'festival' : 'venue',
      street: [data.address?.street, data.address?.streetNumber].filter(Boolean).join(' '),
      zipCode: data.address?.zipCode ?? '',
      city: data.address?.city ?? '',
      details: details.data ?? {
        sizeSqm: null,
        maxGuests: data.capacity ?? null,
        maxAdults: null,
        maxChildren: null,
        rooms: null,
        bedrooms: null,
        beds: null,
        bathrooms: null,
        floor: '',
        amenities: [],
        checkInFrom: '',
        checkOutUntil: '',
        description: ''
      }
    })
  const today = localIsoDate()
  const list = [...(bookings.data ?? [])].sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = list.filter((booking) => booking.date >= today && booking.status !== 'cancelled')
  const past = list.filter((booking) => !upcoming.includes(booking)).reverse()

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6 p-6 lg:p-8">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 mb-3 gap-1.5 text-muted-foreground"
          onClick={() => navigate({ to: '/clubs' })}
        >
          <ArrowLeft className="h-4 w-4" />
          {t('Alle Unterkünfte')}
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-semibold tracking-tight">
              <UnitDot venueId={data.id} className="h-3.5 w-3.5" />
              {data.name}
            </h1>
            <p className="mt-1 text-lg text-muted-foreground">
              {[kindLabel, details.data && unitSummary(details.data), city]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-1.5" onClick={edit}>
              <Pencil className="h-4 w-4" />
              {t('Bearbeiten')}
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
                      ? t('Die Unterkunft hat Buchungen und kann nicht gelöscht werden.')
                      : undefined,
                  onSelect: () =>
                    void confirmDelete(
                      t('Unterkunft „{{name}}“ löschen?', { name: data.name })
                    ).then((ok) => ok && remove.mutate(data.id))
                }
              ]}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Section title={t('Beschreibung')} action={<EditButton onClick={edit} />}>
            <UnitDetailsPanel venueId={data.id} />
          </Section>
          <section className="rounded-xl border bg-card p-5">
            <UnitPricePanel venueId={data.id} />
          </section>
        </div>
        <Section
          title={t('Buchungen')}
          action={
            <Button size="sm" className="gap-1.5" onClick={() => setPrefill({ venueId: data.id })}>
              <Plus className="h-3.5 w-3.5" />
              {t('Neue Buchung')}
            </Button>
          }
        >
          {list.length === 0 ? (
            <p className="text-[15px] text-muted-foreground">{t('Noch keine Buchung.')}</p>
          ) : (
            <div className="space-y-4">
              {[
                [t('Kommende'), upcoming],
                [t('Vergangene und stornierte'), past]
              ].map(([title, rows]) =>
                (rows as typeof list).length === 0 ? null : (
                  <div key={title as string} className="space-y-1.5">
                    <h3 className="text-sm text-muted-foreground">{title as string}</h3>
                    <ul className="divide-y rounded-lg border">
                      {(rows as typeof list).map((booking) => (
                        <li key={booking.id}>
                          <Link
                            to="/events/$eventId"
                            params={{ eventId: String(booking.id) }}
                            className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-muted/60"
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{booking.bandName}</span>
                              <span className="block text-sm tabular-nums text-muted-foreground">
                                {formatShortDate(booking.date)}
                              </span>
                            </span>
                            <Badge
                              variant="outline"
                              className={STATUS_STYLES[booking.status] ?? ''}
                            >
                              {RENTAL_STATUS_LABELS[booking.status] ?? booking.status}
                            </Badge>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              )}
            </div>
          )}
        </Section>
      </div>

      <Section title={t('Dokumente')}>
        <DocumentsPanel ownerType="venue" ownerId={data.id} />
      </Section>

      <RentalUnitDialog start={editing} onClose={() => setEditing(null)} />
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
