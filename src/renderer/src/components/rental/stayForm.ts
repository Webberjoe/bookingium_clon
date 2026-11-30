// Branchenprofil (clone), rental edition: the stay fields as the form holds them (text) and the
// stored shape (main/rental/stay.ts). Pure, shared by the wizard and the booking page.

import type {
  RentalChannel,
  RentalStayDto,
  RentalStayInput,
  RentalUnitLimits
} from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

export type StayFormValues = {
  departure: string
  adults: string
  /** Ages of the children, comma separated: "4, 9" */
  children: string
  pets: string
  channel: RentalChannel
  channelRef: string
}

export const EMPTY_STAY_FORM: StayFormValues = {
  departure: '',
  adults: '2',
  children: '',
  pets: '0',
  channel: 'direct',
  channelRef: ''
}

export const CHANNEL_LABELS: Record<RentalChannel, string> = {
  direct: t('Direkt (Telefon, E-Mail)'),
  website: t('Eigene Website'),
  booking_com: 'Booking.com',
  feratel: t('Tourismusportal (feratel)'),
  airbnb: 'Airbnb',
  other: t('Sonstige')
}

export function stayFormOf(stay: RentalStayDto | null): StayFormValues {
  if (!stay) return EMPTY_STAY_FORM
  return {
    departure: stay.departure,
    adults: String(stay.adults),
    children: stay.childrenAges.join(', '),
    pets: String(stay.pets),
    channel: stay.channel,
    channelRef: stay.channelRef
  }
}

function count(text: string, max: number): number | null {
  const value = Number(text.trim() || '0')
  return Number.isInteger(value) && value >= 0 && value <= max ? value : null
}

/** The stay to store, or the first problem in German for the form */
export function stayInputOf(
  values: StayFormValues,
  arrival: string
): { stay: RentalStayInput } | { error: string } {
  if (!values.departure) return { error: t('Bitte die Abreise eintragen.') }
  if (arrival && values.departure <= arrival) {
    return { error: t('Die Abreise muss nach der Anreise liegen.') }
  }
  const adults = count(values.adults, 50)
  if (adults === null) return { error: t('Erwachsene: bitte eine Zahl.') }
  const pets = count(values.pets, 20)
  if (pets === null) return { error: t('Haustiere: bitte eine Zahl.') }
  const parts = values.children.split(/[,;\s]+/).filter(Boolean)
  const ages = parts.map((part) => count(part, 17))
  if (ages.some((age) => age === null)) {
    return { error: t('Alter der Kinder: Zahlen von 0 bis 17, mit Komma getrennt.') }
  }
  return {
    stay: {
      departure: values.departure,
      adults,
      childrenAges: ages as number[],
      pets,
      channel: values.channel,
      channelRef: values.channelRef.trim()
    }
  }
}

/** "2 Erwachsene, 2 Kinder (4, 9), 1 Haustier" */
export function guestsText(stay: Pick<RentalStayDto, 'adults' | 'childrenAges' | 'pets'>): string {
  const parts = [
    stay.adults === 1 ? t('1 Erwachsener') : t('{{count}} Erwachsene', { count: stay.adults })
  ]
  if (stay.childrenAges.length > 0) {
    parts.push(
      stay.childrenAges.length === 1
        ? t('1 Kind ({{ages}})', { ages: stay.childrenAges.join(', ') })
        : t('{{count}} Kinder ({{ages}})', {
            count: stay.childrenAges.length,
            ages: stay.childrenAges.join(', ')
          })
    )
  }
  if (stay.pets > 0) {
    parts.push(stay.pets === 1 ? t('1 Haustier') : t('{{count}} Haustiere', { count: stay.pets }))
  }
  return parts.join(', ')
}

/** Where a stay does not fit its unit (too many guests, pets where none may come); empty if it does */
export function stayLimitProblems(
  stay: Pick<RentalStayInput, 'adults' | 'childrenAges' | 'pets'>,
  limits: RentalUnitLimits
): string[] {
  const problems: string[] = []
  const persons = stay.adults + stay.childrenAges.length
  if (limits.maxGuests !== null && persons > limits.maxGuests) {
    problems.push(
      t('{{persons}} Gäste, die Unterkunft hat Platz für {{max}}', {
        persons,
        max: limits.maxGuests
      })
    )
  }
  if (stay.pets > 0 && !limits.petsAllowed) {
    problems.push(t('In der Unterkunft sind keine Haustiere erlaubt'))
  }
  return problems
}
