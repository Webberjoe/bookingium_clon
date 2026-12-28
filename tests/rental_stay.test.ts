// Branchenprofil (clone): the stay of a booking in the rental edition - stored apart from the
// deal memo, checked against the arrival, and compared with the other bookings of its unit.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import Database from 'better-sqlite3'
import {
  conflictsOf,
  findConflicts,
  getStay,
  invoiceLines,
  markStay,
  occupancy,
  quoteOf,
  registrationGapsOf,
  rentalOpenItems,
  saveStay,
  saveStayDetails,
  saveUnit,
  settleArrivalTime
} from '../src/main/rental/RentalStayService'
import { planLanes } from '../src/renderer/src/components/rental/occupancyLanes'
import {
  DEFAULT_RENTAL_UNIT,
  EMPTY_UNIT_DETAILS,
  ensureRentalTables,
  nightsBetween,
  quoteStay,
  staysOverlap
} from '../src/main/rental/stay'
import { stayCovers, stayNights, stayWithin } from '../src/renderer/src/components/rental/stayDays'
import { stayLimitProblems } from '../src/renderer/src/components/rental/stayForm'
import {
  getUnit,
  getUnitDetails,
  saveUnitDetails,
  unitLimits
} from '../src/main/rental/RentalStayService'

setupTestDb()

let bandId: number
let flat: number
let room: number

function booking(name: string, arrival: string, venueId: number, status = 'confirmed'): number {
  const { sqlite } = getTestDb()
  return Number(
    sqlite
      .prepare(
        'INSERT INTO deal_memo (name, date, band_id, venue_id, status) VALUES (?, ?, ?, ?, ?)'
      )
      .run(name, arrival, bandId, venueId, status).lastInsertRowid
  )
}

const stay = (departure: string, extra: Partial<Parameters<typeof saveStay>[1]> = {}) => ({
  departure,
  adults: 2,
  childrenAges: [],
  pets: 0,
  channel: 'direct' as const,
  channelRef: '',
  ...extra
})

beforeAll(() => {
  const { sqlite } = getTestDb()
  ensureRentalTables(sqlite)
  // Running it again must not fail: it runs on every start
  ensureRentalTables(sqlite)
  bandId = Number(
    sqlite
      .prepare('INSERT INTO band (name, company_id) VALUES (?, ?)')
      .run(
        'Familie Muster',
        sqlite.prepare("INSERT INTO company (name) VALUES ('Muster GmbH')").run().lastInsertRowid
      ).lastInsertRowid
  )
  flat = Number(
    sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Beispiel')").run()
      .lastInsertRowid
  )
  room = Number(
    sqlite.prepare("INSERT INTO venue (name, kind) VALUES ('Zimmer Beispiel', 'festival')").run()
      .lastInsertRowid
  )
})

describe('rental stay', () => {
  it('counts nights and lets touching stays pass', () => {
    expect(nightsBetween('2027-02-06', '2027-02-13')).toBe(7)
    expect(nightsBetween('2027-03-27', '2027-04-03')).toBe(7) // across the clock change
    const week = { arrival: '2027-02-06', departure: '2027-02-13' }
    expect(staysOverlap(week, { arrival: '2027-02-13', departure: '2027-02-20' })).toBe(false)
    expect(staysOverlap(week, { arrival: '2027-02-12', departure: '2027-02-14' })).toBe(true)
    expect(staysOverlap(week, { arrival: '2027-02-01', departure: '2027-02-28' })).toBe(true)
  })

  it('stores, reads and updates the stay of a booking', () => {
    const id = booking('Winterwoche', '2027-02-06', flat)
    expect(getStay(id)).toBeNull()
    const saved = saveStay(
      id,
      stay('2027-02-13', {
        childrenAges: [4, 9],
        pets: 1,
        channel: 'booking_com',
        channelRef: 'Beispiel-4711'
      })
    )
    expect(saved).toMatchObject({
      dealMemoId: id,
      nights: 7,
      childrenAges: [4, 9],
      pets: 1,
      channel: 'booking_com',
      channelRef: 'Beispiel-4711'
    })
    expect(saveStay(id, stay('2027-02-10')).nights).toBe(4)
    const { sqlite } = getTestDb()
    expect(
      sqlite.prepare('SELECT COUNT(*) AS n FROM rental_stay WHERE deal_memo_id = ?').get(id)
    ).toEqual({ n: 1 })
  })

  it('refuses a departure that is not after the arrival', () => {
    const id = booking('Kurz', '2027-05-01', flat)
    expect(() => saveStay(id, stay('2027-05-01'))).toThrow('Abreise')
    expect(() => saveStay(id, stay('2027-04-30'))).toThrow('Abreise')
  })

  it('finds the bookings of the same unit that share a night', () => {
    const first = booking('Sommer A', '2027-07-03', flat)
    saveStay(first, stay('2027-07-10'))
    // Arrives on the day the first one leaves: fine
    const next = booking('Sommer B', '2027-07-10', flat)
    saveStay(next, stay('2027-07-17'))
    expect(conflictsOf(next)).toEqual([])
    // One night into the first stay: a conflict, both ways
    const clash = booking('Sommer C', '2027-07-09', flat)
    saveStay(clash, stay('2027-07-12'))
    expect(conflictsOf(clash).map((c) => c.name)).toEqual(['Sommer A', 'Sommer B'])
    expect(conflictsOf(first).map((c) => c.name)).toEqual(['Sommer C'])
    // Another unit and a cancelled booking never conflict
    const otherUnit = booking('Zimmer zur selben Zeit', '2027-07-04', room)
    saveStay(otherUnit, stay('2027-07-08'))
    expect(conflictsOf(otherUnit)).toEqual([])
    const cancelled = booking('Storniert', '2027-07-05', flat, 'cancelled')
    saveStay(cancelled, stay('2027-07-06'))
    expect(conflictsOf(first).map((c) => c.name)).toEqual(['Sommer C'])
  })

  it('counts a booking without a stay as one night, also before it is stored', () => {
    booking('Nur Datum', '2027-09-01', flat)
    expect(
      findConflicts({ venueId: flat, arrival: '2027-08-25', departure: '2027-09-02' }).map((c) => [
        c.name,
        c.departure
      ])
    ).toEqual([['Nur Datum', '2027-09-02']])
    expect(
      findConflicts({ venueId: flat, arrival: '2027-09-02', departure: '2027-09-05' })
    ).toEqual([])
  })

  it('goes with its booking when the booking is deleted', () => {
    const id = booking('Gelöscht', '2027-10-01', flat)
    saveStay(id, stay('2027-10-03'))
    const { sqlite } = getTestDb()
    sqlite.prepare('DELETE FROM deal_memo WHERE id = ?').run(id)
    expect(
      sqlite.prepare('SELECT COUNT(*) AS n FROM rental_stay WHERE deal_memo_id = ?').get(id)
    ).toEqual({ n: 0 })
  })
})

describe('rental price list', () => {
  const unit = {
    ...DEFAULT_RENTAL_UNIT,
    pricePersonNightCents: 4250,
    seasons: [] as Array<{ from: string; to: string; pricePersonNightCents: number }>,
    petsAllowed: true,
    petFeeCents: 5000,
    taxAdultNightCents: 330,
    taxChildNightCents: 150,
    taxChildFromAge: 6,
    channels: ['booking_com', 'feratel'] as Array<'booking_com' | 'feratel'>,
    paymentDaysBefore: 7,
    commissionPercent: 15 as number | null
  }

  it('prices persons by night, pets per stay, and the Kurbeitrag apart', () => {
    const quote = quoteStay({ adults: 2, childrenAges: [4, 9], pets: 1 }, '2027-02-06', 7, unit)
    expect(quote).toMatchObject({
      persons: 4,
      lodgingCents: 7 * 4 * 4250,
      petsCents: 5000,
      totalCents: 7 * 4 * 4250 + 5000,
      // the four-year-old pays none
      taxCents: 7 * (2 * 330 + 150)
    })
    expect(
      quoteStay({ adults: 2, childrenAges: [], pets: 0 }, '2027-02-06', 3, DEFAULT_RENTAL_UNIT)
    ).toMatchObject({ totalCents: null, taxCents: null })
  })

  it('gives a new booking its price and, where the guest pays the house, a due date', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Preis')").run()
        .lastInsertRowid
    )
    expect(saveUnit(unitVenue, unit)).toEqual(unit)

    const own = booking('Sommer feratel', '2027-07-10', unitVenue)
    saveStay(own, stay('2027-07-14', { channel: 'feratel' }))
    const memo = sqlite
      .prepare('SELECT guarantee_cents, guarantee_vat_rate FROM deal_memo WHERE id = ?')
      .get(own)
    // 340 € gross from the price list, kept net at 7 %
    expect(memo).toEqual({ guarantee_cents: 31776, guarantee_vat_rate: 7 })
    const deposits = sqlite
      .prepare('SELECT amount_cents, due_date FROM deal_memo_deposit WHERE deal_memo_id = ?')
      .all(own)
    expect(deposits).toEqual([{ amount_cents: 31776, due_date: '2027-07-03' }])

    // Saved again: price and prepayment stay as they are
    saveStay(own, stay('2027-07-15', { channel: 'feratel' }))
    expect(
      sqlite.prepare('SELECT count(*) AS n FROM deal_memo_deposit WHERE deal_memo_id = ?').get(own)
    ).toEqual({ n: 1 })

    // Booking.com collects itself: a price, no prepayment
    const viaBooking = booking('Sommer Booking', '2027-08-10', unitVenue)
    saveStay(viaBooking, stay('2027-08-12', { channel: 'booking_com' }))
    expect(
      sqlite
        .prepare('SELECT count(*) AS n FROM deal_memo_deposit WHERE deal_memo_id = ?')
        .get(viaBooking)
    ).toEqual({ n: 0 })
    expect(quoteOf(viaBooking)?.totalCents).toBe(2 * 2 * 4250)
  })

  it('lists the Meldeschein from arrival and the blocking until it is ticked', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Punkte')").run()
        .lastInsertRowid
    )
    saveUnit(unitVenue, unit)
    const id = booking('Herbst', '2027-10-01', unitVenue)
    saveStay(id, stay('2027-10-05', { channel: 'booking_com' }))
    const kinds = (today: string) => rentalOpenItems(today, id).map((item) => item.kind)

    expect(kinds('2027-09-01')).toEqual(['block'])
    // Booking.com collects the stay; the Kurbeitrag comes from the guest
    expect(kinds('2027-10-02')).toEqual(['registration', 'block', 'deposit'])
    markStay(id, 'blocked', '2027-09-01')
    markStay(id, 'registered', '2027-10-01')
    expect(kinds('2027-10-02')).toEqual(['deposit'])
    markStay(id, 'registered', null)
    expect(kinds('2027-10-02')).toEqual(['registration', 'deposit'])
    // Over: an amount only worked out by the unit's rates is not asked for any more
    expect(kinds('2027-10-06')).toEqual(['registration'])
  })

  it('leaves the Meldeschein out where a Verwaltung does it', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Verwaltung')").run()
        .lastInsertRowid
    )
    saveUnit(unitVenue, { ...unit, registrationByManager: true })
    expect(getUnit(unitVenue).registrationByManager).toBe(true)
    const id = booking('Verwaltet', '2027-11-01', unitVenue)
    saveStay(id, stay('2027-11-05'))
    expect(rentalOpenItems('2027-11-02', id).map((item) => item.kind)).not.toContain('registration')
    expect(registrationGapsOf(id)).toEqual([])
  })

  it('adds the later columns to a stay table from clone 1.13.0', () => {
    const old = new Database(':memory:')
    old.exec(
      "CREATE TABLE rental_stay (id INTEGER PRIMARY KEY, deal_memo_id INTEGER NOT NULL, departure TEXT NOT NULL, adults INTEGER NOT NULL DEFAULT 2, children_ages TEXT NOT NULL DEFAULT '[]', pets INTEGER NOT NULL DEFAULT 0, channel TEXT NOT NULL DEFAULT 'direct', channel_ref TEXT NOT NULL DEFAULT '')"
    )
    ensureRentalTables(old)
    const columns = (
      old.prepare('PRAGMA table_info(rental_stay)').all() as Array<{ name: string }>
    ).map((column) => column.name)
    expect(columns).toContain('registered_at')
    expect(columns).toContain('blocked_at')
    expect(columns).toContain('arrival_time')
    expect(columns).toContain('cancellation_fee_cents')
    old.close()
  })

  it('adds the later columns to a price list table from clone 2026.11.0', () => {
    const old = new Database(':memory:')
    old.exec(
      "CREATE TABLE rental_unit (id INTEGER PRIMARY KEY, venue_id INTEGER NOT NULL, price_person_night_cents INTEGER, pets_allowed INTEGER NOT NULL DEFAULT 1, pet_fee_cents INTEGER, tax_adult_night_cents INTEGER, tax_child_night_cents INTEGER, tax_child_from_age INTEGER NOT NULL DEFAULT 6, channels TEXT NOT NULL DEFAULT '[]', payment_days_before INTEGER NOT NULL DEFAULT 7)"
    )
    ensureRentalTables(old)
    const columns = (
      old.prepare('PRAGMA table_info(rental_unit)').all() as Array<{ name: string }>
    ).map((column) => column.name)
    expect(columns).toEqual(expect.arrayContaining(['seasons', 'commission_percent']))
    old.close()
  })

  it('prices each night by its season', () => {
    const seasonal = {
      ...unit,
      seasons: [{ from: '2027-12-24', to: '2027-12-31', pricePersonNightCents: 5000 }]
    }
    // Two nights before Christmas at 42,50 €, two in the season at 50 €, two persons
    const quote = quoteStay({ adults: 2, childrenAges: [], pets: 0 }, '2027-12-22', 4, seasonal)
    expect(quote.lodgingCents).toBe(2 * (4250 + 4250 + 5000 + 5000))
    const noBase = { ...seasonal, pricePersonNightCents: null }
    expect(
      quoteStay({ adults: 2, childrenAges: [], pets: 0 }, '2027-12-22', 4, noBase).totalCents
    ).toBeNull()
    expect(
      quoteStay({ adults: 2, childrenAges: [], pets: 0 }, '2027-12-24', 2, noBase).totalCents
    ).toBe(2 * 2 * 5000)
  })

  it('bills the stay at its VAT rate and the Kurbeitrag without, and a Storno its fee', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Rechnung')").run()
        .lastInsertRowid
    )
    saveUnit(unitVenue, unit)
    const id = booking('Winter Rechnung', '2027-01-10', unitVenue)
    saveStay(id, stay('2027-01-13', { channel: 'booking_com' }))
    // 3 nights x 2 persons x 42,50 = 255 € gross; Booking.com keeps 15 %
    expect(getStay(id)?.commissionCents).toBe(3825)
    const draft = invoiceLines(id)
    expect(draft).toMatchObject({ periodStartDate: '2027-01-10', periodEndDate: '2027-01-13' })
    expect(draft?.lineItems).toEqual([
      expect.objectContaining({ unitPriceNet: 238.32, taxRate: 7, taxCode: 'reduced' }),
      expect.objectContaining({ unitPriceNet: 19.8, taxRate: 0, taxCode: 'not_taxable' })
    ])
    expect(draft?.lineItems[0].description).toContain('3 Nächte, 2 Personen')

    sqlite.prepare("UPDATE deal_memo SET status = 'cancelled' WHERE id = ?").run(id)
    saveStayDetails(id, {
      arrivalTime: '',
      guestAddress: '',
      travellers: '',
      commissionCents: 3825,
      cancellationFeeCents: 10700
    })
    expect(invoiceLines(id)?.lineItems).toEqual([
      expect.objectContaining({ unitPriceNet: 100, taxRate: 7 })
    ])
  })

  it('lists what the Meldeschein still lacks, by the host country', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Meldung')").run()
        .lastInsertRowid
    )
    const id = booking('Meldung offen', '2027-06-10', unitVenue)
    expect(registrationGapsOf(id)).toBeNull()
    saveStay(id, stay('2027-06-12', { adults: 1 }))
    saveStayDetails(id, {
      arrivalTime: '',
      guestAddress: 'Musterweg 2, 12345 Musterstadt',
      travellers: 'Max Muster, 3.7.1985, deutsch',
      commissionCents: null,
      cancellationFeeCents: null
    })
    const kinds = () => registrationGapsOf(id)?.map((gap) => gap.kind)
    // The test guest has no e-mail; without a host address the house counts as German
    expect(kinds()).toEqual(['email'])
    const address = Number(
      sqlite.prepare("INSERT INTO address (city, country_code) VALUES ('Mittersill', 'AT')").run()
        .lastInsertRowid
    )
    const host = Number(
      sqlite
        .prepare(
          "INSERT INTO company (name, address_id, is_default_for_invoicing) VALUES ('Beispiel Vermietung', ?, 1)"
        )
        .run(address).lastInsertRowid
    )
    expect(kinds()).toEqual(['document', 'email'])
    sqlite.prepare('DELETE FROM company WHERE id = ?').run(host)
  })

  it('asks for the arrival time in the week before arrival', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Ankunft')").run()
        .lastInsertRowid
    )
    const id = booking('Ankunft offen', '2027-05-10', unitVenue)
    saveStay(id, stay('2027-05-12'))
    const kinds = (today: string) => rentalOpenItems(today, id).map((item) => item.kind)
    expect(kinds('2027-05-01')).toEqual([])
    expect(kinds('2027-05-04')).toEqual(['arrival'])
    settleArrivalTime(id)
    expect(getStay(id)?.arrivalTime).toBe('nach Absprache')
    expect(kinds('2027-05-04')).toEqual([])
  })

  it('lays out the occupancy plan and stacks overlapping bookings', () => {
    const { sqlite } = getTestDb()
    const unitVenue = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Ferienwohnung Plan')").run().lastInsertRowid
    )
    const a = booking('Plan A', '2027-03-28', unitVenue)
    saveStay(a, stay('2027-04-03'))
    const b = booking('Plan B', '2027-04-02', unitVenue)
    saveStay(b, stay('2027-04-05'))
    const c = booking('Plan C', '2027-04-05', unitVenue)
    saveStay(c, stay('2027-04-07'))
    const plan = occupancy('2027-04-01', '2027-04-30')
    const mine = plan.stays.filter((item) => item.venueId === unitVenue)
    expect(mine.map((item) => item.name)).toEqual(['Plan A', 'Plan B', 'Plan C'])
    expect(planLanes(mine).map(({ stay: item, lane }) => [item.name, lane])).toEqual([
      ['Plan A', 0],
      ['Plan B', 1],
      ['Plan C', 0]
    ])
  })

  it('puts a stay on every night of the calendar', () => {
    expect(stayNights('2027-02-06', '2027-02-09')).toEqual([
      '2027-02-06',
      '2027-02-07',
      '2027-02-08'
    ])
    expect(stayNights('2027-02-06', undefined)).toEqual(['2027-02-06'])
    expect(stayCovers('2027-02-06', '2027-02-09', '2027-02-08')).toBe(true)
    expect(stayCovers('2027-02-06', '2027-02-09', '2027-02-09')).toBe(false)
    expect(stayWithin('2027-01-28', '2027-02-03', '2027-02-01', '2027-02-28')).toBe(true)
    expect(stayWithin('2027-01-28', '2027-02-01', '2027-02-01', '2027-02-28')).toBe(false)
  })

  it('warns about too many guests and pets where none may come', () => {
    const family = { adults: 2, childrenAges: [4, 9], pets: 1 }
    const open = {
      maxGuests: 4,
      maxAdults: null,
      maxChildren: null,
      petsAllowed: true,
      minNights: 1
    }
    expect(stayLimitProblems(family, open, 3)).toEqual([])
    expect(stayLimitProblems(family, { ...open, maxGuests: 3, petsAllowed: false })).toEqual([
      '4 Gäste, die Unterkunft hat Platz für 3',
      'In der Unterkunft sind keine Haustiere erlaubt'
    ])
    expect(
      stayLimitProblems(family, { ...open, maxAdults: 1, maxChildren: 1, minNights: 5 }, 3)
    ).toEqual([
      '2 Erwachsene, die Unterkunft ist für höchstens 1',
      '2 Kinder, die Unterkunft ist für höchstens 1',
      '3 Nächte, die Unterkunft wird ab 5 Nächten vermietet'
    ])
    const { sqlite } = getTestDb()
    const small = Number(
      sqlite.prepare("INSERT INTO venue (name, capacity) VALUES ('Zimmer Klein', 2)").run()
        .lastInsertRowid
    )
    expect(unitLimits(small)).toEqual({ ...open, maxGuests: 2 })
    saveUnit(small, { ...DEFAULT_RENTAL_UNIT, petsAllowed: false, minNights: 3 })
    saveUnitDetails(small, { ...EMPTY_UNIT_DETAILS, maxGuests: 3, maxChildren: 1, sizeSqm: 24 })
    expect(unitLimits(small)).toEqual({
      maxGuests: 3,
      maxAdults: null,
      maxChildren: 1,
      petsAllowed: false,
      minNights: 3
    })
    expect(getUnitDetails(small)).toMatchObject({ sizeSqm: 24, maxGuests: 3 })
    // The price list stays as it was
    expect(getUnit(small)).toMatchObject({ petsAllowed: false, minNights: 3 })
  })
})
