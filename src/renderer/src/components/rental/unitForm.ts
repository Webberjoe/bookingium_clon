// Branchenprofil (clone), rental edition: a unit's price list as the form holds it (text, euros)
// and the stored shape (main/rental/stay.ts, cents). Pure.

import { parseAmount } from '@/lib/invoiceLabels'
import type { RentalChannel, RentalUnitInput } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

export type UnitFormValues = {
  pricePersonNight: string
  petsAllowed: boolean
  petFee: string
  taxAdultNight: string
  taxChildNight: string
  taxChildFromAge: string
  channels: RentalChannel[]
  paymentDaysBefore: string
  commissionPercent: string
  priceMode: 'person' | 'unit'
  weekendSurcharge: string
  cleaningFee: string
  minNights: string
  registrationByManager: boolean
  /** Rows of the seasons table: dates as ISO days, the price as typed */
  seasons: SeasonFormValues[]
}

export type SeasonFormValues = { from: string; to: string; price: string }

export const EMPTY_SEASON: SeasonFormValues = { from: '', to: '', price: '' }

const euros = (cents: number | null): string =>
  cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',')

export function unitFormOf(unit: RentalUnitInput): UnitFormValues {
  return {
    pricePersonNight: euros(unit.pricePersonNightCents),
    petsAllowed: unit.petsAllowed,
    petFee: euros(unit.petFeeCents),
    taxAdultNight: euros(unit.taxAdultNightCents),
    taxChildNight: euros(unit.taxChildNightCents),
    taxChildFromAge: String(unit.taxChildFromAge),
    channels: unit.channels,
    paymentDaysBefore: String(unit.paymentDaysBefore),
    commissionPercent:
      unit.commissionPercent === null ? '' : String(unit.commissionPercent).replace('.', ','),
    priceMode: unit.priceMode,
    weekendSurcharge: unit.weekendSurchargePercent ? String(unit.weekendSurchargePercent) : '',
    cleaningFee: euros(unit.cleaningFeeCents),
    minNights: String(unit.minNights),
    registrationByManager: unit.registrationByManager,
    seasons: unit.seasons.map((season) => ({
      from: season.from,
      to: season.to,
      price: euros(season.pricePersonNightCents)
    }))
  }
}

/** '' = no price; otherwise cents, or undefined when it is not an amount */
function cents(text: string): number | null | undefined {
  if (!text.trim()) return null
  const amount = parseAmount(text)
  return amount === null || amount < 0 ? undefined : Math.round(amount * 100)
}

function whole(text: string, max: number): number | undefined {
  const value = Number(text.trim())
  return text.trim() && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined
}

/** The price list to store, or the first problem in German for the form */
export function unitInputOf(values: UnitFormValues): { unit: RentalUnitInput } | { error: string } {
  const pricePersonNightCents = cents(values.pricePersonNight)
  const petFeeCents = cents(values.petFee)
  const taxAdultNightCents = cents(values.taxAdultNight)
  const taxChildNightCents = cents(values.taxChildNight)
  const cleaningFeeCents = cents(values.cleaningFee)
  if (
    cleaningFeeCents === undefined ||
    pricePersonNightCents === undefined ||
    petFeeCents === undefined ||
    taxAdultNightCents === undefined ||
    taxChildNightCents === undefined
  ) {
    return { error: t('Preise bitte als Betrag in Euro, z. B. 42,50.') }
  }
  const taxChildFromAge = whole(values.taxChildFromAge, 17)
  if (taxChildFromAge === undefined) return { error: t('Kinder ab Alter: bitte 0 bis 17.') }
  const paymentDaysBefore = whole(values.paymentDaysBefore, 365)
  if (paymentDaysBefore === undefined) {
    return { error: t('Zahlung fällig: bitte eine Zahl von Tagen.') }
  }
  const commission = values.commissionPercent.trim() ? parseAmount(values.commissionPercent) : null
  if (commission !== null && (commission < 0 || commission > 50)) {
    return { error: t('Provision: bitte 0 bis 50 Prozent.') }
  }
  if (Number.isNaN(commission)) return { error: t('Provision: bitte 0 bis 50 Prozent.') }
  const weekend = values.weekendSurcharge.trim() ? parseAmount(values.weekendSurcharge) : 0
  if (weekend === null || Number.isNaN(weekend) || weekend < 0 || weekend > 200) {
    return { error: t('Wochenend-Aufschlag: bitte 0 bis 200 Prozent.') }
  }
  const minNights = whole(values.minNights || '1', 365)
  if (minNights === undefined || minNights < 1) {
    return { error: t('Mindestaufenthalt: bitte mindestens 1 Nacht.') }
  }
  const seasons: RentalUnitInput['seasons'] = []
  // Rows left fully empty are ignored, like empty deposit rows
  for (const row of values.seasons.filter((season) => season.from || season.to || season.price)) {
    const price = cents(row.price)
    if (!row.from || !row.to || row.to < row.from || price === null || price === undefined) {
      return { error: t('Saison: bitte Beginn, Ende (nicht davor) und Preis eintragen.') }
    }
    seasons.push({ from: row.from, to: row.to, pricePersonNightCents: price })
  }
  return {
    unit: {
      pricePersonNightCents,
      seasons,
      petsAllowed: values.petsAllowed,
      petFeeCents,
      taxAdultNightCents,
      taxChildNightCents,
      taxChildFromAge,
      channels: values.channels,
      paymentDaysBefore,
      commissionPercent: commission,
      priceMode: values.priceMode,
      weekendSurchargePercent: weekend,
      cleaningFeeCents,
      minNights,
      registrationByManager: values.registrationByManager
    }
  }
}
