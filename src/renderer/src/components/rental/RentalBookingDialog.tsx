import { useEffect, useState } from 'react'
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
import { confirmConflicts } from './conflicts'
import { CostBreakdown } from './CostBreakdown'
import type { RentalChannel, RentalGuestInput } from '../../../../main/rental/stay'
import type { ConfirmationMatch } from '../../../../main/rental/RentalBookingService'
import type { ReceiptSource } from '../../../../main/api/schemas/receipt.schema'

export type RentalBookingPrefill = {
  arrival?: string
  departure?: string
  channel?: RentalChannel
  venueId?: number | null
  guestId?: number | null
  notes?: string
  /** A Buchungsbestätigung in a mail: read as soon as the window opens */
  confirmation?: Extract<ReceiptSource, { kind: 'attachment' }>
}

const euros = (cents: number | null): string =>
  cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',')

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
  const [petFee, setPetFee] = useState('')
  const [tax, setTax] = useState('')
  // The confirmation the window was filled from, and whether it updates the stored booking
  const [read, setRead] = useState<{ found: ConfirmationMatch; source: ReceiptSource } | null>(null)
  const [updating, setUpdating] = useState(false)
  const [notes, setNotes] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [newGuest, setNewGuest] = useState<string | null>(null)
  const [guestPrefill, setGuestPrefill] = useState<RentalGuestInput | undefined>(undefined)

  // Prefill each time the window opens (state adjustment during render)
  const [wasOpen, setWasOpen] = useState(false)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) {
      setForm({
        ...EMPTY_BOOKING_FORM,
        arrival: prefill?.arrival ?? '',
        departure: prefill?.departure ?? '',
        channel: prefill?.channel ?? EMPTY_BOOKING_FORM.channel,
        venueId: prefill?.venueId ?? null
      })
      setGuestId(prefill?.guestId ?? null)
      setStatus('confirmed')
      setPrice('')
      setPetFee('')
      setTax('')
      setRead(null)
      setUpdating(false)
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
  const priceCents = centsOf(price)
  const petFeeCents = form.pets > 0 ? centsOf(petFee) : null
  const taxCents = centsOf(tax)
  const shownPrice = priceCents ?? quote?.totalCents ?? null
  const listPrice = 'stay' in input ? (quote?.totalCents ?? null) : null

  // A Buchungsbestätigung (PDF) fills the window; the host checks it and saves
  const readConfirmation = trpcReact.rental.readConfirmation.useMutation({
    onSuccess: (found, source) => {
      const stored = found.duplicate
      const update = stored?.sameGuest ?? false
      const ages = found.childrenAges.map((age) => (age === null ? '' : String(age)))
      setRead({ found, source })
      setUpdating(update)
      setForm({
        ...EMPTY_BOOKING_FORM,
        venueId: found.venueId,
        arrival: found.arrival,
        departure: found.departure,
        adults: found.adults,
        // Ages the letter leaves out stay as they are stored
        childAges:
          update && ages.includes('') && stored?.childrenAges.length === ages.length
            ? stored.childrenAges.map(String)
            : ages,
        pets: found.pets,
        channel: found.channel ?? 'feratel',
        channelRef: update ? (stored?.channelRef ?? '') : ''
      })
      setPrice(euros(found.priceCents))
      setPetFee(euros(found.petFeeCents || null))
      setTax(euros(found.taxCents || null))
      setNotes('')
      setProblem(
        found.venueId === null
          ? t('Die Unterkunft „{{name}}“ gibt es noch nicht: bitte oben wählen.', {
              name: found.unitName
            })
          : null
      )
      if (update) setGuestId(stored!.guestId)
      else takeGuest(found)
    },
    onError: (error) =>
      toast.error(t('Buchungsbestätigung konnte nicht gelesen werden'), {
        description: error.message
      })
  })
  /** The letter's guest: the stored one, else the window for a new guest */
  const takeGuest = (found: ConfirmationMatch): void => {
    setGuestId(found.guestId)
    if (found.guestId === null && found.guest.name) {
      setGuestPrefill(found.guest)
      setNewGuest(found.guest.name)
    }
  }
  const chooseUpdate = (update: boolean): void => {
    if (!read?.found.duplicate || update === updating) return
    setUpdating(update)
    if (update) setGuestId(read.found.duplicate.guestId)
    else takeGuest(read.found)
  }
  const openPicked = trpcReact.rental.openConfirmation.useMutation()
  const openAttached = trpcReact.mail.attachments.open.useMutation()
  const openOriginal = async (source: ReceiptSource): Promise<void> => {
    try {
      if (source.kind === 'file') await openPicked.mutateAsync(source.path)
      else await openAttached.mutateAsync(source)
    } catch (error) {
      toast.error(t('Original konnte nicht geöffnet werden'), {
        description: error instanceof Error ? error.message : undefined
      })
    }
  }
  const fromMail = isOpen ? prefill?.confirmation : undefined
  const readFromMail = readConfirmation.mutate
  useEffect(() => {
    if (fromMail) readFromMail(fromMail)
  }, [fromMail, readFromMail])
  const pickConfirmation = async (): Promise<void> => {
    const path = await window.api.pickRentalConfirmation()
    if (path) readConfirmation.mutate({ kind: 'file', path })
  }

  const create = trpcReact.rental.createBooking.useMutation({
    onSuccess: (booking) => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      void utils.document.invalidate()
      toast.success(updating ? t('Buchung aktualisiert') : t('Buchung gespeichert'), {
        description: booking.name
      })
      if (!booking.originalKept) {
        toast.error(t('Die Original-Bestätigung konnte nicht abgelegt werden'), {
          description: t('Bitte bei der Buchung unter „Dokumente“ hinzufügen.')
        })
      }
      onSuccess(booking)
      onClose()
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht gespeichert werden'), { description: error.message })
  })

  const submit = async (): Promise<void> => {
    if ('error' in input) return setProblem(input.error)
    if (guestId === null) return setProblem(t('Bitte einen Gast wählen oder neu anlegen.'))
    if (priceCents === undefined || petFeeCents === undefined || taxCents === undefined)
      return setProblem(t('Preis bitte in Euro, z. B. 840 oder 840,50.'))
    setProblem(null)
    const { venueId, arrival, stay } = input
    const updateId = updating ? read?.found.duplicate?.id : undefined
    const conflicts = await utils.rental.findConflicts.fetch(
      { venueId, arrival, departure: stay.departure, excludeId: updateId },
      { staleTime: 0 }
    )
    if (!(await confirmConflicts(conflicts))) return
    create.mutate({
      venueId: input.venueId,
      arrival: input.arrival,
      stay: input.stay,
      guestId,
      status,
      priceCents,
      notes: notes.trim(),
      ...(read || petFeeCents !== null || taxCents !== null
        ? { parts: { petFeeCents, taxCents } }
        : {}),
      original: read?.source,
      updateId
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
            <Button
              type="button"
              variant="outline"
              onClick={() => void pickConfirmation()}
              disabled={readConfirmation.isPending}
            >
              {readConfirmation.isPending
                ? t('Wird gelesen…')
                : t('Aus Buchungsbestätigung (PDF) übernehmen')}
            </Button>

            {read && (
              <Button
                type="button"
                variant="link"
                className="ml-2"
                onClick={() => void openOriginal(read.source)}
              >
                {t('Original ansehen')}
              </Button>
            )}

            {read?.found.duplicate && (
              <section
                role="status"
                className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950"
              >
                <p>
                  {t('Zu dieser Unterkunft und Anreise gibt es schon „{{name}}“.', {
                    name: read.found.duplicate.name
                  })}
                </p>
                <ChoiceButtons
                  label={t('Was soll mit der Bestätigung geschehen?')}
                  options={[
                    {
                      value: 'update',
                      label: t('Bestehende Buchung aktualisieren'),
                      hint: t('Notizen, Dokumente und Rechnungen bleiben')
                    },
                    { value: 'new', label: t('Als neue Buchung anlegen') }
                  ]}
                  value={updating ? 'update' : 'new'}
                  onChange={(choice) => chooseUpdate(choice === 'update')}
                />
              </section>
            )}
            {read && read.found.channel === null && (
              <p role="status" className="text-sm text-amber-700 dark:text-amber-400">
                {t(
                  'In der Bestätigung steht nicht, worüber gebucht wurde: bitte unten „Woher kommt die Buchung?“ prüfen.'
                )}
              </p>
            )}

            <BookingFields
              values={form}
              onChange={setForm}
              excludeId={updating ? read?.found.duplicate?.id : undefined}
            />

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
              <div className="flex flex-wrap gap-4 pt-1">
                {form.pets > 0 && (
                  <div className="w-44 space-y-1.5">
                    <Label htmlFor="booking-pet-fee">{t('davon Aufpreis Haustier')}</Label>
                    <Input
                      id="booking-pet-fee"
                      inputMode="decimal"
                      value={petFee}
                      onChange={(event) => setPetFee(event.target.value)}
                    />
                  </div>
                )}
                <div className="w-44 space-y-1.5">
                  <Label htmlFor="booking-tax">{t('Kurbeitrag (zusätzlich)')}</Label>
                  <Input
                    id="booking-tax"
                    inputMode="decimal"
                    placeholder={'stay' in input ? euros(quote?.taxCents ?? null) : ''}
                    value={tax}
                    onChange={(event) => setTax(event.target.value)}
                  />
                </div>
              </div>
              {shownPrice !== null && petFeeCents !== undefined && taxCents !== undefined && (
                <CostBreakdown
                  channel={form.channel}
                  grossCents={shownPrice}
                  petFeeCents={petFeeCents}
                  taxCents={taxCents ?? quote?.taxCents ?? null}
                />
              )}
            </section>

            {!updating && (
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
            )}

            {!updating && (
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
            )}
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
            <Button onClick={() => void submit()} disabled={create.isPending} size="lg">
              {create.isPending
                ? t('Wird gespeichert…')
                : updating
                  ? t('Buchung aktualisieren')
                  : t('Buchung speichern')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GuestCreateDialog
        open={newGuest !== null}
        prefillName={newGuest ?? ''}
        prefill={guestPrefill}
        onClose={() => {
          setNewGuest(null)
          setGuestPrefill(undefined)
        }}
        onCreated={(guest) => setGuestId(guest.id)}
      />
    </>
  )
}
