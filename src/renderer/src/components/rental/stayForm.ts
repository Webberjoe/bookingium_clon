// Branchenprofil (clone), rental edition: the words for channels, statuses and guests of a stay,
// and where a stay does not fit its unit. Pure, shared by the booking pages.

import type {
  RentalChannel,
  RentalStayDto,
  RentalStayInput,
  RentalUnitLimits
} from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

export const CHANNEL_LABELS: Record<RentalChannel, string> = {
  direct: t('Direkt (Telefon, E-Mail)'),
  website: t('Eigene Website'),
  booking_com: 'Booking.com',
  feratel: t('Tourismusportal (feratel)'),
  airbnb: 'Airbnb',
  other: t('Sonstige')
}

/** A booking's status in the words of a host */
export const RENTAL_STATUS_LABELS: Record<string, string> = {
  confirmed: t('Fest gebucht'),
  pending: t('Nur angefragt'),
  cancelled: t('Storniert')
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
  limits: RentalUnitLimits,
  /** The stay's nights, for the unit's shortest stay; left out, that is not checked */
  nights?: number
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
  if (limits.maxAdults !== null && stay.adults > limits.maxAdults) {
    problems.push(
      t('{{count}} Erwachsene, die Unterkunft ist für höchstens {{max}}', {
        count: stay.adults,
        max: limits.maxAdults
      })
    )
  }
  if (limits.maxChildren !== null && stay.childrenAges.length > limits.maxChildren) {
    problems.push(
      t('{{count}} Kinder, die Unterkunft ist für höchstens {{max}}', {
        count: stay.childrenAges.length,
        max: limits.maxChildren
      })
    )
  }
  if (stay.pets > 0 && !limits.petsAllowed) {
    problems.push(t('In der Unterkunft sind keine Haustiere erlaubt'))
  }
  if (nights !== undefined && nights > 0 && nights < limits.minNights) {
    problems.push(
      t('{{nights}} Nächte, die Unterkunft wird ab {{min}} Nächten vermietet', {
        nights,
        min: limits.minNights
      })
    )
  }
  return problems
}
