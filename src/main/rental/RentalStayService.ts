// Branchenprofil (clone), rental edition: reads and writes the stay of a booking (rental_stay)
// and the price list of a unit (rental_unit), finds the bookings of the same unit a stay
// overlaps, and derives open points, invoice lines and the occupancy plan from them. Raw SQL on
// the app's database, because the tables are the clone's own and not part of the main app's
// drizzle schema.

import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import { currentEdition } from '../edition/edition'
import { countryCodeOf } from '../einvoice/codes'
import { localIsoDate } from '../utils/localDate'
import { defaultVatRate, isSmallBusiness, smallBusinessNote } from '../einvoice/legal'
import type { InvoiceLineItemInput } from '../api/schemas/invoice.schema'
import { getGuest } from './RentalGuestService'
import { listBlocks, portalGaps } from './RentalCalendarService'
import type { Period, PortalPeriod, RentalBlock } from './availability'
import { jobLinesTotal, type JobLine } from './job'
import { getJobDetails } from './jobDetails'
import {
  registrationCountry,
  registrationGaps,
  type RegistrationCountry,
  type RegistrationGap
} from './registration'
import {
  addDaysIso,
  COMMISSION_CHANNELS,
  channelsToBlock,
  guestAddressLine,
  guestTravellers,
  DEFAULT_RENTAL_UNIT,
  EMPTY_UNIT_DETAILS,
  nextDay,
  netOf,
  nightsBetween,
  quoteStay,
  RentalAmenity,
  RentalChannel,
  RentalSeason,
  SELF_PAID_CHANNELS,
  type OccupancyStay,
  transferCents,
  type RentalConflictDto,
  type RentalPriceParts,
  type RentalPriceQuestion,
  type RentalQuote,
  type RentalRelease,
  type RentalStayDetails,
  type RentalUnitDetails,
  type RentalUnitLimits,
  type RentalStayDto,
  type RentalStayInput,
  type RentalUnitInput
} from './stay'

type StayRow = {
  deal_memo_id: number
  departure: string
  adults: number
  children_ages: string
  pets: number
  channel: string
  channel_ref: string
  registered_at: string | null
  blocked_at: string | null
  arrival_time: string
  guest_address: string
  travellers: string
  commission_cents: number | null
  cancellation_fee_cents: number | null
  releases: string
  pet_fee_cents: number | null
  tax_cents: number | null
  arrival: string
}

function parseJsonArray(json: string): unknown[] {
  try {
    const value: unknown = JSON.parse(json)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function parseAges(json: string): number[] {
  return parseJsonArray(json).filter((age): age is number => Number.isInteger(age))
}

function toDto(row: StayRow): RentalStayDto {
  const channel = RentalChannel.safeParse(row.channel)
  return {
    dealMemoId: row.deal_memo_id,
    departure: row.departure,
    adults: row.adults,
    childrenAges: parseAges(row.children_ages),
    pets: row.pets,
    channel: channel.success ? channel.data : 'other',
    channelRef: row.channel_ref,
    nights: nightsBetween(row.arrival, row.departure),
    registeredAt: row.registered_at,
    blockedAt: row.blocked_at,
    arrivalTime: row.arrival_time,
    guestAddress: row.guest_address,
    travellers: row.travellers,
    commissionCents: row.commission_cents,
    cancellationFeeCents: row.cancellation_fee_cents,
    grossCents: bookingPrice(row.deal_memo_id).grossCents,
    petFeeCents: row.pet_fee_cents,
    taxCents: row.tax_cents,
    releases: parseReleases(row.releases)
  }
}

function parseReleases(json: string): RentalRelease[] {
  return parseJsonArray(json) as RentalRelease[]
}

function arrivalOf(dealMemoId: number): string {
  const row = getSqlite().prepare('SELECT date FROM deal_memo WHERE id = ?').get(dealMemoId) as
    | { date: string }
    | undefined
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Buchung nicht gefunden' })
  return row.date
}

/** The stay of a booking, or null while none is stored (it then counts as one night) */
export function getStay(dealMemoId: number): RentalStayDto | null {
  const row = getSqlite()
    .prepare(
      `SELECT s.*, d.date AS arrival FROM rental_stay s
       JOIN deal_memo d ON d.id = s.deal_memo_id WHERE s.deal_memo_id = ?`
    )
    .get(dealMemoId) as StayRow | undefined
  return row ? toDto(row) : null
}

/** The invoicing company's country and VAT regime (setup assistant, own company) */
function hostTax(): { code: string; country: string; smallBusiness: boolean } {
  const host = getSqlite()
    .prepare(
      `SELECT a.country_code, a.country, c.vat_regime FROM company c
       LEFT JOIN address a ON a.id = c.address_id WHERE c.is_default_for_invoicing = 1`
    )
    .get() as
    | { country_code: string | null; country: string | null; vat_regime: string }
    | undefined
  const country = host?.country ?? ''
  return {
    code: countryCodeOf(host?.country_code ?? '', country) ?? '',
    country,
    smallBusiness: isSmallBusiness(host?.vat_regime)
  }
}

/** Where the house is; Germany without an own address */
function hostCountry(): RegistrationCountry {
  const { code, country } = hostTax()
  return registrationCountry(code, country)
}

/** VAT on Beherbergung where the house is; a rate set on the booking wins */
const LODGING_VAT_RATE: Record<RegistrationCountry, number> = { DE: 7, AT: 10 }

/** The VAT rate of lodging where the host is; 0 for a small business (Kleinunternehmer) */
export function lodgingVatRate(): number {
  return hostTax().smallBusiness ? 0 : LODGING_VAT_RATE[hostCountry()]
}

/** The VAT rate of a job (general edition): 19 %, 20 % in Austria, 0 for a small business */
export function jobVatRate(): number {
  const { code, smallBusiness } = hostTax()
  return defaultVatRate(code, smallBusiness ? 'small_business' : 'regular')
}

/** Why a small business charges no VAT, for its letters; '' for everyone else */
export function hostTaxNote(): string {
  const { code, smallBusiness } = hostTax()
  return smallBusiness ? smallBusinessNote(code) : ''
}

/**
 * The price of a booking. The booking keeps it net like a fee; the price as typed is stored with
 * the stay and counts as long as it still belongs to that net price. A small business charges the
 * same gross price without VAT, whatever rate an older booking was stored with.
 */
export function bookingPrice(dealMemoId: number): {
  grossCents: number | null
  netCents: number | null
  vatRate: number
} {
  const row = getSqlite()
    .prepare(
      `SELECT d.guarantee_cents AS net, d.guarantee_vat_rate AS rate, s.price_gross_cents AS typed
       FROM deal_memo d LEFT JOIN rental_stay s ON s.deal_memo_id = d.id WHERE d.id = ?`
    )
    .get(dealMemoId) as
    | { net: number | null; rate: number | null; typed: number | null }
    | undefined
  const stored = row?.rate ?? lodgingVatRate()
  const vatRate = hostTax().smallBusiness ? 0 : stored
  if (!row || row.net === null) return { grossCents: null, netCents: null, vatRate }
  const grossCents =
    row.typed !== null && netOf(row.typed, stored) === row.net
      ? row.typed
      : Math.round((row.net * (100 + stored)) / 100)
  return {
    grossCents,
    netCents: vatRate === stored ? row.net : netOf(grossCents, vatRate),
    vatRate
  }
}

/**
 * What a booking's stay still lacks for the Meldeschein; null without a stay, none where a
 * Verwaltung does the registration
 */
export function registrationGapsOf(dealMemoId: number): RegistrationGap[] | null {
  const stay = getStay(dealMemoId)
  if (!stay) return null
  const memo = getSqlite()
    .prepare('SELECT band_id, venue_id FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { band_id: number; venue_id: number | null }
  if (memo.venue_id !== null && getUnit(memo.venue_id).registrationByManager) return []
  return registrationGaps({
    ...stay,
    guestEmail: getGuest(memo.band_id)?.email ?? '',
    country: hostCountry()
  })
}

/** What a booking's payment was derived from, read before a change */
type PaymentBasis = { netCents: number | null; commissionCents: number | null }

function commissionOf(grossCents: number | null, percent: number | null): number | null {
  return grossCents === null || !percent ? null : Math.round((grossCents * percent) / 100)
}

/** What a portal collects: the price without the pets' surcharge, which the guest pays the house */
function portalPrice(dealMemoId: number): number | null {
  const { grossCents } = bookingPrice(dealMemoId)
  const row = getSqlite()
    .prepare('SELECT pet_fee_cents AS fee FROM rental_stay WHERE deal_memo_id = ?')
    .get(dealMemoId) as { fee: number | null } | undefined
  return grossCents === null ? null : grossCents - (row?.fee ?? 0)
}

function paymentBasis(dealMemoId: number): PaymentBasis {
  const memo = getSqlite()
    .prepare('SELECT venue_id, guarantee_cents FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { venue_id: number | null; guarantee_cents: number | null }
  const unit = memo.venue_id === null ? DEFAULT_RENTAL_UNIT : getUnit(memo.venue_id)
  return {
    netCents: memo.guarantee_cents,
    commissionCents: commissionOf(portalPrice(dealMemoId), unit.commissionPercent)
  }
}

/** A booking as it was before a change of unit, dates or guest */
export type BookingBefore = {
  arrival: string
  unitId: number | null
  unitName: string
  guestId: number
  stay: RentalStayDto | null
  quoteCents: number | null
  payment: PaymentBasis
}

export function bookingBefore(dealMemoId: number): BookingBefore {
  const memo = getSqlite()
    .prepare(
      `SELECT d.date, d.venue_id, d.band_id, v.name FROM deal_memo d
       LEFT JOIN venue v ON v.id = d.venue_id WHERE d.id = ?`
    )
    .get(dealMemoId) as
    | { date: string; venue_id: number | null; band_id: number; name: string | null }
    | undefined
  if (!memo) throw new TRPCError({ code: 'NOT_FOUND', message: 'Buchung nicht gefunden' })
  return {
    arrival: memo.date,
    unitId: memo.venue_id,
    unitName: memo.name ?? '',
    guestId: memo.band_id,
    stay: getStay(dealMemoId),
    quoteCents: quoteOf(dealMemoId)?.totalCents ?? null,
    payment: paymentBasis(dealMemoId)
  }
}

/**
 * Stores the stay of a booking whose unit, dates or guest just changed, and takes back what no
 * longer holds: blocked in the other channels, Meldeschein, arrival time, the old guest's
 * travellers. Nights the booking left are listed to be freed. The price stays as agreed; when the
 * price list now gives another one, that is returned as a question for the host.
 */
export function moveStay(
  dealMemoId: number,
  input: RentalStayInput,
  before: BookingBefore
): RentalPriceQuestion | null {
  const sqlite = getSqlite()
  return sqlite.transaction(() => {
    const stay = saveStay(dealMemoId, input, before.payment)
    const now = sqlite
      .prepare('SELECT date, venue_id, band_id FROM deal_memo WHERE id = ?')
      .get(dealMemoId) as { date: string; venue_id: number | null; band_id: number }
    const old = before.stay
    if (old) {
      const otherUnit = now.venue_id !== before.unitId
      const otherArrival = now.date !== before.arrival
      const moved = otherUnit || otherArrival || stay.departure !== old.departure
      const otherGuest = now.band_id !== before.guestId
      const otherPersons =
        stay.adults !== old.adults || stay.childrenAges.join() !== old.childrenAges.join()
      const set = (sql: string, ...values: unknown[]): void =>
        void sqlite
          .prepare(`UPDATE rental_stay SET ${sql} WHERE deal_memo_id = ?`)
          .run(...values, dealMemoId)
      if (moved || stay.channel !== old.channel) set('blocked_at = NULL')
      if (moved || otherGuest || otherPersons) set('registered_at = NULL')
      if (otherArrival || otherGuest) set("arrival_time = ''")
      // An entered Kurbeitrag held for the old nights only
      if (otherUnit || stay.nights !== old.nights) set('tax_cents = NULL')
      if (otherGuest) {
        const guest = getGuest(now.band_id)
        set(
          'guest_address = ?, travellers = ?',
          guest ? guestAddressLine(guest) : '',
          guest ? guestTravellers(guest) : ''
        )
      }
      const leftNights = otherUnit || now.date > before.arrival || stay.departure < old.departure
      if (old.blockedAt && leftNights) {
        const left = { unit: before.unitName, from: before.arrival, to: old.departure }
        set('releases = ?', JSON.stringify([...old.releases, left]))
      }
    }
    const newCents = quoteOf(dealMemoId)?.totalCents ?? null
    const oldCents = bookingPrice(dealMemoId).grossCents
    if (newCents === null || oldCents === null) return null
    if (newCents === before.quoteCents || newCents === oldCents) return null
    return { oldCents, newCents, paid: isPaid(dealMemoId) }
  })()
}

/** Whether the guest's payment is ticked as received */
function isPaid(dealMemoId: number): boolean {
  return (
    getSqlite()
      .prepare("SELECT 1 FROM event_step_done WHERE deal_memo_id = ? AND step = 'deposit'")
      .get(dealMemoId) !== undefined
  )
}

/**
 * Sets what the guest pays (gross, cents; null clears it) and, where given, the pets' part of it
 * and the Kurbeitrag; payment and commission follow
 */
export function setPrice(
  dealMemoId: number,
  grossCents: number | null,
  parts: RentalPriceParts = {}
): void {
  const sqlite = getSqlite()
  arrivalOf(dealMemoId)
  if ((parts.petFeeCents ?? 0) > (grossCents ?? 0)) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Der Aufpreis für Haustiere ist höher als der Preis, in dem er enthalten ist.'
    })
  }
  sqlite.transaction(() => {
    const before = paymentBasis(dealMemoId)
    writePrice(dealMemoId, grossCents, lodgingVatRate())
    const set = (column: 'pet_fee_cents' | 'tax_cents', cents: number | null): void =>
      void sqlite
        .prepare(`UPDATE rental_stay SET ${column} = ? WHERE deal_memo_id = ?`)
        .run(cents, dealMemoId)
    if (parts.petFeeCents !== undefined) set('pet_fee_cents', parts.petFeeCents)
    if (parts.taxCents !== undefined) set('tax_cents', parts.taxCents)
    settlePayment(dealMemoId, before)
  })()
}

function writePrice(dealMemoId: number, grossCents: number | null, rate: number): void {
  const sqlite = getSqlite()
  sqlite
    .prepare(
      `UPDATE deal_memo SET guarantee_cents = ?, guarantee_vat_rate = ?,
       updated_at = datetime('now') WHERE id = ?`
    )
    .run(grossCents === null ? null : netOf(grossCents, rate), rate, dealMemoId)
  sqlite
    .prepare('UPDATE rental_stay SET price_gross_cents = ? WHERE deal_memo_id = ?')
    .run(grossCents, dealMemoId)
}

/**
 * Stores the stay of a booking; the departure must come after the arrival. `before`: the payment's
 * basis when the booking itself changed already.
 */
export function saveStay(
  dealMemoId: number,
  input: RentalStayInput,
  before?: PaymentBasis
): RentalStayDto {
  const arrival = arrivalOf(dealMemoId)
  if (nightsBetween(arrival, input.departure) < 1) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'Die Abreise muss nach der Anreise liegen.'
    })
  }
  const values = {
    departure: input.departure,
    adults: input.adults,
    children_ages: JSON.stringify(input.childrenAges),
    pets: input.pets,
    channel: input.channel,
    channel_ref: input.channelRef
  }
  const basis = before ?? paymentBasis(dealMemoId)
  const old = getStay(dealMemoId)
  const sqlite = getSqlite()
  sqlite.transaction(() => {
    const updated = sqlite
      .prepare(
        `UPDATE rental_stay SET departure = @departure, adults = @adults,
         children_ages = @children_ages, pets = @pets, channel = @channel,
         channel_ref = @channel_ref WHERE deal_memo_id = @deal_memo_id`
      )
      .run({ ...values, deal_memo_id: dealMemoId })
    if (updated.changes === 0) {
      sqlite
        .prepare(
          `INSERT INTO rental_stay (id, deal_memo_id, departure, adults, children_ages, pets,
           channel, channel_ref) VALUES (@id, @deal_memo_id, @departure, @adults,
           @children_ages, @pets, @channel, @channel_ref)`
        )
        .run({ ...values, id: nextRowId(), deal_memo_id: dealMemoId })
      // The Meldeschein starts with the guest's own address and travellers
      const band = sqlite.prepare('SELECT band_id FROM deal_memo WHERE id = ?').get(dealMemoId) as {
        band_id: number
      }
      const guest = getGuest(band.band_id)
      if (guest) {
        sqlite
          .prepare(
            'UPDATE rental_stay SET guest_address = ?, travellers = ? WHERE deal_memo_id = ?'
          )
          .run(guestAddressLine(guest), guestTravellers(guest), dealMemoId)
      }
    }
    if (old) dropOutdated(old, input)
    fillPrice(dealMemoId)
    settlePayment(dealMemoId, basis)
  })()
  return getStay(dealMemoId)!
}

/** Takes back entered amounts a changed stay makes wrong: Kurbeitrag, pets, the payment's tick */
function dropOutdated(old: RentalStayDto, input: RentalStayInput): void {
  const set = (sql: string): void =>
    void getSqlite()
      .prepare(`UPDATE rental_stay SET ${sql} WHERE deal_memo_id = ?`)
      .run(old.dealMemoId)
  if (
    input.adults !== old.adults ||
    input.childrenAges.join() !== old.childrenAges.join() ||
    input.departure !== old.departure
  ) {
    set('tax_cents = NULL')
  }
  if (input.pets !== old.pets) set('pet_fee_cents = NULL')
  // Ticked for a portal's booking, only Kurbeitrag and pets were received, not the whole price
  if (COMMISSION_CHANNELS.includes(old.channel) && SELF_PAID_CHANNELS.includes(input.channel)) {
    getSqlite()
      .prepare("DELETE FROM event_step_done WHERE deal_memo_id = ? AND step = 'deposit'")
      .run(old.dealMemoId)
  }
}

/** Stores what is asked or settled around a stay (arrival time, Meldeschein, commission, Storno) */
export function saveStayDetails(dealMemoId: number, details: RentalStayDetails): RentalStayDto {
  const changed = getSqlite()
    .prepare(
      `UPDATE rental_stay SET arrival_time = @arrival_time, guest_address = @guest_address,
       travellers = @travellers, commission_cents = @commission_cents,
       cancellation_fee_cents = @cancellation_fee_cents WHERE deal_memo_id = @deal_memo_id`
    )
    .run({
      deal_memo_id: dealMemoId,
      arrival_time: details.arrivalTime,
      guest_address: details.guestAddress,
      travellers: details.travellers,
      commission_cents: details.commissionCents,
      cancellation_fee_cents: details.cancellationFeeCents
    })
  if (changed.changes === 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Erst den Aufenthalt eintragen.' })
  }
  return getStay(dealMemoId)!
}

/** A booking without a price gets the one from the unit's price list */
function fillPrice(dealMemoId: number): void {
  const memo = getSqlite()
    .prepare('SELECT guarantee_cents, guarantee_vat_rate FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { guarantee_cents: number | null; guarantee_vat_rate: number | null }
  const gross = quoteOf(dealMemoId)?.totalCents ?? null
  if (memo.guarantee_cents !== null || gross === null) return
  writePrice(dealMemoId, gross, memo.guarantee_vat_rate ?? lodgingVatRate())
}

/**
 * Keeps the payment due and the commission in step with price, dates and channel. Where the guest
 * pays the house: one payment of the whole price, due the unit's payment days before arrival, but
 * never before today. For Booking.com and Airbnb, which collect themselves: their commission of
 * the price. A payment already received and amounts entered by hand (another amount than the one
 * `before` led to) stay.
 */
function settlePayment(dealMemoId: number, before: PaymentBasis): void {
  const sqlite = getSqlite()
  const row = sqlite
    .prepare(
      `SELECT d.date, d.venue_id, d.guarantee_cents, s.channel, s.commission_cents
       FROM deal_memo d JOIN rental_stay s ON s.deal_memo_id = d.id WHERE d.id = ?`
    )
    .get(dealMemoId) as
    | {
        date: string
        venue_id: number | null
        guarantee_cents: number | null
        channel: RentalChannel
        commission_cents: number | null
      }
    | undefined
  if (!row) return
  const unit = row.venue_id === null ? DEFAULT_RENTAL_UNIT : getUnit(row.venue_id)

  if (!COMMISSION_CHANNELS.includes(row.channel)) {
    sqlite
      .prepare('UPDATE rental_stay SET commission_cents = NULL WHERE deal_memo_id = ?')
      .run(dealMemoId)
  } else if (row.commission_cents === null || row.commission_cents === before.commissionCents) {
    sqlite
      .prepare('UPDATE rental_stay SET commission_cents = ? WHERE deal_memo_id = ?')
      .run(commissionOf(portalPrice(dealMemoId), unit.commissionPercent), dealMemoId)
  }

  if (isPaid(dealMemoId)) return
  const deposits = sqlite
    .prepare('SELECT id, amount_cents, paid_at FROM deal_memo_deposit WHERE deal_memo_id = ?')
    .all(dealMemoId) as Array<{ id: number; amount_cents: number; paid_at: string | null }>
  const own = deposits[0]
  if (deposits.length > 1 || own?.paid_at) return
  if (own && own.amount_cents !== before.netCents) return
  const price = row.guarantee_cents
  if (!price || !SELF_PAID_CHANNELS.includes(row.channel)) {
    if (own) sqlite.prepare('DELETE FROM deal_memo_deposit WHERE id = ?').run(own.id)
    return
  }
  const wanted = addDaysIso(row.date, -unit.paymentDaysBefore)
  const today = localToday()
  const due = wanted < today ? today : wanted
  if (own) {
    sqlite
      .prepare('UPDATE deal_memo_deposit SET amount_cents = ?, due_date = ? WHERE id = ?')
      .run(price, due, own.id)
    return
  }
  sqlite
    .prepare(
      `INSERT INTO deal_memo_deposit (id, deal_memo_id, position, amount_cents, due_date)
       VALUES (?, ?, 1, ?, ?)`
    )
    .run(nextRowId(), dealMemoId, price, due)
}

/** Today's local day */
function localToday(): string {
  return new Date().toLocaleDateString('sv-SE')
}

/** Ticks (with the day) or clears the Meldeschein or the blocking in the other channels */
export function markStay(
  dealMemoId: number,
  what: 'registered' | 'blocked' | 'released',
  day: string | null
): RentalStayDto {
  // Freed again in the other channels: nothing left to free, and a cancelled booking blocks none
  if (what === 'released') {
    getSqlite()
      .prepare(
        `UPDATE rental_stay SET releases = '[]', blocked_at = CASE WHEN EXISTS (SELECT 1
           FROM deal_memo d WHERE d.id = deal_memo_id AND d.status = 'cancelled')
           THEN NULL ELSE blocked_at END WHERE deal_memo_id = ?`
      )
      .run(dealMemoId)
    return getStay(dealMemoId)!
  }
  const column = what === 'registered' ? 'registered_at' : 'blocked_at'
  const changed = getSqlite()
    .prepare(`UPDATE rental_stay SET ${column} = ? WHERE deal_memo_id = ?`)
    .run(day, dealMemoId)
  if (changed.changes === 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Erst den Aufenthalt eintragen.' })
  }
  return getStay(dealMemoId)!
}

/** Marks the arrival time as settled outside the program (from the dashboard's selection) */
export function settleArrivalTime(dealMemoId: number): void {
  getSqlite()
    .prepare(
      `UPDATE rental_stay SET arrival_time = 'nach Absprache'
       WHERE deal_memo_id = ? AND arrival_time = ''`
    )
    .run(dealMemoId)
}

type UnitRow = {
  price_person_night_cents: number | null
  seasons: string
  pets_allowed: number
  pet_fee_cents: number | null
  tax_adult_night_cents: number | null
  tax_child_night_cents: number | null
  tax_child_from_age: number
  channels: string
  payment_days_before: number
  commission_percent: number | null
  price_mode: string
  weekend_surcharge_percent: number
  cleaning_fee_cents: number | null
  min_nights: number
  registration_by_manager: number
  size_sqm: number | null
  max_adults: number | null
  max_children: number | null
  rooms: number | null
  bedrooms: number | null
  beds: number | null
  bathrooms: number | null
  floor: string
  amenities: string
  check_in_from: string
  check_out_until: string
  description: string
  arrival_info: string
  color: string | null
}

/** The price list of a unit, the defaults while none is stored */
export function getUnit(venueId: number): RentalUnitInput {
  const row = unitRow(venueId)
  if (!row) return DEFAULT_RENTAL_UNIT
  return {
    pricePersonNightCents: row.price_person_night_cents,
    seasons: parseJsonArray(row.seasons)
      .map((season) => RentalSeason.safeParse(season))
      .flatMap((parsed) => (parsed.success ? [parsed.data] : [])),
    petsAllowed: row.pets_allowed !== 0,
    petFeeCents: row.pet_fee_cents,
    taxAdultNightCents: row.tax_adult_night_cents,
    taxChildNightCents: row.tax_child_night_cents,
    taxChildFromAge: row.tax_child_from_age,
    channels: parseJsonArray(row.channels).filter(
      (channel): channel is RentalChannel => RentalChannel.safeParse(channel).success
    ),
    paymentDaysBefore: row.payment_days_before,
    commissionPercent: row.commission_percent,
    priceMode: row.price_mode === 'unit' ? 'unit' : 'person',
    weekendSurchargePercent: row.weekend_surcharge_percent,
    cleaningFeeCents: row.cleaning_fee_cents,
    minNights: Math.max(1, row.min_nights),
    registrationByManager: row.registration_by_manager === 1
  }
}

function unitRow(venueId: number): UnitRow | undefined {
  return getSqlite().prepare('SELECT * FROM rental_unit WHERE venue_id = ?').get(venueId) as
    | UnitRow
    | undefined
}

/** A unit's description: size, rooms, who fits (with the venue's capacity), equipment, times */
export function getUnitDetails(venueId: number): RentalUnitDetails {
  const row = unitRow(venueId)
  const venue = getSqlite().prepare('SELECT capacity FROM venue WHERE id = ?').get(venueId) as
    | { capacity: number | null }
    | undefined
  const maxGuests = venue?.capacity ?? null
  if (!row) return { ...EMPTY_UNIT_DETAILS, maxGuests }
  return {
    sizeSqm: row.size_sqm,
    maxGuests,
    maxAdults: row.max_adults,
    maxChildren: row.max_children,
    rooms: row.rooms,
    bedrooms: row.bedrooms,
    beds: row.beds,
    bathrooms: row.bathrooms,
    floor: row.floor,
    amenities: parseJsonArray(row.amenities).filter(
      (item): item is RentalAmenity => RentalAmenity.safeParse(item).success
    ),
    checkInFrom: row.check_in_from,
    checkOutUntil: row.check_out_until,
    description: row.description,
    arrivalInfo: row.arrival_info ?? '',
    color: row.color ?? null
  }
}

/** Stores a unit's description; the guests in all go to the venue's capacity */
export function saveUnitDetails(venueId: number, details: RentalUnitDetails): RentalUnitDetails {
  const sqlite = getSqlite()
  sqlite.transaction(() => {
    if (!unitRow(venueId)) saveUnit(venueId, DEFAULT_RENTAL_UNIT)
    sqlite
      .prepare(
        `UPDATE rental_unit SET size_sqm = @size_sqm, max_adults = @max_adults,
         max_children = @max_children, rooms = @rooms, bedrooms = @bedrooms, beds = @beds,
         bathrooms = @bathrooms, floor = @floor, amenities = @amenities,
         check_in_from = @check_in_from, check_out_until = @check_out_until,
         description = @description, arrival_info = @arrival_info, color = @color WHERE venue_id = @venue_id`
      )
      .run({
        venue_id: venueId,
        size_sqm: details.sizeSqm,
        max_adults: details.maxAdults,
        max_children: details.maxChildren,
        rooms: details.rooms,
        bedrooms: details.bedrooms,
        beds: details.beds,
        bathrooms: details.bathrooms,
        floor: details.floor,
        amenities: JSON.stringify(details.amenities),
        check_in_from: details.checkInFrom,
        check_out_until: details.checkOutUntil,
        description: details.description,
        arrival_info: details.arrivalInfo,
        color: details.color
      })
    sqlite
      .prepare("UPDATE venue SET capacity = ?, updated_at = datetime('now') WHERE id = ?")
      .run(details.maxGuests, venueId)
  })()
  return getUnitDetails(venueId)
}

export function saveUnit(venueId: number, unit: RentalUnitInput): RentalUnitInput {
  const values = {
    venue_id: venueId,
    price_person_night_cents: unit.pricePersonNightCents,
    seasons: JSON.stringify([...unit.seasons].sort((a, b) => a.from.localeCompare(b.from))),
    pets_allowed: unit.petsAllowed ? 1 : 0,
    pet_fee_cents: unit.petFeeCents,
    tax_adult_night_cents: unit.taxAdultNightCents,
    tax_child_night_cents: unit.taxChildNightCents,
    tax_child_from_age: unit.taxChildFromAge,
    channels: JSON.stringify(unit.channels),
    payment_days_before: unit.paymentDaysBefore,
    commission_percent: unit.commissionPercent,
    price_mode: unit.priceMode,
    weekend_surcharge_percent: unit.weekendSurchargePercent,
    cleaning_fee_cents: unit.cleaningFeeCents,
    min_nights: unit.minNights,
    registration_by_manager: unit.registrationByManager ? 1 : 0
  }
  const sqlite = getSqlite()
  const updated = sqlite
    .prepare(
      `UPDATE rental_unit SET price_person_night_cents = @price_person_night_cents,
       seasons = @seasons, pets_allowed = @pets_allowed, pet_fee_cents = @pet_fee_cents,
       tax_adult_night_cents = @tax_adult_night_cents,
       tax_child_night_cents = @tax_child_night_cents, tax_child_from_age = @tax_child_from_age,
       channels = @channels, payment_days_before = @payment_days_before,
       commission_percent = @commission_percent, price_mode = @price_mode,
       weekend_surcharge_percent = @weekend_surcharge_percent,
       cleaning_fee_cents = @cleaning_fee_cents, min_nights = @min_nights,
       registration_by_manager = @registration_by_manager
       WHERE venue_id = @venue_id`
    )
    .run(values)
  if (updated.changes === 0) {
    sqlite
      .prepare(
        `INSERT INTO rental_unit (id, venue_id, price_person_night_cents, seasons, pets_allowed,
         pet_fee_cents, tax_adult_night_cents, tax_child_night_cents, tax_child_from_age,
         channels, payment_days_before, commission_percent, price_mode,
         weekend_surcharge_percent, cleaning_fee_cents, min_nights, registration_by_manager)
         VALUES (@id, @venue_id,
         @price_person_night_cents, @seasons, @pets_allowed, @pet_fee_cents,
         @tax_adult_night_cents, @tax_child_night_cents, @tax_child_from_age, @channels,
         @payment_days_before, @commission_percent, @price_mode, @weekend_surcharge_percent,
         @cleaning_fee_cents, @min_nights, @registration_by_manager)`
      )
      .run({ ...values, id: nextRowId() })
  }
  return getUnit(venueId)
}

/** Every unit (venue) with its kind and description, for the unit buttons and lists */
export function listUnits(): Array<{
  id: number
  name: string
  kind: string
  details: RentalUnitDetails
}> {
  const venues = getSqlite()
    .prepare('SELECT id, name, kind FROM venue ORDER BY name COLLATE NOCASE')
    .all() as Array<{ id: number; name: string; kind: string }>
  return venues.map((venue) => ({ ...venue, details: getUnitDetails(venue.id) }))
}

/** Who fits the unit, whether pets may come and its shortest stay */
export function unitLimits(venueId: number): RentalUnitLimits {
  const details = getUnitDetails(venueId)
  const unit = getUnit(venueId)
  return {
    maxGuests: details.maxGuests,
    maxAdults: details.maxAdults,
    maxChildren: details.maxChildren,
    petsAllowed: unit.petsAllowed,
    minNights: unit.minNights
  }
}

/** A booking's stay by its unit's price list, an entered Kurbeitrag first; null without a stay */
export function quoteOf(dealMemoId: number): RentalQuote | null {
  const stay = getStay(dealMemoId)
  if (!stay) return null
  const memo = getSqlite()
    .prepare('SELECT date, venue_id FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { date: string; venue_id: number | null }
  const unit = memo.venue_id ? getUnit(memo.venue_id) : DEFAULT_RENTAL_UNIT
  const quote = quoteStay(stay, memo.date, stay.nights, unit)
  return { ...quote, taxCents: stay.taxCents ?? quote.taxCents }
}

/**
 * Every stored departure by booking, for the calendar and the booking list. A job of several days
 * (general edition) ends the same way: with the day after its last.
 */
export function listDepartures(): Array<{ dealMemoId: number; departure: string }> {
  if (currentEdition() === 'general') {
    return getSqlite()
      .prepare(
        `SELECT j.deal_memo_id AS dealMemoId, date(j.end_date, '+1 day') AS departure
         FROM rental_job j JOIN deal_memo d ON d.id = j.deal_memo_id WHERE j.end_date > d.date`
      )
      .all() as Array<{ dealMemoId: number; departure: string }>
  }
  const rows = getSqlite()
    .prepare('SELECT deal_memo_id, departure FROM rental_stay')
    .all() as Array<{
    deal_memo_id: number
    departure: string
  }>
  return rows.map((row) => ({ dealMemoId: row.deal_memo_id, departure: row.departure }))
}

/**
 * The occupancy plan from..to (ISO days, inclusive): every unit (venue) and the bookings with a
 * night in that time, not cancelled or archived. A booking without a stay counts as one night.
 */
export function occupancy(
  from: string,
  to: string
): {
  units: Array<{ id: number; name: string }>
  stays: OccupancyStay[]
  blocks: RentalBlock[]
  portals: PortalPeriod[]
} {
  const sqlite = getSqlite()
  const units = sqlite
    .prepare('SELECT id, name FROM venue ORDER BY name COLLATE NOCASE')
    .all() as Array<{
    id: number
    name: string
  }>
  const stays = sqlite
    .prepare(
      `SELECT d.id AS dealMemoId, d.name, b.name AS guestName, d.venue_id AS venueId,
         d.date AS arrival, d.status, COALESCE(s.departure, date(d.date, '+1 day')) AS departure,
         s.adults + json_array_length(s.children_ages) AS persons, s.channel
       FROM deal_memo d LEFT JOIN rental_stay s ON s.deal_memo_id = d.id
       LEFT JOIN band b ON b.id = d.band_id
       WHERE d.venue_id IS NOT NULL AND d.status != 'cancelled' AND d.archived_at IS NULL
         AND d.date <= @to AND COALESCE(s.departure, date(d.date, '+1 day')) > @from
       ORDER BY d.date`
    )
    .all({ from, to }) as OccupancyStay[]
  const portals = portalGaps(localIsoDate()).filter((gap) => gap.from <= to && gap.until > from)
  return { units, stays, blocks: listBlocks(from, to), portals }
}

/** The tax code of a VAT rate for a stay's invoice line */
function taxCodeOf(rate: number): InvoiceLineItemInput['taxCode'] {
  if (rate === 0) return 'exempt'
  return rate < 19 ? 'reduced' : 'standard'
}

const euro = (cents: number): number => cents / 100

const germanDay = (day: string): string => day.split('-').reverse().join('.')

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** A job's invoice (general edition): its offer's lines, else one with its name and net price */
function jobInvoiceLines(dealMemoId: number): ReturnType<typeof invoiceLines> {
  const job = getSqlite()
    .prepare(
      'SELECT name, date, band_id, guarantee_cents, guarantee_vat_rate FROM deal_memo WHERE id = ?'
    )
    .get(dealMemoId) as
    | {
        name: string
        date: string
        band_id: number
        guarantee_cents: number | null
        guarantee_vat_rate: number | null
      }
    | undefined
  if (!job) return null
  const rate = hostTax().smallBusiness ? 0 : (job.guarantee_vat_rate ?? jobVatRate())
  const { lines, endDate } = getJobDetails(dealMemoId)
  // The price on the job rules: lines that do not add up to it are not billed
  const billed: JobLine[] =
    lines.length > 0 && jobLinesTotal(lines) === job.guarantee_cents
      ? lines
      : [
          {
            description: job.name,
            quantity: 1,
            unit: 'service',
            unitPriceCents: job.guarantee_cents ?? 0
          }
        ]
  return {
    lineItems: billed.map(({ unitPriceCents, ...line }) => ({
      ...line,
      unitPriceNet: euro(unitPriceCents),
      taxRate: rate,
      taxCode: taxCodeOf(rate)
    })),
    periodStartDate: job.date,
    periodEndDate: endDate ?? job.date,
    recipientBandId: job.band_id
  }
}

/**
 * The lines of a booking's invoice: the stay at the booking's net price and VAT rate, and the
 * Kurbeitrag apart, passed through without VAT. A cancelled booking with a cancellation fee is
 * billed that fee instead, without one there is nothing to bill (no lines). A job of the general
 * edition is billed its name and price. Null for a rental booking without a stay.
 */
export function invoiceLines(dealMemoId: number): {
  lineItems: InvoiceLineItemInput[]
  periodStartDate: string
  periodEndDate: string
  recipientBandId: number
} | null {
  if (currentEdition() === 'general') return jobInvoiceLines(dealMemoId)
  const stay = getStay(dealMemoId)
  if (!stay) return null
  const memo = getSqlite()
    .prepare(
      `SELECT d.date, d.status, d.band_id, v.name AS unit
       FROM deal_memo d LEFT JOIN venue v ON v.id = d.venue_id WHERE d.id = ?`
    )
    .get(dealMemoId) as {
    date: string
    status: string
    band_id: number
    unit: string | null
  }
  const { netCents, vatRate: rate } = bookingPrice(dealMemoId)
  const period = `${germanDay(memo.date)} – ${germanDay(stay.departure)}`
  const base = {
    periodStartDate: memo.date,
    periodEndDate: stay.departure,
    recipientBandId: memo.band_id
  }
  if (memo.status === 'cancelled') {
    // Whether a cancellation fee is taxed depends on the case; it keeps the stay's rate here and
    // can be changed on the draft
    const fee = stay.cancellationFeeCents
    if (!fee) return { ...base, lineItems: [] }
    return {
      ...base,
      lineItems: [
        {
          description: `Stornogebühr ${memo.unit ?? ''}, ${period}`.replace(' ,', ','),
          quantity: 1,
          unit: 'service',
          unitPriceNet: euro(netOf(fee, rate)),
          taxRate: rate,
          taxCode: taxCodeOf(rate)
        }
      ]
    }
  }
  const persons = stay.adults + stay.childrenAges.length
  const nights = count(stay.nights, 'Nacht', 'Nächte')
  const lines: InvoiceLineItemInput[] = [
    {
      description:
        `Übernachtung ${memo.unit ?? ''}, ${period}, ${nights}, ${count(persons, 'Person', 'Personen')}` +
        (stay.pets > 0 ? `, ${stay.pets} Haustier${stay.pets === 1 ? '' : 'e'}` : ''),
      quantity: 1,
      unit: 'service',
      unitPriceNet: euro(netCents ?? 0),
      taxRate: rate,
      taxCode: taxCodeOf(rate)
    }
  ]
  const tax = quoteOf(dealMemoId)?.taxCents
  if (tax) {
    lines.push({
      description: `Kurbeitrag, ${nights} (durchlaufender Posten)`,
      quantity: 1,
      unit: 'service',
      unitPriceNet: euro(tax),
      taxRate: 0,
      taxCode: 'not_taxable'
    })
  }
  return { ...base, lineItems: lines }
}

export type RentalOpenItemRow = {
  kind: 'registration' | 'block' | 'arrival' | 'release' | 'cancellation' | 'deposit'
  eventId: number
  eventName: string
  eventDate: string
  bandName: string | null
  date: string
  /** cancellation: the fee in euros */
  depositAmount?: number
}

/** Arrival time is asked this many days before arrival */
export const ARRIVAL_TIME_DAYS = 7

/**
 * The rental edition's open points, for bookings with a stay that are not cancelled or archived:
 * - arrival: arrival within ARRIVAL_TIME_DAYS and no arrival time agreed
 * - registration: the guest has arrived and the Meldeschein is not filled in; none where a
 *   Verwaltung does the registration (the unit's registrationByManager)
 * - block: the stay is still ahead and not blocked in the unit's other channels; only when the
 *   unit's price list names a channel other than the booking's own
 * - release: nights still blocked elsewhere although the booking moved or was cancelled
 * - deposit: Kurbeitrag and pets of a portal's booking, which the guest transfers to the house;
 *   once the stay is over only where the amount was entered, not merely worked out
 * A booking only asked for has just the blocking: nothing is due from the guest yet.
 */
export function rentalOpenItems(today: string, eventId?: number): RentalOpenItemRow[] {
  const arrivalHorizon = addDaysIso(today, ARRIVAL_TIME_DAYS)
  const rows = getSqlite()
    .prepare(
      `SELECT d.id, d.name, d.date, d.status, b.name AS band_name, s.departure, s.channel,
         s.registered_at, s.blocked_at, s.arrival_time, u.channels,
         COALESCE(u.registration_by_manager, 0) AS by_manager
       FROM rental_stay s
       JOIN deal_memo d ON d.id = s.deal_memo_id
       LEFT JOIN band b ON b.id = d.band_id
       LEFT JOIN rental_unit u ON u.venue_id = d.venue_id
       WHERE d.status != 'cancelled' AND d.archived_at IS NULL
         AND (@eventId IS NULL OR d.id = @eventId)
         AND ((s.registered_at IS NULL AND d.date <= @today
             AND COALESCE(u.registration_by_manager, 0) = 0)
           OR (s.blocked_at IS NULL AND s.departure > @today)
           OR (s.arrival_time = '' AND d.date >= @today AND d.date <= @arrivalHorizon))`
    )
    .all({ today, arrivalHorizon, eventId: eventId ?? null }) as Array<{
    id: number
    name: string
    date: string
    status: string
    band_name: string | null
    departure: string
    channel: string
    registered_at: string | null
    blocked_at: string | null
    arrival_time: string
    channels: string | null
    by_manager: number
  }>
  const items: RentalOpenItemRow[] = []
  for (const row of rows) {
    const base = {
      eventId: row.id,
      eventName: row.name,
      eventDate: row.date,
      bandName: row.band_name
    }
    const confirmed = row.status === 'confirmed'
    if (confirmed && row.arrival_time === '' && row.date >= today && row.date <= arrivalHorizon) {
      items.push({ ...base, kind: 'arrival', date: addDaysIso(row.date, -ARRIVAL_TIME_DAYS) })
    }
    if (confirmed && row.registered_at === null && row.date <= today && row.by_manager === 0) {
      items.push({ ...base, kind: 'registration', date: row.date })
    }
    const otherChannels = channelsToBlock(parseJsonArray(row.channels ?? '[]'), row.channel)
    if (row.blocked_at === null && row.departure > today && otherChannels.length > 0) {
      // Due right away: until it is blocked, the other channels can sell the same nights
      items.push({ ...base, kind: 'block', date: row.date < today ? row.date : today })
    }
  }
  const portalStays = getSqlite()
    .prepare(
      `SELECT d.id AS eventId, d.name AS eventName, d.date AS eventDate, b.name AS bandName,
         COALESCE(u.payment_days_before, ${DEFAULT_RENTAL_UNIT.paymentDaysBefore}) AS days
       FROM rental_stay s JOIN deal_memo d ON d.id = s.deal_memo_id
       LEFT JOIN band b ON b.id = d.band_id
       LEFT JOIN rental_unit u ON u.venue_id = d.venue_id
       WHERE d.status = 'confirmed' AND d.archived_at IS NULL
         AND s.channel IN (${COMMISSION_CHANNELS.map((channel) => `'${channel}'`).join(', ')})
         AND (@eventId IS NULL OR d.id = @eventId)
         AND (s.departure > @today OR s.tax_cents > 0 OR s.pet_fee_cents > 0)`
    )
    .all({ today, eventId: eventId ?? null }) as Array<{
    eventId: number
    eventName: string
    eventDate: string
    bandName: string | null
    days: number
  }>
  for (const { days, ...base } of portalStays) {
    const date = addDaysIso(base.eventDate, -days)
    const stay = date <= today ? getStay(base.eventId) : null
    if (!stay) continue
    const taxCents = quoteOf(base.eventId)?.taxCents ?? null
    const cents = transferCents(stay.channel, { ...stay, taxCents })
    if (cents > 0) items.push({ ...base, kind: 'deposit', date, depositAmount: cents / 100 })
  }
  const left = getSqlite()
    .prepare(
      `SELECT d.id AS eventId, d.name AS eventName, d.date AS eventDate, b.name AS bandName,
         d.status, s.departure, s.blocked_at, s.releases
       FROM rental_stay s JOIN deal_memo d ON d.id = s.deal_memo_id
       LEFT JOIN band b ON b.id = d.band_id
       WHERE d.archived_at IS NULL AND (@eventId IS NULL OR d.id = @eventId)
         AND (s.releases != '[]' OR (d.status = 'cancelled' AND s.blocked_at IS NOT NULL))`
    )
    .all({ eventId: eventId ?? null }) as Array<{
    eventId: number
    eventName: string
    eventDate: string
    bandName: string | null
    status: string
    departure: string
    blocked_at: string | null
    releases: string
  }>
  for (const { status, departure, blocked_at, releases, ...base } of left) {
    const ends = parseReleases(releases).map((release) => release.to)
    if (status === 'cancelled' && blocked_at !== null) ends.push(departure)
    // Nights gone by need no freeing any more
    if (ends.some((end) => end > today)) items.push({ ...base, kind: 'release', date: today })
  }
  const fees = getSqlite()
    .prepare(
      `SELECT d.id AS eventId, d.name AS eventName, d.date AS eventDate, b.name AS bandName,
         s.cancellation_fee_cents AS feeCents
       FROM rental_stay s JOIN deal_memo d ON d.id = s.deal_memo_id
       LEFT JOIN band b ON b.id = d.band_id
       WHERE d.status = 'cancelled' AND d.archived_at IS NULL AND s.cancellation_fee_cents > 0
         AND (@eventId IS NULL OR d.id = @eventId)
         AND NOT EXISTS (SELECT 1 FROM invoice i WHERE i.deal_memo_id = d.id
           AND i.kind = 'invoice' AND i.status IN ('issued', 'overdue', 'paid'))
         AND NOT EXISTS (SELECT 1 FROM event_step_done e WHERE e.deal_memo_id = d.id
           AND e.step = 'invoice')`
    )
    .all({ eventId: eventId ?? null }) as Array<{
    eventId: number
    eventName: string
    eventDate: string
    bandName: string | null
    feeCents: number
  }>
  for (const { feeCents, ...base } of fees) {
    items.push({ ...base, kind: 'cancellation', date: today, depositAmount: feeCents / 100 })
  }
  return items
}

/**
 * Bookings of a unit whose stay shares a night with arrival..departure: not cancelled, not
 * archived, not `excludeId` itself. A booking without a stored stay counts as one night.
 */
export function findConflicts(query: {
  venueId: number
  arrival: string
  departure: string
  excludeId?: number
}): RentalConflictDto[] {
  const departure =
    nightsBetween(query.arrival, query.departure) >= 1 ? query.departure : nextDay(query.arrival)
  const rows = getSqlite()
    .prepare(
      `SELECT d.id, d.name, d.date, d.status,
         COALESCE(s.departure, date(d.date, '+1 day')) AS departure
       FROM deal_memo d LEFT JOIN rental_stay s ON s.deal_memo_id = d.id
       WHERE d.venue_id = @venueId AND d.status != 'cancelled' AND d.archived_at IS NULL
         AND d.id != @excludeId AND d.date < @departure
         AND COALESCE(s.departure, date(d.date, '+1 day')) > @arrival
       ORDER BY d.date`
    )
    .all({
      venueId: query.venueId,
      arrival: query.arrival,
      departure,
      excludeId: query.excludeId ?? -1
    }) as Array<{ id: number; name: string; date: string; status: string; departure: string }>
  const elsewhere = (period: Period, name: string, portal: RentalChannel | null) => ({
    dealMemoId: null,
    name,
    arrival: period.from,
    departure: period.until,
    status: '',
    portal
  })
  return [
    ...rows.map((row) => ({
      dealMemoId: row.id,
      name: row.name,
      arrival: row.date,
      departure: row.departure,
      status: row.status,
      portal: null
    })),
    ...listBlocks(query.arrival, addDaysIso(departure, -1), query.venueId).map((block) =>
      elsewhere(block, block.reason, null)
    ),
    // Exactly these nights: it is the portal's booking being entered here
    ...portalGaps(localIsoDate(), query.venueId)
      .filter((gap) => gap.from < departure && gap.until > query.arrival)
      .filter((gap) => gap.from !== query.arrival || gap.until !== departure)
      .map((gap) => elsewhere(gap, '', gap.channel))
  ]
}

/** The conflicts of a stored booking with its own unit and dates */
export function conflictsOf(dealMemoId: number): RentalConflictDto[] {
  const row = getSqlite()
    .prepare(
      `SELECT d.venue_id, d.date, s.departure FROM deal_memo d
       LEFT JOIN rental_stay s ON s.deal_memo_id = d.id WHERE d.id = ?`
    )
    .get(dealMemoId) as
    | { venue_id: number | null; date: string; departure: string | null }
    | undefined
  if (!row || row.venue_id === null) return []
  return findConflicts({
    venueId: row.venue_id,
    arrival: row.date,
    departure: row.departure ?? nextDay(row.date),
    excludeId: dealMemoId
  })
}
