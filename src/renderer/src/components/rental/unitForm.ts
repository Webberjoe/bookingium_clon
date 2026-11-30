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
}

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
    paymentDaysBefore: String(unit.paymentDaysBefore)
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
  if (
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
  return {
    unit: {
      pricePersonNightCents,
      petsAllowed: values.petsAllowed,
      petFeeCents,
      taxAdultNightCents,
      taxChildNightCents,
      taxChildFromAge,
      channels: values.channels,
      paymentDaysBefore
    }
  }
}
