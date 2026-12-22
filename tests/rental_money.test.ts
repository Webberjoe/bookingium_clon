// Branchenprofil (clone): what a booking costs, owes and bills - to the cent, by the host's
// country and VAT regime, and after the booking moved to other dates, another guest or channel.
import 'reflect-metadata'
import Database from 'better-sqlite3'
import { container } from 'tsyringe'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import {
  bookingPrice,
  getStay,
  invoiceLines,
  jobVatRate,
  markStay,
  quoteOf,
  rentalOpenItems,
  saveUnit,
  setPrice,
  settleArrivalTime
} from '../src/main/rental/RentalStayService'
import {
  createGuest,
  deleteGuest,
  getGuest,
  listGuests,
  saveGuest
} from '../src/main/rental/RentalGuestService'
import {
  cancelBooking,
  createBooking,
  setup,
  updateBooking
} from '../src/main/rental/RentalBookingService'
import { letterOf } from '../src/main/rental/LetterService'
import { letterContent } from '../src/main/rental/letterText'
import { guestInputOf } from '../src/renderer/src/components/rental/bookingForm'
import { quickIssueDates } from '../src/renderer/src/components/invoice/invoiceFormState'
import { MERGE_ORDER } from '../src/main/sync/merge'
import { ALIAS_KEYS } from '../src/main/sync/tables'
import { EventStepService } from '../src/main/services/EventStepService'
import { OpenItemsService } from '../src/main/services/OpenItemsService'
import {
  DEFAULT_RENTAL_UNIT,
  EMPTY_GUEST,
  ensureRentalTables,
  invoicedGross,
  type RentalStayInput
} from '../src/main/rental/stay'

setupTestDb()

let unit: number
let other: number
let anna: number
let paul: number

const run = (sql: string, ...values: unknown[]) =>
  getTestDb()
    .sqlite.prepare(sql)
    .run(...values)
const get = <T>(sql: string, ...values: unknown[]): T =>
  getTestDb()
    .sqlite.prepare(sql)
    .get(...values) as T
const deposits = (id: number) =>
  getTestDb()
    .sqlite.prepare('SELECT amount_cents, due_date FROM deal_memo_deposit WHERE deal_memo_id = ?')
    .all(id)

const stay = (departure: string, extra: Partial<RentalStayInput> = {}): RentalStayInput => ({
  departure,
  adults: 2,
  childrenAges: [],
  pets: 0,
  channel: 'direct',
  channelRef: '',
  ...extra
})

const book = async (
  arrival: string,
  departure: string,
  priceCents: number | null = null,
  extra: Partial<RentalStayInput> = {}
) =>
  (
    await createBooking({
      venueId: unit,
      arrival,
      stay: stay(departure, extra),
      guestId: anna,
      status: 'confirmed',
      priceCents,
      notes: ''
    })
  ).id

const move = (id: number, change: Partial<Parameters<typeof updateBooking>[0]>) =>
  updateBooking({
    dealMemoId: id,
    venueId: unit,
    arrival: '2028-03-01',
    guestId: anna,
    stay: stay('2028-03-04'),
    ...change
  })

/** The host's country and regime for one test */
const host = (countryCode: string, country: string, regime = 'regular'): void => {
  run(
    `UPDATE address SET country_code = ?, country = ?
     WHERE id = (SELECT address_id FROM company WHERE is_default_for_invoicing = 1)`,
    countryCode,
    country
  )
  run('UPDATE company SET vat_regime = ? WHERE is_default_for_invoicing = 1', regime)
}

beforeAll(async () => {
  setEdition('rental')
  ensureRentalTables(getTestDb().sqlite)
  await setup({
    host: { ...EMPTY_GUEST, name: 'Haus Beispiel', city: 'Musterdorf', country: 'Österreich' },
    units: ['Bergblick', 'Talblick'].map((name) => ({
      name,
      kind: 'venue' as const,
      maxGuests: 4,
      pricePersonNightCents: 5000
    })),
    channels: ['direct', 'booking_com', 'feratel'],
    commissionPercent: 15
  })
  ;[unit, other] = (
    getTestDb().sqlite.prepare('SELECT id FROM venue ORDER BY id').all() as Array<{ id: number }>
  ).map((row) => row.id)
  anna = (
    await createGuest({ ...EMPTY_GUEST, name: 'Anna Muster', city: 'Ulm', birthDate: '1985-07-03' })
  ).id
  paul = (await createGuest({ ...EMPTY_GUEST, name: 'Paul Probe', city: 'Bonn' })).id
})

afterEach(() => {
  setEdition('rental')
  host('DE', 'Deutschland')
})

describe('price', () => {
  it('stores the host’s country, and taxes a typed price like the price list in Austria', async () => {
    expect(
      get(
        `SELECT a.country_code AS code FROM company c JOIN address a ON a.id = c.address_id
         WHERE c.is_default_for_invoicing = 1`
      )
    ).toEqual({ code: 'AT' })
    // Set up before 2026.12.10: only the country's name is there
    host('', 'Österreich')
    const typed = await book('2028-01-03', '2028-01-05', 11000)
    const listed = await book('2028-01-10', '2028-01-12')
    expect(bookingPrice(typed)).toEqual({ grossCents: 11000, netCents: 10000, vatRate: 10 })
    expect(bookingPrice(listed).vatRate).toBe(10)
    expect(jobVatRate()).toBe(20)
  })

  it('keeps every whole euro price to the cent, also when the net price changes elsewhere', async () => {
    const id = await book('2028-01-15', '2028-01-17')
    for (let euros = 1; euros <= 300; euros++) {
      setPrice(id, euros * 100)
      expect(getStay(id)?.grossCents).toBe(euros * 100)
    }
    run('UPDATE deal_memo SET guarantee_cents = 20000 WHERE id = ?', id)
    expect(getStay(id)?.grossCents).toBe(21400)
  })

  it('bills the price as it is now, and an invoice at most a cent beside it', async () => {
    const id = await book('2028-01-20', '2028-01-22', 40000)
    setPrice(id, 99900)
    const line = invoiceLines(id)!.lineItems[0]
    expect(line).toMatchObject({ unitPriceNet: 933.64, taxRate: 7 })
    expect(line.description).toContain('2 Nächte, 2 Personen')
  })

  it('charges no VAT as a small business, also for a booking stored with a rate', async () => {
    const id = await book('2028-01-25', '2028-01-26', 40000)
    host('AT', 'Österreich', 'small_business')
    expect(invoiceLines(id)!.lineItems[0]).toMatchObject({
      unitPriceNet: 400,
      taxRate: 0,
      taxCode: 'exempt',
      description: expect.stringContaining('1 Nacht')
    })
    const letter = letterContent(letterOf(id)!, 'confirmation', 'de')
    expect(letter.price[0][0]).toBe('Preis')
    expect(letter.notes[0]).toContain('§ 6 Abs. 1 Z 27')
  })

  it('tells the guest the whole amount, Kurbeitrag included', async () => {
    saveUnit(other, {
      ...DEFAULT_RENTAL_UNIT,
      pricePersonNightCents: 5000,
      taxAdultNightCents: 200
    })
    const id = await book('2028-02-01', '2028-02-03', 40000)
    await move(id, { venueId: other, arrival: '2028-02-01', stay: stay('2028-02-03') })
    const price = letterContent(letterOf(id)!, 'confirmation', 'de').price
    expect(price[0][1]).toMatch(/400,00/)
    expect(price.at(-1)![0]).toMatch(/^Zu zahlen \(fällig am 25\.01\.2028\)/)
    expect(price.at(-1)![1]).toMatch(/408,00/)
  })

  it('bills a cancelled booking only its fee', async () => {
    const id = await book('2028-02-10', '2028-02-12', 40000)
    run("UPDATE deal_memo SET status = 'cancelled' WHERE id = ?", id)
    expect(invoiceLines(id)!.lineItems).toEqual([])
  })

  it('fills a job’s invoice with its name and net price', async () => {
    setEdition('general')
    const id = Number(
      run(
        `INSERT INTO deal_memo (name, date, status, band_id, guarantee_cents, guarantee_vat_rate)
         VALUES ('Umbau', '2028-05-01', 'confirmed', ?, 99900, 19)`,
        anna
      ).lastInsertRowid
    )
    expect(invoiceLines(id)).toMatchObject({
      recipientBandId: anna,
      lineItems: [{ description: 'Umbau', unitPriceNet: 999, taxRate: 19, taxCode: 'standard' }]
    })
  })
})

describe('a booking that moves', () => {
  it('asks about the new price and takes back what no longer holds', async () => {
    const id = await book('2028-03-01', '2028-03-04') // 3 nights x 2 x 50 € = 300 €
    markStay(id, 'blocked', '2027-01-01')
    markStay(id, 'registered', '2027-01-01')
    settleArrivalTime(id)
    const question = await move(id, {
      arrival: '2028-03-10',
      guestId: paul,
      stay: stay('2028-03-20')
    })
    expect(question).toEqual({ oldCents: 30000, newCents: 100000, paid: false })
    expect(getStay(id)).toMatchObject({
      grossCents: 30000,
      blockedAt: null,
      registeredAt: null,
      arrivalTime: '',
      travellers: 'Paul Probe',
      guestAddress: 'Bonn',
      releases: [{ unit: 'Bergblick', from: '2028-03-01', to: '2028-03-04' }]
    })
    // The payment moves with the arrival; the price only on the host's yes
    expect(deposits(id)).toEqual([{ amount_cents: 28037, due_date: '2028-03-03' }])
    setPrice(id, question!.newCents)
    expect(deposits(id)).toEqual([{ amount_cents: 93458, due_date: '2028-03-03' }])

    const kinds = () => rentalOpenItems('2027-12-01', id).map((item) => item.kind)
    expect(kinds()).toEqual(['block', 'release'])
    markStay(id, 'released', '2027-12-01')
    expect(kinds()).toEqual(['block'])
  })

  it('asks nothing and keeps the ticks when only the booking number changes', async () => {
    const id = await book('2028-04-01', '2028-04-04', 25000)
    markStay(id, 'blocked', '2027-01-01')
    const same = { arrival: '2028-04-01', stay: stay('2028-04-04', { channelRef: 'X-1' }) }
    expect(await move(id, same)).toBeNull()
    expect(getStay(id)?.blockedAt).toBe('2027-01-01')
    // Longer at the end: nothing to free, but the added nights are to be blocked
    await move(id, { ...same, stay: stay('2028-04-06') })
    expect(getStay(id)).toMatchObject({ blockedAt: null, releases: [] })
  })

  it('follows the channel with payment and commission, by the agreed price', async () => {
    const id = await book('2028-04-10', '2028-04-12', 30000)
    await move(id, {
      arrival: '2028-04-10',
      stay: stay('2028-04-12', { channel: 'booking_com' })
    })
    expect(deposits(id)).toEqual([])
    expect(getStay(id)?.commissionCents).toBe(4500)
    setPrice(id, 40000)
    expect(getStay(id)?.commissionCents).toBe(6000)
    await move(id, { arrival: '2028-04-10', stay: stay('2028-04-12') })
    expect(getStay(id)?.commissionCents).toBeNull()
    expect(deposits(id)).toHaveLength(1)
  })

  it('leaves a received payment alone and says so', async () => {
    const id = await book('2028-05-01', '2028-05-03')
    const before = deposits(id)
    run("INSERT INTO event_step_done (deal_memo_id, step) VALUES (?, 'deposit')", id)
    const question = await move(id, { arrival: '2028-05-01', stay: stay('2028-05-06') })
    expect(question?.paid).toBe(true)
    setPrice(id, question!.newCents)
    expect(deposits(id)).toEqual(before)
  })

  it('never asks for money before today', async () => {
    const today = new Date().toLocaleDateString('sv-SE')
    const id = await book(today, '2030-01-01', 10000)
    expect(deposits(id)).toEqual([{ amount_cents: 9346, due_date: today }])
  })

  it('reminds of the nights to free after a cancellation, until they are over', async () => {
    const id = await book('2028-06-01', '2028-06-03')
    markStay(id, 'blocked', '2027-01-01')
    run("UPDATE deal_memo SET status = 'cancelled' WHERE id = ?", id)
    expect(rentalOpenItems('2028-05-01', id).map((item) => item.kind)).toEqual(['release'])
    expect(rentalOpenItems('2028-06-03', id)).toEqual([])
    markStay(id, 'released', '2028-05-01')
    expect(rentalOpenItems('2028-05-01', id)).toEqual([])
  })

  it('asks nothing of a guest who only requested, but blocks the nights', async () => {
    const id = await book('2028-07-01', '2028-07-03')
    run("UPDATE deal_memo SET status = 'pending' WHERE id = ?", id)
    const items = await container.resolve(OpenItemsService).list(id, '2028-07-02')
    expect(items.map((item) => item.kind)).toEqual(['block'])
  })
})

describe('guests', () => {
  it('keeps what the form does not show when only a note changes', async () => {
    const { lastInsertRowid: address } = run(
      `INSERT INTO address (street, street_number, address_suffix, zip_code, city, state, country,
       country_code) VALUES ('Musterweg', '3', 'Hinterhaus', '1010', 'Wien', 'Wien', 'Österreich', 'AT')`
    )
    const { lastInsertRowid: contact } = run(
      `INSERT INTO contact (email, phone, mobile_phone, homepage)
       VALUES ('info@example.test', '', '0660 000', 'https://example.test')`
    )
    const { lastInsertRowid: company } = run(
      "INSERT INTO company (name, address_id, contact_id) VALUES ('Muster GmbH', ?, ?)",
      address,
      contact
    )
    const id = Number(
      run("INSERT INTO band (name, company_id) VALUES ('Stadtfest', ?)", company).lastInsertRowid
    )
    const read = () =>
      get(
        `SELECT c.name, a.street, a.street_number, a.address_suffix, a.state, a.country_code,
           k.phone, k.mobile_phone, k.homepage
         FROM company c JOIN address a ON a.id = c.address_id JOIN contact k ON k.id = c.contact_id
         WHERE c.id = ?`,
        company
      )
    const before = read()
    const input = guestInputOf(getGuest(id)!)
    await saveGuest(id, input, 'ruft nachmittags an')
    expect(read()).toEqual(before)
    await saveGuest(id, { ...input, street: 'Neue Gasse 9', country: 'Deutschland' })
    expect(read()).toMatchObject({ street: 'Neue Gasse 9', street_number: '', country_code: 'DE' })
  })

  it('renames the bookings named after the guest, and refuses to delete one with bookings', async () => {
    const { id } = await createGuest({ ...EMPTY_GUEST, name: 'Alt Name' })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2028-08-01',
      stay: stay('2028-08-03'),
      guestId: id,
      status: 'confirmed',
      priceCents: null,
      notes: ''
    })
    await saveGuest(id, { ...EMPTY_GUEST, name: 'Neu Name' })
    expect(get('SELECT name FROM deal_memo WHERE id = ?', booking.id)).toEqual({
      name: 'Neu Name · Bergblick'
    })
    expect(listGuests().find((row) => row.id === id)).toMatchObject({
      lastArrival: null,
      nextArrival: '2028-08-01'
    })
    await expect(deleteGuest(id)).rejects.toThrow('Ein Gast mit Buchungen')
  })

  it('gives the guest table from 2026.12.9 an id the sync can carry, and keeps its data', () => {
    const old = new Database(':memory:')
    old.exec(`CREATE TABLE band (id INTEGER PRIMARY KEY);
      CREATE TABLE rental_guest (band_id INTEGER PRIMARY KEY NOT NULL REFERENCES band(id),
        birth_date TEXT NOT NULL DEFAULT '', nationality TEXT NOT NULL DEFAULT '',
        id_document TEXT NOT NULL DEFAULT '', companions TEXT NOT NULL DEFAULT '');
      INSERT INTO band VALUES (7);
      INSERT INTO rental_guest VALUES (7, '1985-07-03', 'deutsch', '', 'Max');`)
    ensureRentalTables(old)
    ensureRentalTables(old)
    expect(old.prepare('SELECT * FROM rental_guest').all()).toEqual([
      {
        id: 7,
        band_id: 7,
        birth_date: '1985-07-03',
        nationality: 'deutsch',
        id_document: '',
        companions: 'Max'
      }
    ])
    old.close()
  })
})

it('hands every rental table to the sync', () => {
  const { sqlite } = getTestDb()
  const tables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'rental%' AND name != 'rental_feed_cache'"
    )
    .all() as Array<{ name: string }>
  expect(tables.length).toBeGreaterThan(2)
  for (const { name } of tables) {
    const columns = sqlite.prepare(`PRAGMA table_info(${name})`).all() as Array<{ name: string }>
    expect(columns.map((column) => column.name)).toContain('id')
    expect(MERGE_ORDER).toContain(name)
    // Two blocks of one unit are two blocks; everything else is there once per record
    if (name !== 'rental_block') expect(ALIAS_KEYS).toHaveProperty(name)
  }
})

it('quotes nothing for a booking without a stay', () => {
  expect(quoteOf(-1)).toBeNull()
})

it('issues a draft today and gives the guest time to pay', () => {
  const dates = (dueDate: string | null) =>
    quickIssueDates({ issueDate: '2028-01-01', dueDate }, '2028-02-20')
  expect(dates(null)).toEqual({ issueDate: '2028-02-20', dueDate: '2028-03-05' })
  expect(dates('2028-01-15').dueDate).toBe('2028-03-05')
  expect(dates('2028-02-28').dueDate).toBe('2028-02-28')
})

describe('cancelling', () => {
  it('notes the fee and reminds of it until it is billed', async () => {
    const id = await book('2032-03-01', '2032-03-05', 40000)
    await container.resolve(EventStepService).set({ eventId: id, step: 'invoice', done: true })
    await cancelBooking(id, 12000)
    expect(getStay(id)?.cancellationFeeCents).toBe(12000)
    const fee = () =>
      rentalOpenItems('2032-02-01', id).filter((item) => item.kind === 'cancellation')
    expect(fee()).toMatchObject([{ depositAmount: 120 }])
    run(
      "INSERT INTO invoice (company_id, deal_memo_id, status, kind) VALUES ((SELECT MIN(id) FROM company), ?, 'issued', 'invoice')",
      id
    )
    expect(fee()).toEqual([])
  })

  it('asks for nothing without a fee', async () => {
    const id = await book('2032-04-01', '2032-04-05', 40000)
    await cancelBooking(id, null)
    expect(rentalOpenItems('2032-02-01', id)).toEqual([])
    expect(invoiceLines(id)?.lineItems).toEqual([])
  })
})

describe('transfer on the confirmation', () => {
  it('asks for price and Kurbeitrag, and for nothing once paid or without an account', async () => {
    const id = await book('2032-05-01', '2032-05-05', 40000)
    const letter = {
      ...letterOf(id)!,
      touristTaxCents: 1600,
      bank: { accountHolder: 'Haus Muster', iban: 'de89370400440532013000', bic: '' }
    }
    const payment = (changes = {}) =>
      letterContent({ ...letter, ...changes }, 'confirmation', 'de').payment
    expect(payment()).toMatchObject({
      name: 'Haus Muster',
      iban: 'DE89370400440532013000',
      amountCents: 41600
    })
    expect(payment()?.reference).toMatch(/01\.05\.2032$/)
    expect(payment({ paid: true })).toBeNull()
    expect(payment({ bank: null })).toBeNull()
    // A mistyped IBAN is never printed
    expect(payment({ bank: { ...letter.bank, iban: 'DE88370400440532013000' } })).toBeNull()
  })

  it('leaves out a stay the channel collects', async () => {
    const id = await book('2032-06-01', '2032-06-05', 40000, { channel: 'airbnb' })
    const letter = {
      ...letterOf(id)!,
      bank: { accountHolder: '', iban: 'DE89370400440532013000', bic: '' }
    }
    expect(letterContent(letter, 'confirmation', 'de').payment).toBeNull()
  })
})

it('knows the gross prices an invoice cannot meet', () => {
  expect(invoicedGross(99900, 7)).toBe(99899)
  // The price it names instead is always met
  for (let gross = 1; gross < 3000; gross++) {
    for (const rate of [0, 7, 10, 19]) {
      expect(invoicedGross(invoicedGross(gross, rate), rate)).toBe(invoicedGross(gross, rate))
    }
  }
})
