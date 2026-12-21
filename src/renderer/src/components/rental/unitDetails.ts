// Branchenprofil (clone), rental edition: a unit's description as the form holds it (text) and
// the stored shape (main/rental/stay.ts). Pure.

import type { RentalAmenity, RentalUnitDetails } from '../../../../main/rental/stay'
import { EMPTY_UNIT_DETAILS } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

export const AMENITY_LABELS: Record<RentalAmenity, string> = {
  wifi: t('WLAN'),
  parking: t('Parkplatz'),
  kitchen: t('Küche'),
  dishwasher: t('Spülmaschine'),
  washing_machine: t('Waschmaschine'),
  balcony: t('Balkon'),
  terrace: t('Terrasse'),
  garden: t('Garten'),
  tv: t('Fernseher'),
  sauna: t('Sauna'),
  elevator: t('Aufzug'),
  barrier_free: t('Barrierefrei'),
  baby_cot: t('Babybett'),
  non_smoking: t('Nichtraucher'),
  ev_charging: t('E-Auto laden')
}

/** The counted fields of a unit, in the order the page shows them */
export const UNIT_COUNTS = [
  'maxGuests',
  'maxAdults',
  'maxChildren',
  'rooms',
  'bedrooms',
  'beds',
  'bathrooms'
] as const
export type UnitCount = (typeof UNIT_COUNTS)[number]

export const UNIT_COUNT_LABELS: Record<UnitCount, string> = {
  maxGuests: t('Gäste insgesamt'),
  maxAdults: t('davon Erwachsene höchstens'),
  maxChildren: t('davon Kinder höchstens'),
  rooms: t('Zimmer'),
  bedrooms: t('Schlafzimmer'),
  beds: t('Betten'),
  bathrooms: t('Bäder')
}

export type UnitDetailsForm = Omit<RentalUnitDetails, 'sizeSqm' | UnitCount> & {
  sizeSqm: string
} & Record<UnitCount, string>

const text = (value: number | null): string => (value === null ? '' : String(value))

export function unitDetailsFormOf(details: RentalUnitDetails): UnitDetailsForm {
  return {
    ...details,
    sizeSqm: details.sizeSqm === null ? '' : String(details.sizeSqm).replace('.', ','),
    maxGuests: text(details.maxGuests),
    maxAdults: text(details.maxAdults),
    maxChildren: text(details.maxChildren),
    rooms: text(details.rooms),
    bedrooms: text(details.bedrooms),
    beds: text(details.beds),
    bathrooms: text(details.bathrooms)
  }
}

/** The description to store, or the first problem in plain words */
export function unitDetailsOf(
  form: UnitDetailsForm
): { details: RentalUnitDetails } | { error: string } {
  const counts = {} as Record<UnitCount, number | null>
  for (const key of UNIT_COUNTS) {
    const raw = form[key].trim()
    const value = Number(raw)
    if (raw && (!Number.isInteger(value) || value < 0 || value > 100)) {
      return { error: t('{{label}}: bitte eine ganze Zahl.', { label: UNIT_COUNT_LABELS[key] }) }
    }
    counts[key] = raw ? value : null
  }
  if (counts.maxGuests === 0) return { error: t('Gäste insgesamt: mindestens 1.') }
  const size = form.sizeSqm.trim() ? Number(form.sizeSqm.trim().replace(',', '.')) : null
  if (size !== null && (!Number.isFinite(size) || size < 0 || size > 10_000)) {
    return { error: t('Größe: bitte in Quadratmetern, z. B. 55.') }
  }
  return {
    details: {
      ...counts,
      sizeSqm: size,
      floor: form.floor.trim(),
      amenities: form.amenities,
      checkInFrom: form.checkInFrom.trim(),
      checkOutUntil: form.checkOutUntil.trim(),
      description: form.description.trim(),
      arrivalInfo: form.arrivalInfo.trim(),
      color: form.color
    }
  }
}

/** "55 m² · 4 Gäste · 2 Schlafzimmer", for lists and the unit buttons */
export function unitSummary(details: RentalUnitDetails): string {
  return [
    details.sizeSqm !== null && `${String(details.sizeSqm).replace('.', ',')} m²`,
    details.maxGuests !== null &&
      (details.maxGuests === 1 ? t('1 Gast') : t('{{count}} Gäste', { count: details.maxGuests })),
    details.bedrooms !== null &&
      (details.bedrooms === 1
        ? t('1 Schlafzimmer')
        : t('{{count}} Schlafzimmer', { count: details.bedrooms }))
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What the window edits: name, kind, address and the description */
export type RentalUnitStart = {
  venueId: number | null
  name: string
  kind: 'venue' | 'festival'
  street: string
  zipCode: string
  city: string
  details: RentalUnitDetails
}

export const NEW_UNIT: RentalUnitStart = {
  venueId: null,
  name: '',
  kind: 'venue',
  street: '',
  zipCode: '',
  city: '',
  details: EMPTY_UNIT_DETAILS
}
