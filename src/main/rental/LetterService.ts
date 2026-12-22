// Branchenprofil (clone): gathers what a letter or mail of a booking (rental) or a job (general)
// says - host, guest or customer, unit or place, dates, price, deposits (letterText.ts).

import { getSqlite } from '../db'
import { currentEdition } from '../edition/edition'
import { localIsoDate } from '../services/OpenItemsService'
import { getGuest } from './RentalGuestService'
import {
  bookingPrice,
  getStay,
  getUnitDetails,
  hostTaxNote,
  jobVatRate,
  quoteOf
} from './RentalStayService'
import { jobLinesTotal, type JobDetails } from './job'
import { getJobDetails } from './jobDetails'
import type { EditionLetter, LetterParty } from './letterText'

type AddressRow = {
  street: string | null
  street_number: string | null
  zip_code: string | null
  city: string | null
  country: string | null
}

function addressLines(row: AddressRow | undefined): string[] {
  if (!row) return []
  return [
    [row.street, row.street_number].filter(Boolean).join(' '),
    [row.zip_code, row.city].filter(Boolean).join(' '),
    row.country ?? ''
  ].filter((line) => line.trim() !== '')
}

/** The invoicing company: the host of the rental edition, the business of the general one */
function host(): {
  party: LetterParty
  logoPath: string | null
  bank: EditionLetter['bank']
} | null {
  const row = getSqlite()
    .prepare(
      `SELECT c.name, c.vat_id, c.logo_path, a.street, a.street_number, a.zip_code, a.city,
              a.country, k.email, k.phone, b.account_holder, b.iban, b.bic
       FROM company c LEFT JOIN address a ON a.id = c.address_id
       LEFT JOIN bank b ON b.id = c.bank_id
       LEFT JOIN contact k ON k.id = c.contact_id
       WHERE c.is_default_for_invoicing = 1 LIMIT 1`
    )
    .get() as
    | (AddressRow & {
        name: string
        vat_id: string
        logo_path: string
        email: string | null
        phone: string | null
        account_holder: string | null
        iban: string | null
        bic: string | null
      })
    | undefined
  if (!row) return null
  return {
    party: {
      name: row.name,
      lines: addressLines(row),
      email: row.email ?? '',
      phone: row.phone ?? '',
      vatId: row.vat_id,
      country: row.country ?? ''
    },
    logoPath: row.logo_path || null,
    bank: row.iban
      ? { accountHolder: row.account_holder ?? '', iban: row.iban, bic: row.bic ?? '' }
      : null
  }
}

/** A job's days, times and lines; lines that do not add up to its price are left out */
function jobOf(dealMemoId: number, priceCents: number | null): JobDetails {
  const job = getJobDetails(dealMemoId)
  return jobLinesTotal(job.lines) === priceCents ? job : { ...job, lines: [] }
}

/** A booking's or job's letter data; null when there is no such deal memo */
export function letterOf(dealMemoId: number): EditionLetter | null {
  const sqlite = getSqlite()
  const memo = sqlite
    .prepare(
      `SELECT d.id, d.name, d.date, d.status, d.band_id, d.venue_id, d.guarantee_cents,
              d.guarantee_vat_rate, v.name AS venue_name, a.street, a.street_number, a.zip_code,
              a.city, a.country
       FROM deal_memo d LEFT JOIN venue v ON v.id = d.venue_id
       LEFT JOIN address a ON a.id = v.address_id WHERE d.id = ?`
    )
    .get(dealMemoId) as
    | (AddressRow & {
        id: number
        name: string
        date: string
        status: string
        band_id: number | null
        venue_id: number | null
        guarantee_cents: number | null
        guarantee_vat_rate: number | null
        venue_name: string | null
      })
    | undefined
  if (!memo) return null
  const edition = currentEdition() === 'rental' ? 'rental' : 'general'
  const stay = edition === 'rental' ? getStay(dealMemoId) : null
  const unit = edition === 'rental' && memo.venue_id ? getUnitDetails(memo.venue_id) : null
  const guest = memo.band_id ? getGuest(memo.band_id) : null
  const deposits = sqlite
    .prepare(
      `SELECT amount_cents, due_date FROM deal_memo_deposit
       WHERE deal_memo_id = ? AND amount_cents > 0 ORDER BY position`
    )
    .all(dealMemoId) as Array<{ amount_cents: number; due_date: string | null }>
  const own = host()
  const price = edition === 'rental' ? bookingPrice(dealMemoId) : null
  const taxNote = hostTaxNote()
  return {
    edition,
    dealMemoId,
    name: memo.name,
    status: memo.status,
    date: memo.date,
    departure: stay?.departure ?? null,
    job: edition === 'general' ? jobOf(memo.id, memo.guarantee_cents) : null,
    nights: stay?.nights ?? null,
    place: memo.venue_name ? { name: memo.venue_name, lines: addressLines(memo) } : null,
    checkInFrom: unit?.checkInFrom ?? '',
    checkOutUntil: unit?.checkOutUntil ?? '',
    adults: stay?.adults ?? 0,
    children: stay?.childrenAges.length ?? 0,
    pets: stay?.pets ?? 0,
    channelRef: stay?.channelRef ?? '',
    netCents: price ? price.netCents : memo.guarantee_cents,
    grossCents: price?.grossCents ?? null,
    // A small business charges none, whatever is stored
    vatRate: price?.vatRate ?? (taxNote ? 0 : (memo.guarantee_vat_rate ?? jobVatRate())),
    taxNote,
    touristTaxCents: edition === 'rental' ? (quoteOf(dealMemoId)?.taxCents ?? null) : null,
    // Kept net like the price; a guest is told what to pay
    deposits: deposits.map((row) => ({
      amountCents: !price
        ? row.amount_cents
        : row.amount_cents === memo.guarantee_cents
          ? (price.grossCents ?? 0)
          : Math.round(
              (row.amount_cents * (100 + (memo.guarantee_vat_rate ?? price.vatRate))) / 100
            ),
      dueDate: row.due_date
    })),
    arrivalInfo: unit?.arrivalInfo ?? '',
    paid:
      sqlite
        .prepare("SELECT 1 FROM event_step_done WHERE deal_memo_id = ? AND step = 'deposit'")
        .get(dealMemoId) !== undefined,
    bank: own?.bank ?? null,
    host: own?.party ?? null,
    recipient: guest
      ? {
          name: guest.name,
          lines: [
            guest.street,
            [guest.zipCode, guest.city].filter(Boolean).join(' '),
            guest.country
          ].filter((line) => line.trim() !== ''),
          email: guest.email,
          phone: guest.phone,
          vatId: '',
          country: guest.country
        }
      : null,
    logoPath: own?.logoPath ?? null,
    today: localIsoDate()
  }
}
