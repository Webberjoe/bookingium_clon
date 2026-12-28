// Branchenprofil (clone), rental edition: a booking in one step (deal memo + stay), changing its
// unit, dates and guest, its price, and the first setup of a rental computer.

import { container } from 'tsyringe'
import { TRPCError } from '@trpc/server'
import { EventStepService } from '../services/EventStepService'
import { getSqlite } from '../db'
import { DealMemoService } from '../services/DealMemoService'
import { CompanyService } from '../services/CompanyService'
import { VenueService } from '../services/VenueService'
import { DocumentService } from '../services/DocumentService'
import { attachmentFileName, readSourceFile } from '../api/sourceFiles'
import type { ReceiptSource } from '../api/schemas/receipt.schema'
import { CreateDealMemoInput } from '../api/schemas/deal_memo.schema'
import { CreateCompanyInput } from '../api/schemas/company.schema'
import { CreateVenueInput } from '../api/schemas/venue.schema'
import {
  bookingBefore,
  getStay,
  getUnit,
  moveStay,
  saveStay,
  saveUnit,
  saveUnitDetails,
  setPrice
} from './RentalStayService'
import { countryCodeOf } from '../einvoice/codes'
import { nextRowId } from '../sync/ids'
import { getGuest, listGuests } from './RentalGuestService'
import { readConfirmation, type ConfirmationDraft } from './confirmation'
import {
  bookingName,
  DEFAULT_RENTAL_UNIT,
  nightsBetween,
  type RentalBookingInput,
  type RentalPriceQuestion,
  type RentalSetupInput,
  type RentalSetupState,
  type RentalUnitEdit,
  type RentalStayInput
} from './stay'

const dealMemos = (): DealMemoService => container.resolve(DealMemoService)

function unitName(venueId: number): string {
  const row = getSqlite().prepare('SELECT name FROM venue WHERE id = ?').get(venueId) as
    | { name: string }
    | undefined
  if (!row) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Unterkunft nicht gefunden' })
  return row.name
}

function guestName(bandId: number): string {
  const guest = getGuest(bandId)
  if (!guest) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Gast nicht gefunden' })
  return guest.name
}

function assertNights(arrival: string, stay: RentalStayInput): void {
  if (nightsBetween(arrival, stay.departure) < 1) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Die Abreise muss nach der Anreise liegen.'
    })
  }
}

/**
 * A new booking with its stay. Its name is guest and unit; the price comes from the unit's price
 * list unless one is given. A stay that cannot be stored takes the booking back with it.
 */
export async function createBooking(
  input: RentalBookingInput
): Promise<{ id: number; name: string }> {
  assertNights(input.arrival, input.stay)
  const name = bookingName(guestName(input.guestId), unitName(input.venueId))
  const memo = await dealMemos().createDealMemo(
    CreateDealMemoInput.parse({
      name,
      date: input.arrival,
      bandId: input.guestId,
      venueId: input.venueId,
      status: input.status,
      notes: input.notes
    })
  )
  try {
    saveStay(memo.id, input.stay)
    if (input.priceCents !== null || input.parts) {
      setPrice(memo.id, input.priceCents ?? getStay(memo.id)!.grossCents, input.parts)
    }
  } catch (error) {
    await dealMemos().deleteDealMemo(memo.id)
    throw error
  }
  return { id: memo.id, name }
}

/**
 * Moves a booking to another unit, dates or guest and stores its stay. A name the booking got
 * from guest and unit follows them; a name typed by hand stays. The price stays too: another one
 * by the price list comes back as a question.
 */
export async function updateBooking(input: {
  dealMemoId: number
  venueId: number
  arrival: string
  guestId: number
  stay: RentalStayInput
}): Promise<RentalPriceQuestion | null> {
  assertNights(input.arrival, input.stay)
  const old = getSqlite()
    .prepare('SELECT name, band_id, venue_id FROM deal_memo WHERE id = ?')
    .get(input.dealMemoId) as { name: string; band_id: number; venue_id: number | null } | undefined
  if (!old) throw new TRPCError({ code: 'NOT_FOUND', message: 'Buchung nicht gefunden' })
  const before = bookingBefore(input.dealMemoId)
  const autoName =
    old.venue_id !== null &&
    old.name === bookingName(guestName(old.band_id), unitName(old.venue_id))
  await dealMemos().updateDealMemo({
    id: input.dealMemoId,
    date: input.arrival,
    venueId: input.venueId,
    bandId: input.guestId,
    ...(autoName ? { name: bookingName(guestName(input.guestId), unitName(input.venueId)) } : {})
  })
  return moveStay(input.dealMemoId, input.stay, before)
}

/**
 * Brings a stored booking in line with its confirmation letter: stay, price, Kurbeitrag. Nothing
 * else changes - notes, ticks, documents and invoices stay, and so does a price the letter lacks.
 */
export async function updateFromConfirmation(
  dealMemoId: number,
  input: RentalBookingInput
): Promise<{ id: number; name: string }> {
  const { venueId, arrival, guestId, stay } = input
  await updateBooking({ dealMemoId, venueId, arrival, guestId, stay })
  setPrice(dealMemoId, input.priceCents ?? getStay(dealMemoId)!.grossCents, input.parts)
  const { name } = getSqlite()
    .prepare('SELECT name FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { name: string }
  return { id: dealMemoId, name }
}

/**
 * Keeps the letter a booking was read from with the booking's documents, once. False when that
 * fails (the file is gone): the booking itself is stored already.
 */
export async function keepOriginal(dealMemoId: number, source: ReceiptSource): Promise<boolean> {
  try {
    const documents = container.resolve(DocumentService)
    const { bytes, fileName } = await readSourceFile(
      source,
      ['pdf'],
      'Bitte eine PDF-Datei wählen.'
    )
    const stored = await documents.listByOwner('event', dealMemoId)
    if (
      stored.some(
        (doc) => doc.document_type === 'booking_confirmation' && doc.file_size === bytes.length
      )
    ) {
      return true
    }
    const owner = {
      ownerType: 'event' as const,
      ownerId: dealMemoId,
      documentType: 'booking_confirmation' as const
    }
    if (source.kind === 'file') {
      await documents.upload({ ...owner, sourcePath: source.path })
    } else {
      await documents.saveFromMail({
        ...owner,
        bytes,
        fileName: (await attachmentFileName(source)) || fileName || 'Buchungsbestätigung.pdf',
        messageId: source.storeMessageId ?? null,
        mailAccountId: source.accountId
      })
    }
    return true
  } catch (error) {
    console.error('Buchungsbestätigung konnte nicht abgelegt werden:', error)
    return false
  }
}

/**
 * Cancels a booking and notes its fee in one step. Nothing is billed or paid back by it: the
 * points still to do (fee, nights to free) appear on the start page.
 */
export async function cancelBooking(dealMemoId: number, feeCents: number | null): Promise<void> {
  await dealMemos().updateDealMemo({ id: dealMemoId, status: 'cancelled' })
  getSqlite()
    .prepare('UPDATE rental_stay SET cancellation_fee_cents = ? WHERE deal_memo_id = ?')
    .run(feeCents, dealMemoId)
  // "Billed outside the program" was said of the stay, not of the fee
  await container
    .resolve(EventStepService)
    .set({ eventId: dealMemoId, step: 'invoice', done: false })
}

/** A unit's address: its own row, made on the first save */
function saveUnitAddress(venueId: number, input: RentalUnitEdit): void {
  const sqlite = getSqlite()
  const venue = sqlite.prepare('SELECT address_id FROM venue WHERE id = ?').get(venueId) as {
    address_id: number | null
  }
  const values = { street: input.street, zip: input.zipCode, city: input.city }
  if (venue.address_id !== null) {
    sqlite
      .prepare('UPDATE address SET street = @street, zip_code = @zip, city = @city WHERE id = @id')
      .run({ ...values, id: venue.address_id })
    return
  }
  if (!input.street && !input.zipCode && !input.city) return
  // nextRowId() is null without sync: SQLite assigns the id then, so take the one it used
  const inserted = sqlite
    .prepare(
      `INSERT INTO address (id, street, street_number, address_suffix, zip_code, city, state,
       country, country_code) VALUES (@id, @street, '', '', @zip, @city, '', '', '')`
    )
    .run({ ...values, id: nextRowId() })
  sqlite
    .prepare('UPDATE venue SET address_id = ? WHERE id = ?')
    .run(Number(inserted.lastInsertRowid), venueId)
}

/** A new unit with its description and address */
export async function createUnit(input: RentalUnitEdit): Promise<{ id: number }> {
  const venue = await container
    .resolve(VenueService)
    .createVenue(CreateVenueInput.parse({ name: input.name, kind: input.kind }))
  getSqlite().transaction(() => {
    saveUnitDetails(venue.id, input.details)
    saveUnitAddress(venue.id, input)
  })()
  return { id: venue.id }
}

/** A unit's name, kind, description and address */
export function updateUnit(venueId: number, input: RentalUnitEdit): void {
  const sqlite = getSqlite()
  sqlite.transaction(() => {
    const changed = sqlite
      .prepare("UPDATE venue SET name = ?, kind = ?, updated_at = datetime('now') WHERE id = ?")
      .run(input.name, input.kind, venueId)
    if (changed.changes === 0) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Unterkunft nicht gefunden' })
    }
    saveUnitDetails(venueId, input.details)
    saveUnitAddress(venueId, input)
  })()
}

/** Deletes a unit without bookings; one with bookings would leave them without a unit */
export async function deleteUnit(venueId: number): Promise<void> {
  const used = getSqlite()
    .prepare('SELECT COUNT(*) AS n FROM deal_memo WHERE venue_id = ?')
    .get(venueId) as { n: number }
  if (used.n > 0) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Die Unterkunft hat Buchungen und kann nicht gelöscht werden.'
    })
  }
  await container.resolve(VenueService).deleteVenue(venueId)
}

export function setupState(): RentalSetupState {
  const sqlite = getSqlite()
  const count = (sql: string): number => (sqlite.prepare(sql).get() as { n: number }).n
  return {
    units: count('SELECT COUNT(*) AS n FROM venue'),
    unitsWithPrice: count(
      `SELECT COUNT(*) AS n FROM rental_unit u JOIN venue v ON v.id = u.venue_id
       WHERE u.price_person_night_cents IS NOT NULL OR u.seasons != '[]'`
    ),
    hasHost: count('SELECT COUNT(*) AS n FROM company WHERE is_default_for_invoicing = 1') > 0,
    bookings: count('SELECT COUNT(*) AS n FROM deal_memo')
  }
}

/** The first setup: the host as the invoicing company, the units with price and channels */
export async function setup(input: RentalSetupInput): Promise<RentalSetupState> {
  if (input.host) {
    const { name, street, zipCode, city, country, email, phone } = input.host
    await container.resolve(CompanyService).createCompany(
      CreateCompanyInput.parse({
        name,
        isDefaultForInvoicing: true,
        address: {
          street,
          streetNumber: '',
          addressSuffix: '',
          zipCode,
          city,
          state: '',
          country,
          countryCode: countryCodeOf('', country) ?? ''
        },
        contact: { email, phone, mobilePhone: '', homepage: '' }
      })
    )
  }
  for (const unit of input.units) {
    const venue = await container
      .resolve(VenueService)
      .createVenue(
        CreateVenueInput.parse({ name: unit.name, kind: unit.kind, capacity: unit.maxGuests })
      )
    saveUnit(venue.id, {
      ...DEFAULT_RENTAL_UNIT,
      pricePersonNightCents: unit.pricePersonNightCents,
      channels: input.channels,
      commissionPercent: input.commissionPercent
    })
  }
  // Units from before keep their prices; they get the channels where they had none
  if (input.channels.length > 0) {
    const ids = getSqlite().prepare('SELECT id FROM venue').all() as Array<{ id: number }>
    for (const { id } of ids) {
      const unit = getUnit(id)
      if (unit.channels.length === 0) {
        saveUnit(id, {
          ...unit,
          channels: input.channels,
          commissionPercent: unit.commissionPercent ?? input.commissionPercent
        })
      }
    }
  }
  return setupState()
}

export type ConfirmationMatch = ConfirmationDraft & {
  /** The unit of that name, null when none fits */
  venueId: number | null
  /** A stored guest of the same name (the same town first), null for a new one */
  guestId: number | null
  /** A booking of the same unit and arrival, `sameGuest`: this one, imported before */
  duplicate: {
    id: number
    name: string
    guestId: number
    sameGuest: boolean
    channelRef: string
    childrenAges: number[]
  } | null
}

/** A confirmation letter's booking with the unit, guest and booking it matches; nothing stored */
export function matchConfirmation(text: string): ConfirmationMatch | null {
  const draft = readConfirmation(text)
  if (!draft) return null
  const sqlite = getSqlite()
  const venues = sqlite.prepare('SELECT id, name FROM venue').all() as Array<{
    id: number
    name: string
  }>
  const wanted = draft.unitName.toLowerCase()
  const venue =
    venues.find((row) => row.name.toLowerCase() === wanted) ??
    venues.find((row) => row.name.toLowerCase().includes(wanted))
  const sameName = listGuests().filter(
    (row) => row.name.toLowerCase() === draft.guest.name.toLowerCase()
  )
  const guest =
    sameName.find((row) => row.city.toLowerCase() === draft.guest.city.toLowerCase()) ?? sameName[0]
  const same = venue
    ? (sqlite
        .prepare(
          `SELECT d.id, d.name, d.band_id AS guestId, b.name AS guestName FROM deal_memo d
           JOIN band b ON b.id = d.band_id
           WHERE d.venue_id = ? AND d.date = ? AND d.status != 'cancelled'
           ORDER BY b.name = ? COLLATE NOCASE DESC, d.id LIMIT 1`
        )
        .get(venue.id, draft.arrival, draft.guest.name) as
        | { id: number; name: string; guestId: number; guestName: string }
        | undefined)
    : undefined
  const stored = same ? getStay(same.id) : null
  const duplicate = same
    ? {
        id: same.id,
        name: same.name,
        guestId: same.guestId,
        sameGuest: same.guestName.toLowerCase() === draft.guest.name.toLowerCase(),
        channelRef: stored?.channelRef ?? '',
        childrenAges: stored?.childrenAges ?? []
      }
    : null
  return { ...draft, venueId: venue?.id ?? null, guestId: guest?.id ?? null, duplicate }
}
