// Branchenprofil (clone), rental edition: guests with their contact data. A guest is a band (what a
// booking points to) with a company of its own holding the address, phone and e-mail - the place
// invoices to a band read the recipient from. Nothing here changes the main app's tables' shape.

import { container } from 'tsyringe'
import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { CompanyService } from '../services/CompanyService'
import { BandService } from '../services/BandService'
import { CreateCompanyInput, UpdateCompanyInput } from '../api/schemas/company.schema'
import { CreateBandInput } from '../api/schemas/band.schema'
import { countryCodeOf } from '../einvoice/codes'
import { isJobEdition } from '../edition/edition'
import { TERMS } from '../api/terms'
import {
  bookingName,
  guestTravellers,
  type RentalGuestDto,
  type RentalGuestInput,
  type RentalGuestRow
} from './stay'

const companies = (): CompanyService => container.resolve(CompanyService)
const bands = (): BandService => container.resolve(BandService)

const streetLine = (row: Pick<GuestRow, 'street' | 'street_number'>): string =>
  [row.street, row.street_number].filter(Boolean).join(' ')

/**
 * The company behind a guest. The guest form shows only part of it, so `old` keeps the rest: a
 * company name of its own, house number, address suffix, state, mobile phone and homepage.
 */
function companyFields(guest: RentalGuestInput, old?: GuestRow) {
  const sameStreet = old !== undefined && streetLine(old) === guest.street
  const sameCountry = old !== undefined && (old.country ?? '') === guest.country
  // The form shows the mobile number where there is no other one
  const mobileShown = old !== undefined && !old.phone && guest.phone === (old.mobile_phone ?? '')
  return {
    name: old && old.company_name !== old.name ? old.company_name : guest.name,
    address: {
      street: sameStreet ? (old.street ?? '') : guest.street,
      streetNumber: sameStreet ? (old.street_number ?? '') : '',
      addressSuffix: old?.address_suffix ?? '',
      zipCode: guest.zipCode,
      city: guest.city,
      state: old?.state ?? '',
      country: guest.country,
      countryCode: (sameCountry && old.country_code) || (countryCodeOf('', guest.country) ?? '')
    },
    contact: {
      email: guest.email,
      phone: mobileShown ? '' : guest.phone,
      mobilePhone: old?.mobile_phone ?? '',
      homepage: old?.homepage ?? ''
    }
  }
}

type GuestRow = {
  id: number
  name: string
  notes: string
  company_id: number
  company_name: string
  address_suffix: string | null
  state: string | null
  country_code: string | null
  homepage: string | null
  street: string | null
  street_number: string | null
  zip_code: string | null
  city: string | null
  country: string | null
  email: string | null
  phone: string | null
  mobile_phone: string | null
  birth_date: string | null
  nationality: string | null
  id_document: string | null
  companions: string | null
}

function readGuest(bandId: number): GuestRow | undefined {
  return getSqlite()
    .prepare(
      `SELECT b.id, b.name, b.notes, b.company_id, c.name AS company_name, a.address_suffix,
         a.state, a.country_code, k.homepage, a.street, a.street_number, a.zip_code, a.city,
         a.country, k.email, k.phone, k.mobile_phone, g.birth_date, g.nationality, g.id_document,
         g.companions
       FROM band b JOIN company c ON c.id = b.company_id
       LEFT JOIN rental_guest g ON g.band_id = b.id
       LEFT JOIN address a ON a.id = c.address_id
       LEFT JOIN contact k ON k.id = c.contact_id
       WHERE b.id = ?`
    )
    .get(bandId) as GuestRow | undefined
}

/** A guest with the contact data of its company; null when there is no such guest */
export function getGuest(bandId: number): RentalGuestDto | null {
  const row = readGuest(bandId)
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    street: streetLine(row),
    zipCode: row.zip_code ?? '',
    city: row.city ?? '',
    country: row.country ?? '',
    email: row.email ?? '',
    phone: row.phone || row.mobile_phone || '',
    birthDate: row.birth_date ?? '',
    nationality: row.nationality ?? '',
    idDocument: row.id_document ?? '',
    companions: row.companions ?? ''
  }
}

/**
 * Keeps the guest's Meldeschein data (clone table rental_guest) and hands it to the guest's
 * stays that are not registered yet and have no travellers so far, so it is typed in once.
 */
function saveRegistrationData(bandId: number, guest: RentalGuestInput): void {
  const sqlite = getSqlite()
  sqlite
    .prepare(
      `INSERT INTO rental_guest (id, band_id, birth_date, nationality, id_document, companions)
       VALUES (@band_id, @band_id, @birth_date, @nationality, @id_document, @companions)
       ON CONFLICT (band_id) DO UPDATE SET birth_date = excluded.birth_date,
         nationality = excluded.nationality, id_document = excluded.id_document,
         companions = excluded.companions`
    )
    .run({
      band_id: bandId,
      birth_date: guest.birthDate,
      nationality: guest.nationality,
      id_document: guest.idDocument,
      companions: guest.companions
    })
  const travellers = guestTravellers(guest)
  if (!guest.birthDate && !guest.nationality && !guest.idDocument && !guest.companions) return
  sqlite
    .prepare(
      `UPDATE rental_stay SET travellers = ? WHERE travellers = '' AND registered_at IS NULL
       AND deal_memo_id IN (SELECT id FROM deal_memo WHERE band_id = ?)`
    )
    .run(travellers, bandId)
}

/** A new guest: its company (contact data) and the band the bookings point to */
export async function createGuest(input: RentalGuestInput): Promise<{ id: number; name: string }> {
  const company = await companies().createCompany(CreateCompanyInput.parse(companyFields(input)))
  const band = await bands().createBand(
    CreateBandInput.parse({ name: input.name, companyId: company.id })
  )
  saveRegistrationData(band.id, input)
  return { id: band.id, name: band.name }
}

/**
 * Saves a guest's name, contact data and notes. A guest whose company other bands share (data
 * from before the rental edition) gets a company of its own, so the others keep theirs.
 */
export async function saveGuest(
  bandId: number,
  input: RentalGuestInput,
  notes?: string
): Promise<RentalGuestDto> {
  const row = readGuest(bandId)
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Gast nicht gefunden' })
  const shared = getSqlite()
    .prepare('SELECT COUNT(*) AS n FROM band WHERE company_id = ? AND id != ?')
    .get(row.company_id, bandId) as { n: number }
  let companyId = row.company_id
  if (shared.n > 0) {
    companyId = (await companies().createCompany(CreateCompanyInput.parse(companyFields(input)))).id
  } else {
    await companies().updateCompany(
      UpdateCompanyInput.parse({ id: companyId, ...companyFields(input, row) })
    )
  }
  await bands().updateBand({
    id: bandId,
    name: input.name,
    companyId,
    ...(notes === undefined ? {} : { notes })
  })
  if (input.name !== row.name) renameBookings(bandId, row.name, input.name)
  saveRegistrationData(bandId, input)
  return getGuest(bandId)!
}

/** Bookings named after guest and unit follow the guest's new name; typed names stay */
function renameBookings(bandId: number, oldName: string, newName: string): void {
  const sqlite = getSqlite()
  const bookings = sqlite
    .prepare(
      `SELECT d.id, d.name, v.name AS unit FROM deal_memo d JOIN venue v ON v.id = d.venue_id
       WHERE d.band_id = ?`
    )
    .all(bandId) as Array<{ id: number; name: string; unit: string }>
  const rename = sqlite.prepare(
    "UPDATE deal_memo SET name = ?, updated_at = datetime('now') WHERE id = ?"
  )
  for (const booking of bookings) {
    if (booking.name === bookingName(oldName, booking.unit))
      rename.run(bookingName(newName, booking.unit), booking.id)
  }
}

/** Deletes a guest without bookings, and its company when nothing else uses it */
export async function deleteGuest(bandId: number): Promise<void> {
  const row = readGuest(bandId)
  if (!row) return
  const { n } = getSqlite()
    .prepare('SELECT COUNT(*) AS n FROM deal_memo WHERE band_id = ?')
    .get(bandId) as { n: number }
  if (n > 0) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: isJobEdition()
        ? `Ein ${TERMS.band.singular} mit ${TERMS.event.pluralDative} kann nicht gelöscht werden.`
        : 'Ein Gast mit Buchungen kann nicht gelöscht werden.'
    })
  }
  await bands().deleteBand(bandId)
  // Still linked to other bands or invoices: the company stays (deleteCompany refuses)
  await companies()
    .deleteCompany(row.company_id)
    .catch(() => undefined)
}

/** Every guest with city, phone, e-mail, the number of bookings, the latest and the next stay */
export function listGuests(): RentalGuestRow[] {
  return getSqlite()
    .prepare(
      `SELECT b.id, b.name, COALESCE(a.city, '') AS city, COALESCE(k.email, '') AS email,
         COALESCE(NULLIF(k.phone, ''), k.mobile_phone, '') AS phone,
         (SELECT COUNT(*) FROM deal_memo d WHERE d.band_id = b.id AND d.archived_at IS NULL)
           AS bookings,
         (SELECT MAX(d.date) FROM deal_memo d WHERE d.band_id = b.id AND d.status != 'cancelled'
           AND d.date <= date('now', 'localtime')) AS lastArrival,
         (SELECT MIN(d.date) FROM deal_memo d WHERE d.band_id = b.id AND d.status != 'cancelled'
           AND d.date > date('now', 'localtime')) AS nextArrival
       FROM band b LEFT JOIN company c ON c.id = b.company_id
       LEFT JOIN address a ON a.id = c.address_id
       LEFT JOIN contact k ON k.id = c.contact_id
       ORDER BY b.name COLLATE NOCASE`
    )
    .all() as RentalGuestRow[]
}
