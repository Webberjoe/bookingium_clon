// Branchenprofil (clone), rental edition: reads a Buchungsbestätigung written as a letter (the
// kind a local Verwaltung sends the guest for an online booking) into a draft booking. Nothing
// is stored: the draft fills the new-booking window, the host checks it and saves.
// Pure: text in, draft out.

import { EMPTY_GUEST, type RentalGuestInput } from './stay'

export type ConfirmationDraft = {
  /** The unit as the letter names it ("Breitenberg") */
  unitName: string
  arrival: string
  departure: string
  adults: number
  /** One entry per child: its age, or null where the letter gives none */
  childrenAges: Array<number | null>
  /** What the guest pays without Kurbeitrag (cents), null when no total was found */
  priceCents: number | null
  /** Kurbeitrag in the letter (cents), 0 for none */
  taxCents: number
  guest: RentalGuestInput
}

const UNIT = /(?:Ferienwohnung|Wohnung|Appartement|Apartment|Zimmer)\s*[„"“‚'](.+?)[“”"‘']/
const PERIOD =
  /vom\s+(\d{1,2})\.(\d{1,2})\.(\d{4})[\s\S]*?bis\s+(?:zum\s+)?(\d{1,2})\.(\d{1,2})\.(\d{4})/
const ADULTS = /(\d+)\s+Erwachsene/
const CHILDREN = /(\d+)\s+Kind(?:er)?(?:\s*\(([^)]*)\))?/
const AMOUNT = /(\d{1,3}(?:\.\d{3})*,\d{2})\s*(?:Euro|EUR|€)/g
const SALUTATION = /^(?:Frau|Herrn?|Familie|Fam\.)\s*/
const PLACE_DATE = /,\s*\d{1,2}\.\s*[A-Za-zäöüÄÖÜ]+\s+\d{4}\s*$/

const iso = (day: string, month: string, year: string): string =>
  `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`

const cents = (amount: string): number => Number(amount.replace(/\./g, '').replace(',', ''))

/** The last amount of a line, 0 for none */
function lastAmount(line: string): number {
  const amounts = [...line.matchAll(AMOUNT)]
  return amounts.length ? cents(amounts[amounts.length - 1][1]) : 0
}

/**
 * The guest's address block: the lines after the sender's one-line address ("Haus … * street *
 * town") up to the place and date of the letter.
 */
function readGuest(lines: string[]): RentalGuestInput {
  const guest = { ...EMPTY_GUEST }
  const start = lines.findIndex((line) => (line.match(/\s\*\s/g) ?? []).length >= 2)
  if (start < 0) return guest
  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim()
    if (PLACE_DATE.test(line) || /^(?:Buchungsbestätigung|Sehr geehrte)/.test(line)) break
    if (line.replace(SALUTATION, '') === '') continue
    const email = line.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)
    const phone = line.match(/^(?:Tel(?:efon)?|Mobil|Handy)\.?:?\s*(.+)$/i)
    const town = line.match(/^(?:D-)?(\d{4,5})\s+(.+)$/)
    if (email) guest.email = email[0]
    else if (phone) guest.phone = phone[1].trim()
    else if (town) {
      guest.zipCode = town[1]
      guest.city = town[2].trim()
    } else if (!guest.name) guest.name = line.replace(SALUTATION, '').trim()
    else if (!guest.street) guest.street = line
  }
  return guest
}

/** The draft booking in a confirmation letter's text, null when it names no unit or period */
export function readConfirmation(text: string): ConfirmationDraft | null {
  const flat = text.replace(/\s+/g, ' ')
  const unit = flat.match(UNIT)
  const period = flat.match(PERIOD)
  if (!unit || !period) return null
  const lines = text.split('\n')

  const children = flat.match(CHILDREN)
  const count = children ? Number(children[1]) : 0
  const ages = (children?.[2]?.match(/\d+/g) ?? []).map(Number)
  const childrenAges = Array.from({ length: count }, (_, index) =>
    ages.length === count && ages[index] <= 17 ? ages[index] : null
  )

  const taxCents = lines
    .filter((line) => /^\s*Kurbeitrag/i.test(line))
    .reduce((sum, line) => sum + lastAmount(line), 0)
  const totalLine = lines.find((line) => /Gesamtpreis|Gesamtbetrag|Endpreis/i.test(line))
  const total = totalLine ? lastAmount(totalLine) : 0

  return {
    unitName: unit[1].trim(),
    arrival: iso(period[1], period[2], period[3]),
    departure: iso(period[4], period[5], period[6]),
    adults: Number(flat.match(ADULTS)?.[1] ?? 0),
    childrenAges,
    priceCents: total > 0 ? total - taxCents : null,
    taxCents,
    guest: readGuest(lines)
  }
}
