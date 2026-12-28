import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  CheckCircle2,
  Circle,
  FileText,
  IdCard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EntityCombobox } from '@/components/ui/entity-combobox'
import { InvoiceEditSheet } from '@/components/invoice/InvoiceEditSheet'
import { InvoiceStatusBadge } from '@/components/invoice/InvoiceStatusBadge'
import { useEventSteps } from '@/hooks/useEventSteps'
import { openDocument } from '@/components/documents/documentFiles'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { confirmAction } from '@/lib/confirm'
import { localIsoDate } from '@/lib/followUps'
import { formatMoney, invoiceNumberLabel } from '@/lib/invoiceLabels'
import { cn, formatShortDate } from '@/lib/utils'
import { BookingFields } from './BookingFields'
import { GuestFields } from './GuestFields'
import { CostBreakdown } from './CostBreakdown'
import { NightStrip } from './NightStrip'
import { UnitName } from './UnitDot'
import { ConflictNotice, StayWarning } from './StayNotices'
import { CHANNEL_LABELS, guestsText, stayLimitProblems } from './stayForm'
import { confirmConflicts } from './conflicts'
import {
  bookingFormOf,
  bookingInputOf,
  centsOf,
  grossCentsOf,
  guestInputOf,
  guestProblem,
  type BookingFormValues
} from './bookingForm'
import {
  addDaysIso,
  transferCents,
  invoicedGross,
  channelsToBlock,
  COMMISSION_CHANNELS,
  guestAddressLine,
  nextDay,
  SELF_PAID_CHANNELS,
  type RentalGuestDto,
  type RentalGuestInput,
  type RentalStayDto
} from '../../../../main/rental/stay'
import { currentEdition } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')

const euros = (cents: number | null): string =>
  cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',')

/** A section of the booking page: a heading, an optional action, the content */
export function Section({
  title,
  action,
  children,
  className
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-xl border bg-card p-5', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function EditButton({
  onClick,
  label = t('Ändern')
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <Button size="sm" variant="outline" className="gap-1.5" onClick={onClick}>
      <Pencil className="h-3.5 w-3.5" />
      {label}
    </Button>
  )
}

function SaveCancel({
  onSave,
  onCancel,
  saving
}: {
  onSave: () => void
  onCancel: () => void
  saving: boolean
}) {
  return (
    <div className="flex gap-2">
      <Button onClick={onSave} disabled={saving}>
        {t('Speichern')}
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        {t('Abbrechen')}
      </Button>
    </div>
  )
}

type Booking = {
  id: number
  date: string
  status: string
  venueId: number | null
  venueName: string | null
  bandId: number
  guaranteeAmount: number | null
  guaranteeVatRate: number | null
  deposits: Array<{ amount: number; dueDate: string | null }>
}

/**
 * What is to do for a booking, as ticks: blocked in the other channels, paid, arrival time,
 * Meldeschein, invoice. Only the steps that apply show; each one is ticked right here.
 */
export function BookingChecklist({
  booking,
  stay,
  hasIssuedInvoice
}: {
  booking: Booking
  stay: RentalStayDto | null
  hasIssuedInvoice: boolean
}) {
  const utils = trpcReact.useUtils()
  const steps = useEventSteps(booking.id)
  const unit = trpcReact.rental.getUnit.useQuery(booking.venueId ?? 0, {
    enabled: booking.venueId !== null
  }).data
  const quote = trpcReact.rental.quote.useQuery(booking.id).data
  // A tick flips at once; the stored state takes over once the save is back
  const [flipped, setFlipped] = useState<Record<string, boolean>>({})
  const refresh = (): void => {
    void utils.rental.invalidate().then(() => setFlipped({}))
    void utils.dashboard.openItems.invalidate()
  }
  const onError = (error: { message: string }): void =>
    void toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  const mark = trpcReact.rental.markStay.useMutation({ onSettled: refresh, onError })
  const settleArrival = trpcReact.rental.settleArrivalTime.useMutation({
    onSettled: refresh,
    onError
  })
  const saveDetails = trpcReact.rental.saveStayDetails.useMutation({ onSettled: refresh, onError })

  if (!stay) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('Erst Abreise und Gäste eintragen, dann zeigt die Liste, was zu tun ist.')}
      </p>
    )
  }
  const today = localIsoDate()
  const due = booking.deposits[0]?.dueDate ?? null
  const otherChannels = channelsToBlock(unit?.channels ?? [], stay.channel)
  // Without a price nobody knows the amount yet
  const transfer = transferCents(stay.channel, { ...stay, taxCents: quote?.taxCents ?? null })
  const paid = steps.done.get('deposit')
  const paymentDetail = (day: string | null): string =>
    [
      stay.grossCents !== null || COMMISSION_CHANNELS.includes(stay.channel) ? money(transfer) : '',
      paid
        ? t('vermerkt am {{date}}', { date: formatShortDate(paid) })
        : day
          ? t('fällig am {{date}}', { date: formatShortDate(day) })
          : ''
    ]
      .filter(Boolean)
      .join(', ')
  const items: Array<{
    key: string
    label: string
    detail?: string
    done: boolean
    late?: boolean
    toggle?: (done: boolean) => void
  }> = []
  if (otherChannels.length > 0) {
    items.push({
      key: 'block',
      label: t('In den anderen Kanälen gesperrt'),
      detail: otherChannels.map((channel) => CHANNEL_LABELS[channel]).join(', '),
      done: stay.blockedAt !== null,
      late: stay.blockedAt === null,
      toggle: (done) =>
        mark.mutate({ dealMemoId: booking.id, what: 'blocked', day: done ? today : null })
    })
  }
  if (stay.releases.length > 0) {
    items.push({
      key: 'release',
      label: t('In den anderen Kanälen wieder freigegeben'),
      detail: stay.releases
        .map(({ unit, from, to }) => `${unit}, ${formatShortDate(from)} – ${formatShortDate(to)}`)
        .join('; '),
      done: false,
      late: true,
      toggle: () => mark.mutate({ dealMemoId: booking.id, what: 'released', day: today })
    })
  }
  if (SELF_PAID_CHANNELS.includes(stay.channel)) {
    items.push({
      key: 'paid',
      label: t('Zahlung erhalten'),
      detail: paymentDetail(due) || undefined,
      done: paid !== undefined,
      late: paid === undefined && due !== null && due < today,
      toggle: (done) => steps.set('deposit', done)
    })
  } else if (COMMISSION_CHANNELS.includes(stay.channel)) {
    items.push({
      key: 'paid',
      label: t('Bezahlt über {{channel}}', { channel: CHANNEL_LABELS[stay.channel] }),
      detail: t('Der Kanal zahlt nach der Abreise aus.'),
      done: true
    })
    if (transfer > 0) {
      const day = addDaysIso(booking.date, -(unit?.paymentDaysBefore ?? 7))
      items.push({
        key: 'transfer',
        label: stay.petFeeCents
          ? t('Kurbeitrag und Aufpreis Haustier erhalten')
          : t('Kurbeitrag erhalten'),
        detail: paymentDetail(day),
        done: paid !== undefined,
        late: paid === undefined && day < today,
        toggle: (done) => steps.set('deposit', done)
      })
    }
  }
  items.push({
    key: 'arrival',
    label: t('Ankunftszeit vereinbart'),
    detail: stay.arrivalTime || undefined,
    done: stay.arrivalTime !== '',
    toggle: (done) =>
      done
        ? settleArrival.mutate(booking.id)
        : saveDetails.mutate({
            dealMemoId: booking.id,
            details: {
              arrivalTime: '',
              guestAddress: stay.guestAddress,
              travellers: stay.travellers,
              commissionCents: stay.commissionCents,
              cancellationFeeCents: stay.cancellationFeeCents
            }
          })
  })
  // A Verwaltung that does the Meldeschein leaves nothing to tick here
  if (!unit?.registrationByManager)
    items.push({
      key: 'registration',
      label: t('Meldeschein ausgefüllt'),
      detail: stay.registeredAt
        ? formatShortDate(stay.registeredAt)
        : t('am Anreisetag mit den Gästen'),
      done: stay.registeredAt !== null,
      late: stay.registeredAt === null && booking.date <= today,
      toggle: (done) =>
        mark.mutate({ dealMemoId: booking.id, what: 'registered', day: done ? today : null })
    })
  const invoiceTicked = steps.done.get('invoice')
  items.push({
    key: 'invoice',
    label: t('Rechnung gestellt'),
    detail: hasIssuedInvoice
      ? t('siehe Zahlung')
      : invoiceTicked
        ? t('außerhalb erledigt')
        : t('unten bei „Zahlung“ erstellen'),
    done: hasIssuedInvoice || invoiceTicked !== undefined,
    toggle: hasIssuedInvoice ? undefined : (done) => steps.set('invoice', done)
  })

  const doneCount = items.filter((item) => flipped[item.key] ?? item.done).length
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground">
          {t('{{done}} von {{all}} erledigt', { done: doneCount, all: items.length })}
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className="h-full rounded-full bg-emerald-600 transition-[width]"
            style={{ width: `${(doneCount / items.length) * 100}%` }}
          />
        </div>
      </div>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.key}>
            <label
              className={cn(
                'flex items-start gap-3 rounded-md px-2 py-2',
                item.toggle && 'cursor-pointer hover:bg-muted/60'
              )}
            >
              {item.toggle ? (
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
                  checked={flipped[item.key] ?? item.done}
                  onChange={(event) => {
                    const done = event.target.checked
                    setFlipped((old) => ({ ...old, [item.key]: done }))
                    item.toggle?.(done)
                  }}
                />
              ) : item.done ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0">
                <span
                  className={cn(
                    'block',
                    (flipped[item.key] ?? item.done) && 'text-muted-foreground line-through'
                  )}
                >
                  {item.label}
                </span>
                {item.detail && (
                  <span
                    className={cn(
                      'block text-sm',
                      item.late
                        ? 'font-medium text-amber-700 dark:text-amber-400'
                        : 'text-muted-foreground'
                    )}
                  >
                    {item.detail}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Unit, dates, guests and channel: read, or changed in one form with the guest */
export function StaySection({ booking, stay }: { booking: Booking; stay: RentalStayDto | null }) {
  const utils = trpcReact.useUtils()
  const [form, setForm] = useState<BookingFormValues | null>(null)
  const [guestId, setGuestId] = useState<number>(booking.bandId)
  const [problem, setProblem] = useState<string | null>(null)
  const guests = trpcReact.rental.guests.useQuery(undefined, { enabled: form !== null })
  const limits = trpcReact.rental.unitLimits.useQuery(booking.venueId ?? 0, {
    enabled: booking.venueId !== null
  }).data
  const refresh = (): void => {
    void utils.dealMemo.invalidate()
    void utils.rental.invalidate()
    void utils.dashboard.invalidate()
  }
  const reprice = trpcReact.rental.setPrice.useMutation({
    onSuccess: () => {
      refresh()
      toast.success(t('Preis gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Preis konnte nicht gespeichert werden'), { description: error.message })
  })
  const save = trpcReact.rental.updateBooking.useMutation({
    onSuccess: async (question) => {
      refresh()
      setForm(null)
      toast.success(t('Buchung gespeichert'))
      if (!question) return
      const accepted = await confirmAction({
        title: t('Preis anpassen?'),
        description:
          t('Bisher {{old}}, nach der Preisliste jetzt {{new}}.', {
            old: money(question.oldCents),
            new: money(question.newCents)
          }) +
          (question.paid
            ? ' ' +
              t(
                'Die Zahlung ist schon als erhalten vermerkt; die Differenz bitte mit dem Gast klären.'
              )
            : ''),
        confirmLabel: t('Neuen Preis übernehmen'),
        cancelLabel: t('Preis behalten')
      })
      if (accepted) reprice.mutate({ dealMemoId: booking.id, grossCents: question.newCents })
    },
    onError: (error) =>
      toast.error(t('Buchung konnte nicht gespeichert werden'), { description: error.message })
  })
  const departure = stay?.departure ?? nextDay(booking.date)

  if (form) {
    const submit = async (): Promise<void> => {
      const input = bookingInputOf(form)
      if ('error' in input) return setProblem(input.error)
      setProblem(null)
      const { venueId, arrival, stay: next } = input
      const conflicts = await utils.rental.findConflicts.fetch(
        { venueId, arrival, departure: next.departure, excludeId: booking.id },
        { staleTime: 0 }
      )
      if (!(await confirmConflicts(conflicts))) return
      save.mutate({ dealMemoId: booking.id, guestId, ...input })
    }
    return (
      <Section title={t('Aufenthalt')}>
        <div className="space-y-5">
          <BookingFields values={form} onChange={setForm} excludeId={booking.id} />
          <div className="max-w-md space-y-1.5">
            <Label>{t('Gast')}</Label>
            <EntityCombobox
              items={(guests.data ?? []).map((guest) => ({ id: guest.id, label: guest.name }))}
              value={guestId}
              onChange={(id) => id !== null && setGuestId(id)}
              placeholder={t('Gast suchen…')}
              isLoading={guests.isLoading}
            />
          </div>
          {problem && <p className="text-sm text-destructive">{problem}</p>}
          <SaveCancel
            saving={save.isPending}
            onSave={() => void submit()}
            onCancel={() => {
              setForm(null)
              setProblem(null)
            }}
          />
        </div>
      </Section>
    )
  }

  return (
    <Section
      title={t('Aufenthalt')}
      action={
        <EditButton
          onClick={() => {
            setGuestId(booking.bandId)
            setForm(bookingFormOf({ venueId: booking.venueId, arrival: booking.date }, stay))
          }}
        />
      }
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t('Unterkunft')}</dt>
        <dd className="font-medium">
          {booking.venueName ? (
            <UnitName venueId={booking.venueId} name={booking.venueName} />
          ) : (
            t('keine gewählt')
          )}
        </dd>
        <dt className="text-muted-foreground">{t('Zeitraum')}</dt>
        <dd className="tabular-nums">
          {formatShortDate(booking.date)} – {formatShortDate(departure)}
          <span className="text-muted-foreground">
            {' · '}
            {(stay?.nights ?? 1) === 1
              ? t('1 Nacht')
              : t('{{count}} Nächte', { count: stay?.nights ?? 1 })}
          </span>
          <div className="mt-1.5">
            <NightStrip arrival={booking.date} departure={departure} />
          </div>
        </dd>
        <dt className="text-muted-foreground">{t('Gäste')}</dt>
        <dd>{stay ? guestsText(stay) : t('noch nicht eingetragen')}</dd>
        <dt className="text-muted-foreground">{t('Gebucht über')}</dt>
        <dd>
          {stay ? CHANNEL_LABELS[stay.channel] : '–'}
          {stay?.channelRef && (
            <span className="text-muted-foreground tabular-nums"> · {stay.channelRef}</span>
          )}
        </dd>
        <OriginalConfirmation dealMemoId={booking.id} />
      </dl>
      <div className="mt-3 space-y-2">
        {stay && limits && <StayWarning problems={stayLimitProblems(stay, limits, stay.nights)} />}
        {booking.venueId !== null && (
          <ConflictNotice
            venueId={booking.venueId}
            arrival={booking.date}
            departure={departure}
            excludeId={booking.id}
          />
        )}
      </div>
    </Section>
  )
}

/** The confirmation letter the booking was read from, to compare; nothing without one */
function OriginalConfirmation({ dealMemoId }: { dealMemoId: number }) {
  const documents = trpcReact.document.listByOwner.useQuery({
    ownerType: 'event',
    ownerId: dealMemoId
  }).data
  const originals = (documents ?? []).filter((doc) => doc.documentType === 'booking_confirmation')
  if (originals.length === 0) return null
  return (
    <>
      <dt className="text-muted-foreground">{t('Original')}</dt>
      <dd className="space-y-1">
        {originals.map((doc) => (
          <button
            key={doc.id}
            type="button"
            className="flex items-center gap-1.5 text-left text-primary hover:underline"
            onClick={() => void openDocument(doc.filePath)}
          >
            <FileText className="h-4 w-4 shrink-0" />
            {doc.displayName ?? doc.fileName}
          </button>
        ))}
      </dd>
    </>
  )
}

/** The guest's name and contact data, changed right here */
export function GuestSection({ guest }: { guest: RentalGuestDto }) {
  const utils = trpcReact.useUtils()
  const [form, setForm] = useState<RentalGuestInput | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const save = trpcReact.rental.saveGuest.useMutation({
    onSuccess: () => {
      void utils.rental.invalidate()
      void utils.band.invalidate()
      void utils.dealMemo.invalidate()
      setForm(null)
      toast.success(t('Gast gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Gast konnte nicht gespeichert werden'), { description: error.message })
  })
  if (form) {
    return (
      <Section title={t('Gast')}>
        <div className="space-y-4">
          <GuestFields values={form} onChange={setForm} idPrefix="booking-guest" registration />
          {problem && <p className="text-sm text-destructive">{problem}</p>}
          <SaveCancel
            saving={save.isPending}
            onCancel={() => setForm(null)}
            onSave={() => {
              const found = guestProblem(form)
              setProblem(found)
              if (!found) save.mutate({ id: guest.id, guest: form })
            }}
          />
        </div>
      </Section>
    )
  }
  const address = guestAddressLine(guest)
  const identity = [
    guest.birthDate && t('geb. {{date}}', { date: formatShortDate(guest.birthDate) }),
    guest.nationality,
    guest.idDocument && t('Ausweis {{number}}', { number: guest.idDocument })
  ]
    .filter(Boolean)
    .join(' · ')
  const companions = guest.companions.split('\n').filter((line) => line.trim()).length
  return (
    <Section title={t('Gast')} action={<EditButton onClick={() => setForm(guestInputOf(guest))} />}>
      <div className="space-y-2 text-sm">
        <Link
          to="/band/$bandId"
          params={{ bandId: String(guest.id) }}
          className="text-base font-medium hover:underline"
        >
          {guest.name}
        </Link>
        <ContactLine
          icon={<Phone className="h-4 w-4" />}
          value={guest.phone}
          missing={t('kein Telefon')}
        />
        <ContactLine
          icon={<Mail className="h-4 w-4" />}
          value={guest.email}
          missing={t('keine E-Mail')}
        />
        <ContactLine
          icon={<MapPin className="h-4 w-4" />}
          value={address}
          missing={t('keine Adresse')}
        />
        {currentEdition() === 'rental' && (
          <ContactLine
            icon={<IdCard className="h-4 w-4" />}
            value={identity}
            missing={t('kein Geburtsdatum, keine Staatsangehörigkeit')}
          />
        )}
        {companions > 0 && (
          <ContactLine
            icon={<Users className="h-4 w-4" />}
            value={t('{{count}} Mitreisende hinterlegt', { count: companions })}
            missing=""
          />
        )}
      </div>
    </Section>
  )
}

function ContactLine({
  icon,
  value,
  missing
}: {
  icon: React.ReactNode
  value: string
  missing: string
}) {
  return (
    <p className={cn('flex items-center gap-2', !value && 'text-muted-foreground')}>
      <span className="text-muted-foreground">{icon}</span>
      {value || missing}
    </p>
  )
}

/** Price, Kurbeitrag and the invoices of a booking; `job`: a general edition job, no stay */
export function PaymentSection({
  booking,
  stay,
  job = false,
  priceFromLines = false
}: {
  booking: Booking
  stay: RentalStayDto | null
  job?: boolean
  /** The price is the sum of the offer's lines, and changed there */
  priceFromLines?: boolean
}) {
  const utils = trpcReact.useUtils()
  const [price, setPrice] = useState<string | null>(null)
  const [petFee, setPetFee] = useState('')
  const [tax, setTax] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [openInvoiceId, setOpenInvoiceId] = useState<number | null>(null)
  const quote = trpcReact.rental.quote.useQuery(booking.id).data
  const invoices = trpcReact.invoice.getByDealMemoId.useQuery(booking.id)
  // A job's price is net (as its window asks for it), a stay's includes VAT
  const gross =
    job && booking.guaranteeAmount !== null
      ? Math.round(booking.guaranteeAmount * 100)
      : (stay?.grossCents ?? grossCentsOf(booking))
  const billed =
    job || gross === null || booking.guaranteeVatRate === null
      ? null
      : invoicedGross(gross, booking.guaranteeVatRate)
  const jobVatRate = trpcReact.rental.jobVatRate.useQuery(undefined, { enabled: job }).data
  const priceSaved = {
    onSuccess: () => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      setPrice(null)
      toast.success(t('Preis gespeichert'))
    },
    onError: (error: { message: string }) =>
      toast.error(t('Preis konnte nicht gespeichert werden'), { description: error.message })
  }
  const savePrice = trpcReact.rental.setPrice.useMutation(priceSaved)
  const saveNet = trpcReact.dealMemo.update.useMutation(priceSaved)
  const onInvoiceError = (error: { message: string }): void =>
    void toast.error(t('Rechnung konnte nicht erstellt werden'), { description: error.message })
  const createInvoice = trpcReact.invoice.createForDealMemo.useMutation({
    onSuccess: (created) => {
      void utils.invoice.invalidate()
      void utils.dashboard.invalidate()
      setOpenInvoiceId(created.id)
      toast.success(t('Rechnungsentwurf angelegt'))
    },
    onError: onInvoiceError
  })

  // The lines are read when the draft is made: price and stay may have changed a moment ago
  const invoiceBooking = async (): Promise<void> => {
    let lines: Awaited<ReturnType<typeof utils.rental.invoiceLines.fetch>>
    try {
      lines = await utils.rental.invoiceLines.fetch(booking.id, { staleTime: 0 })
    } catch (error) {
      onInvoiceError(error instanceof Error ? error : new Error(String(error)))
      return
    }
    if (lines && lines.lineItems.length === 0) {
      toast.error(t('Bitte zuerst die Stornogebühr eintragen.'))
      return
    }
    createInvoice.mutate({
      dealMemoId: booking.id,
      companyId: null,
      status: 'draft',
      currency: 'EUR',
      totalAmount: 0,
      notes: '',
      ...(lines ? { ...lines, recipientKind: 'band' as const } : {})
    })
  }

  return (
    <Section title={t('Zahlung')}>
      <div className="space-y-4">
        {price !== null ? (
          <div className="space-y-2">
            <Label htmlFor="booking-gross">
              {job ? t('Preis (netto)') : t('Preis für den Aufenthalt (inkl. MwSt.)')}
            </Label>
            <div className="flex max-w-xs items-center gap-2">
              <Input
                id="booking-gross"
                inputMode="decimal"
                value={price}
                autoFocus
                onChange={(event) => setPrice(event.target.value)}
              />
              <span className="text-sm text-muted-foreground">{job ? t('€ netto') : '€'}</span>
            </div>
            {stay && !job && (
              <div className="flex flex-wrap gap-4">
                {stay.pets > 0 && (
                  <div className="w-44 space-y-1.5">
                    <Label htmlFor="booking-gross-pets">{t('davon Aufpreis Haustier')}</Label>
                    <Input
                      id="booking-gross-pets"
                      inputMode="decimal"
                      value={petFee}
                      onChange={(event) => setPetFee(event.target.value)}
                    />
                  </div>
                )}
                <div className="w-44 space-y-1.5">
                  <Label htmlFor="booking-gross-tax">{t('Kurbeitrag (zusätzlich)')}</Label>
                  <Input
                    id="booking-gross-tax"
                    inputMode="decimal"
                    placeholder={stay.taxCents === null ? euros(quote?.taxCents ?? null) : ''}
                    value={tax}
                    onChange={(event) => setTax(event.target.value)}
                  />
                </div>
              </div>
            )}
            {problem && <p className="text-sm text-destructive">{problem}</p>}
            <SaveCancel
              saving={savePrice.isPending || saveNet.isPending}
              onCancel={() => setPrice(null)}
              onSave={() => {
                const cents = centsOf(price)
                const petFeeCents = centsOf(petFee)
                const taxCents = centsOf(tax)
                if (cents === undefined || petFeeCents === undefined || taxCents === undefined)
                  return setProblem(t('Preis bitte in Euro, z. B. 840 oder 840,50.'))
                setProblem(null)
                if (job) {
                  saveNet.mutate({
                    id: booking.id,
                    guaranteeAmount: cents === null ? null : cents / 100,
                    guaranteeVatRate: booking.guaranteeVatRate ?? jobVatRate ?? null
                  })
                } else {
                  savePrice.mutate({
                    dealMemoId: booking.id,
                    grossCents: cents,
                    ...(stay ? { parts: { petFeeCents, taxCents } } : {})
                  })
                }
              }}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            {stay && !job && gross !== null && (
              <div className="w-full max-w-sm">
                <CostBreakdown
                  channel={stay.channel}
                  grossCents={gross}
                  petFeeCents={stay.petFeeCents}
                  taxCents={quote?.taxCents ?? null}
                />
              </div>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              {stay && !job && gross !== null ? (
                quote?.totalCents != null &&
                quote.totalCents !== gross && (
                  <dd className="col-span-2 text-muted-foreground">
                    {t('Preisliste: {{amount}}', { amount: money(quote.totalCents) })}
                  </dd>
                )
              ) : (
                <>
                  <dt className="text-muted-foreground">{t('Preis')}</dt>
                  <dd className="text-base font-semibold tabular-nums">
                    {gross === null ? t('noch kein Preis') : money(gross)}
                    {job && gross !== null && (
                      <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                        {t('netto')}
                      </span>
                    )}
                  </dd>
                </>
              )}
              {booking.deposits[0]?.dueDate &&
                stay &&
                SELF_PAID_CHANNELS.includes(stay.channel) && (
                  <>
                    <dt className="text-muted-foreground">{t('Fällig')}</dt>
                    <dd className="tabular-nums">{formatShortDate(booking.deposits[0].dueDate)}</dd>
                  </>
                )}
            </dl>
            {priceFromLines ? (
              <span className="text-sm text-muted-foreground">{t('Summe der Positionen')}</span>
            ) : (
              <EditButton
                label={t('Preis ändern')}
                onClick={() => {
                  setPrice(euros(gross))
                  setPetFee(euros(stay?.petFeeCents ?? null))
                  setTax(euros(stay?.taxCents ?? null))
                }}
              />
            )}
          </div>
        )}

        {price === null && billed !== null && billed !== gross && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {t(
              'Die Rechnung lautet wegen der gerundeten MwSt. auf {{amount}}. Mit {{amount}} als Preis stimmen Bestätigung und Rechnung überein.',
              { amount: money(billed) }
            )}
          </p>
        )}

        <div className="space-y-2 border-t pt-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium">{t('Rechnungen')}</h3>
            <Button
              size="sm"
              disabled={createInvoice.isPending}
              onClick={() => void invoiceBooking()}
            >
              {t('+ Rechnung erstellen')}
            </Button>
          </div>
          {(invoices.data?.length ?? 0) === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-4 w-4" />
              {job
                ? t('Noch keine Rechnung. Bookingium füllt sie mit Kunde und Preis vor.')
                : t(
                    'Noch keine Rechnung. Bookingium füllt sie mit Gast, Zeitraum und Kurbeitrag vor.'
                  )}
            </p>
          ) : (
            <ul className="space-y-2">
              {(invoices.data ?? []).map((invoice) => (
                <li key={invoice.id}>
                  <button
                    type="button"
                    onClick={() => setOpenInvoiceId(invoice.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left hover:bg-muted/60"
                  >
                    <span className="text-sm">
                      <span className="font-medium">
                        {invoiceNumberLabel(invoice.invoiceNumber)}
                      </span>
                      <span className="text-muted-foreground">
                        {' '}
                        · {formatShortDate(invoice.issueDate)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <InvoiceStatusBadge
                        status={invoice.status}
                        kind={invoice.kind}
                        cancelsInvoiceNumber={invoice.cancelsInvoiceNumber}
                      />
                      <span className="text-sm font-semibold tabular-nums">
                        {formatMoney(invoice.totalAmount, invoice.currency)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <InvoiceEditSheet invoiceId={openInvoiceId} onClose={() => setOpenInvoiceId(null)} />
    </Section>
  )
}
