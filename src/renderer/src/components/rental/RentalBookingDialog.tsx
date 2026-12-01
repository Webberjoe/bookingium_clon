import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { EntityCombobox } from '@/components/ui/entity-combobox'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatMoney } from '@/lib/invoiceLabels'
import { BookingFields, ChoiceButtons } from './BookingFields'
import { GuestCreateDialog } from './GuestFields'
import { bookingInputOf, centsOf, EMPTY_BOOKING_FORM, type BookingFormValues } from './bookingForm'
import { t } from '../../../../main/i18n/translate'

export type RentalBookingPrefill = {
  arrival?: string
  venueId?: number | null
  guestId?: number | null
  notes?: string
}

/**
 * Branchenprofil (clone), rental edition: a new booking on one screen - unit, dates, guest,
 * guests, channel, price - instead of the three-step wizard. Name and price fill themselves:
 * the name is guest and unit, the price comes from the unit's price list and can be overwritten.
 */
export function RentalBookingDialog({
  isOpen,
  onClose,
  onSuccess,
  prefill,
  title = t('Neue Buchung'),
  description
}: {
  isOpen: boolean
  onClose: () => void
  onSuccess: (booking: { id: number; name: string }) => void
  prefill?: RentalBookingPrefill
  title?: string
  description?: string
}) {
  const utils = trpcReact.useUtils()
  const [form, setForm] = useState<BookingFormValues>(EMPTY_BOOKING_FORM)
  const [guestId, setGuestId] = useState<number | null>(null)
  const [status, setStatus] = useState<'confirmed' | 'pending'>('confirmed')
  const [price, setPrice] = useState('')
  const [notes, setNotes] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [newGuest, setNewGuest] = useState<string | null>(null)

  // Prefill each time the window opens (state adjustment during render)
  const [wasOpen, setWasOpen] = useState(false)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) {
      setForm({
        ...EMPTY_BOOKING_FORM,
        arrival: prefill?.arrival ?? '',
        venueId: prefill?.venueId ?? null
      })
      setGuestId(prefill?.guestId ?? null)
      setStatus('confirmed')
      setPrice('')
      setNotes(prefill?.notes ?? '')
      setProblem(null)
    }
  }

  const guests = trpcReact.rental.guests.useQuery(undefined, { enabled: isOpen })
  const input = bookingInputOf(form)
  const quote = trpcReact.rental.quoteFor.useQuery(
    'stay' in input
      ? {
          venueId: input.venueId,
          arrival: input.arrival,
          departure: input.stay.departure,
          adults: input.stay.adults,
          childrenAges: input.stay.childrenAges,
          pets: input.stay.pets
        }
      : {
          venueId: 1,
          arrival: '2000-01-01',
          departure: '2000-01-02',
          adults: 0,
          childrenAges: [],
          pets: 0
        },
    { enabled: isOpen && 'stay' in input }
  ).data
  const listPrice = 'stay' in input ? (quote?.totalCents ?? null) : null

  const create = trpcReact.rental.createBooking.useMutation({
    onSuccess: (booking) => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      toast.success(t('Buchung gespeichert'), { description: booking.name })
      onSuccess(booking)
      onClose()
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht gespeichert werden'), { description: error.message })
  })

  const submit = (): void => {
    if ('error' in input) return setProblem(input.error)
    if (guestId === null) return setProblem(t('Bitte einen Gast wählen oder neu anlegen.'))
    const priceCents = centsOf(price)
    if (priceCents === undefined)
      return setProblem(t('Preis bitte in Euro, z. B. 840 oder 840,50.'))
    setProblem(null)
    create.mutate({
      venueId: input.venueId,
      arrival: input.arrival,
      stay: input.stay,
      guestId,
      status,
      priceCents,
      notes: notes.trim()
    })
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {description ??
                t('Alles auf einer Seite. Preis und Name der Buchung ergänzt Bookingium selbst.')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            <BookingFields values={form} onChange={setForm} />

            <section className="space-y-2">
              <Label>{t('Gast')}</Label>
              <EntityCombobox
                items={(guests.data ?? []).map((guest) => ({
                  id: guest.id,
                  label: guest.city ? `${guest.name} (${guest.city})` : guest.name
                }))}
                value={guestId}
                onChange={setGuestId}
                placeholder={t('Gast suchen…')}
                searchPlaceholder={t('Name eingeben…')}
                emptyText={t('Kein Gast mit diesem Namen.')}
                onCreateNew={(query) => setNewGuest(query)}
                createNewLabel={t('Neuen Gast anlegen')}
                isLoading={guests.isLoading}
              />
              {guestId === null && (
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0"
                  onClick={() => setNewGuest('')}
                >
                  {t('+ Neuen Gast anlegen')}
                </Button>
              )}
            </section>

            <section className="space-y-2">
              <Label htmlFor="booking-price">{t('Preis für den Aufenthalt')}</Label>
              <p className="text-sm text-muted-foreground">
                {!('stay' in input)
                  ? t('Bookingium rechnet den Preis aus, sobald Unterkunft und Daten gewählt sind.')
                  : listPrice !== null
                    ? t('Laut Preisliste: {{amount}}. Nur ausfüllen, wenn der Preis abweicht.', {
                        amount: formatMoney(listPrice / 100, 'EUR')
                      })
                    : t(
                        'Für diese Unterkunft ist keine Preisliste hinterlegt: bitte den Preis eintragen.'
                      )}
              </p>
              <div className="flex max-w-xs items-center gap-2">
                <Input
                  id="booking-price"
                  inputMode="decimal"
                  placeholder={
                    listPrice !== null ? (listPrice / 100).toFixed(2).replace('.', ',') : ''
                  }
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
                <span className="whitespace-nowrap text-sm text-muted-foreground">
                  {t('€ (inkl. MwSt.)')}
                </span>
              </div>
            </section>

            <section className="space-y-2">
              <Label>{t('Stand')}</Label>
              <ChoiceButtons
                label={t('Stand')}
                options={[
                  { value: 'confirmed', label: t('Fest gebucht') },
                  { value: 'pending', label: t('Nur angefragt / reserviert') }
                ]}
                value={status}
                onChange={setStatus}
              />
            </section>

            <section className="space-y-2">
              <Label htmlFor="booking-notes">{t('Notiz (optional)')}</Label>
              <Textarea
                id="booking-notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t('z. B. Babybett gewünscht, kommt mit dem Zug')}
              />
            </section>
          </div>

          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t('Abbrechen')}
            </Button>
            <Button onClick={submit} disabled={create.isPending} size="lg">
              {create.isPending ? t('Wird gespeichert…') : t('Buchung speichern')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GuestCreateDialog
        open={newGuest !== null}
        prefillName={newGuest ?? ''}
        onClose={() => setNewGuest(null)}
        onCreated={(guest) => setGuestId(guest.id)}
      />
    </>
  )
}
