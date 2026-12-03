// Branchenprofil (clone), rental edition: the booking form as it is held while typing - unit,
// arrival and departure, guests counted with + and -, one age per child, channel - and what is
// stored from it. Pure, shared by the new-booking window and the booking page.

import type {
  RentalChannel,
  RentalGuestDto,
  RentalStayDto,
  RentalStayInput
} from '../../../../main/rental/stay'
import { nextDay, RentalGuestInput } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

export type BookingFormValues = {
  venueId: number | null
  arrival: string
  departure: string
  adults: number
  /** One entry per child, its age as typed */
  childAges: string[]
  pets: number
  channel: RentalChannel
  channelRef: string
}

export const EMPTY_BOOKING_FORM: BookingFormValues = {
  venueId: null,
  arrival: '',
  departure: '',
  adults: 2,
  childAges: [],
  pets: 0,
  channel: 'direct',
  channelRef: ''
}

/** The form of a stored booking; without a stay it counts as one night for two */
export function bookingFormOf(
  booking: { venueId: number | null; arrival: string },
  stay: RentalStayDto | null
): BookingFormValues {
  return {
    venueId: booking.venueId,
    arrival: booking.arrival,
    departure: stay?.departure ?? nextDay(booking.arrival),
    adults: stay?.adults ?? 2,
    childAges: (stay?.childrenAges ?? []).map(String),
    pets: stay?.pets ?? 0,
    channel: stay?.channel ?? 'direct',
    channelRef: stay?.channelRef ?? ''
  }
}

/** The unit, arrival and stay to store, or the first problem in plain words */
export function bookingInputOf(
  values: BookingFormValues
): { venueId: number; arrival: string; stay: RentalStayInput } | { error: string } {
  if (values.venueId === null) return { error: t('Bitte eine Unterkunft wählen.') }
  if (!values.arrival) return { error: t('Bitte die Anreise eintragen.') }
  if (!values.departure) return { error: t('Bitte die Abreise eintragen.') }
  if (values.departure <= values.arrival) {
    return { error: t('Die Abreise muss nach der Anreise liegen.') }
  }
  const ages = values.childAges.map((age) => (age.trim() === '' ? NaN : Number(age)))
  if (ages.some((age) => !Number.isInteger(age) || age < 0 || age > 17)) {
    return { error: t('Bitte bei jedem Kind das Alter eintragen (0 bis 17).') }
  }
  if (values.adults + ages.length === 0) return { error: t('Bitte mindestens eine Person.') }
  return {
    venueId: values.venueId,
    arrival: values.arrival,
    stay: {
      departure: values.departure,
      adults: values.adults,
      childrenAges: ages,
      pets: values.pets,
      channel: values.channel,
      channelRef: values.channelRef.trim()
    }
  }
}

/** Euros as typed ("840", "840,50") to cents; null for empty, undefined when not an amount */
export function centsOf(text: string): number | null | undefined {
  const clean = text.trim().replace(/\s|€/g, '')
  if (!clean) return null
  // "1.200" is twelve hundred (German thousands dot), "840.50" a decimal point
  const thousands = !clean.includes(',') && /^\d{1,3}(\.\d{3})+$/.test(clean)
  const normal =
    clean.includes(',') || thousands ? clean.replace(/\./g, '').replace(',', '.') : clean
  const amount = Number(normal)
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : undefined
}

/** What the guest pays, from the booking's net price and VAT rate; null without a price */
export function grossCentsOf(booking: {
  guaranteeAmount: number | null
  guaranteeVatRate: number | null
}): number | null {
  return booking.guaranteeAmount === null
    ? null
    : Math.round(booking.guaranteeAmount * (100 + (booking.guaranteeVatRate ?? 0)))
}

/** The editable part of a stored guest */
export function guestInputOf(guest: RentalGuestDto): RentalGuestInput {
  const { name, street, zipCode, city, country, email, phone } = guest
  const { birthDate, nationality, idDocument, companions } = guest
  return {
    name,
    street,
    zipCode,
    city,
    country,
    email,
    phone,
    birthDate,
    nationality,
    idDocument,
    companions
  }
}

/** The first problem of a guest form in plain words, or null when it can be saved */
export function guestProblem(values: RentalGuestInput): string | null {
  const parsed = RentalGuestInput.safeParse(values)
  if (parsed.success) return null
  return parsed.error.issues[0]?.path[0] === 'email'
    ? t('Die E-Mail-Adresse sieht nicht richtig aus.')
    : t('Bitte den Namen des Gastes eintragen.')
}
