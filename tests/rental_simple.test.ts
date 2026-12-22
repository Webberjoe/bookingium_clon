// Branchenprofil (clone): the simple rental edition - guests with contact data, a booking in one
// step with its name and price filled in, the price changed later, the first setup.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import { editionText } from '../src/main/edition/dictionary'
import {
  getStay,
  getUnit,
  getUnitDetails,
  saveUnit,
  setPrice
} from '../src/main/rental/RentalStayService'
import { createGuest, getGuest, listGuests, saveGuest } from '../src/main/rental/RentalGuestService'
import { CompanyRepository } from '../src/main/repositories/CompanyRepository'
import {
  createUnit,
  deleteUnit,
  updateUnit,
  createBooking,
  setup,
  setupState,
  updateBooking
} from '../src/main/rental/RentalBookingService'
import {
  bookingName,
  channelsToBlock,
  DEFAULT_RENTAL_UNIT,
  EMPTY_GUEST,
  EMPTY_UNIT_DETAILS,
  ensureRentalTables,
  guestAddressLine,
  guestTravellers,
  quoteStay
} from '../src/main/rental/stay'
import {
  bookingInputOf,
  centsOf,
  EMPTY_BOOKING_FORM
} from '../src/renderer/src/components/rental/bookingForm'

setupTestDb()

let unit: number

const stay = (departure: string) => ({
  departure,
  adults: 2,
  childrenAges: [5],
  pets: 0,
  channel: 'feratel' as const,
  channelRef: ''
})

const memo = (id: number) =>
  getTestDb()
    .sqlite.prepare('SELECT name, guarantee_cents, guarantee_vat_rate FROM deal_memo WHERE id = ?')
    .get(id) as { name: string; guarantee_cents: number | null; guarantee_vat_rate: number | null }

beforeAll(() => {
  const { sqlite } = getTestDb()
  ensureRentalTables(sqlite)
  unit = Number(
    sqlite.prepare("INSERT INTO venue (name) VALUES ('Bergblick')").run().lastInsertRowid
  )
  saveUnit(unit, { ...DEFAULT_RENTAL_UNIT, pricePersonNightCents: 3000, paymentDaysBefore: 7 })
})

describe('guests', () => {
  it('keeps name, address, phone and e-mail of a guest', async () => {
    const { id } = await createGuest({
      ...EMPTY_GUEST,
      name: 'Familie Muster',
      street: 'Musterstraße 1',
      zipCode: '80331',
      city: 'München',
      email: 'muster@example.test',
      phone: '0151 0000000'
    })
    const guest = getGuest(id)!
    expect(guest).toMatchObject({
      name: 'Familie Muster',
      street: 'Musterstraße 1',
      city: 'München',
      email: 'muster@example.test',
      phone: '0151 0000000'
    })
    expect(guestAddressLine(guest)).toBe('Musterstraße 1, 80331 München')
    expect(listGuests().find((row) => row.id === id)).toMatchObject({
      city: 'München',
      bookings: 0
    })
  })

  it('lists a guest under Gäste, not under Firmen, in the rental edition only', async () => {
    await createGuest({ ...EMPTY_GUEST, name: 'Gast Firmenliste' })
    const names = async () =>
      (await new CompanyRepository().getAllPaginated({ page: 1, pageSize: 500 })).items.map(
        (row) => row.name
      )
    setEdition('rental')
    try {
      expect(await names()).not.toContain('Gast Firmenliste')
    } finally {
      setEdition('music')
    }
    expect(await names()).toContain('Gast Firmenliste')
  })

  it('gives a guest whose company others share a company of its own', async () => {
    const { sqlite } = getTestDb()
    const company = Number(
      sqlite.prepare("INSERT INTO company (name) VALUES ('Beispiel GmbH')").run().lastInsertRowid
    )
    const insert = sqlite.prepare('INSERT INTO band (name, company_id) VALUES (?, ?)')
    const guest = Number(insert.run('Anna Beispiel', company).lastInsertRowid)
    const other = Number(insert.run('Paul Probe', company).lastInsertRowid)

    await saveGuest(guest, { ...EMPTY_GUEST, name: 'Anna Beispiel', city: 'Ulm' })

    const companyOf = (band: number) =>
      (
        sqlite.prepare('SELECT company_id FROM band WHERE id = ?').get(band) as {
          company_id: number
        }
      ).company_id
    expect(companyOf(other)).toBe(company)
    expect(companyOf(guest)).not.toBe(company)
    expect(getGuest(guest)!.city).toBe('Ulm')
    expect(
      (sqlite.prepare('SELECT name FROM company WHERE id = ?').get(company) as { name: string })
        .name
    ).toBe('Beispiel GmbH')
  })
})

describe('Meldeschein data with the guest', () => {
  it('writes the guest line without empty columns at the end', () => {
    const anna = { ...EMPTY_GUEST, name: 'Anna Muster' }
    expect(guestTravellers(anna)).toBe('Anna Muster')
    expect(guestTravellers({ ...anna, birthDate: '1985-07-03' })).toBe('Anna Muster, 03.07.1985')
    expect(
      guestTravellers({
        ...anna,
        birthDate: '1985-07-03',
        nationality: 'deutsch',
        idDocument: 'C01X00T47',
        companions: 'Max Muster, 01.02.1984, deutsch'
      })
    ).toBe('Anna Muster, 03.07.1985, deutsch, C01X00T47\nMax Muster, 01.02.1984, deutsch')
  })

  it('keeps it with the guest and hands it to a new booking and to open ones', async () => {
    const { id: guest } = await createGuest({
      ...EMPTY_GUEST,
      name: 'Erika Beispiel',
      birthDate: '1990-05-01',
      nationality: 'österreichisch'
    })
    expect(getGuest(guest)).toMatchObject({
      birthDate: '1990-05-01',
      nationality: 'österreichisch'
    })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2027-09-10',
      stay: stay('2027-09-12'),
      guestId: guest,
      status: 'confirmed',
      priceCents: null,
      notes: ''
    })
    expect(getStay(booking.id)?.travellers).toBe('Erika Beispiel, 01.05.1990, österreichisch')

    // Travellers emptied on the booking: the next save of the guest fills them again
    const { sqlite } = getTestDb()
    sqlite.prepare("UPDATE rental_stay SET travellers = '' WHERE deal_memo_id = ?").run(booking.id)
    await saveGuest(guest, {
      ...getGuest(guest)!,
      companions: 'Tom Beispiel, 02.03.2015, österreichisch'
    })
    expect(getStay(booking.id)?.travellers).toBe(
      'Erika Beispiel, 01.05.1990, österreichisch\nTom Beispiel, 02.03.2015, österreichisch'
    )
    // What the host already typed on a booking stays
    await saveGuest(guest, { ...getGuest(guest)!, nationality: 'deutsch' })
    expect(getStay(booking.id)?.travellers).toContain('österreichisch')
  })
})

describe('booking in one step', () => {
  it('names it after guest and unit and prices it by the price list', async () => {
    const { id: guest } = await createGuest({ ...EMPTY_GUEST, name: 'Familie Probe', city: 'Ulm' })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2027-07-10',
      stay: stay('2027-07-14'),
      guestId: guest,
      status: 'confirmed',
      priceCents: null,
      notes: ''
    })
    expect(booking.name).toBe(bookingName('Familie Probe', 'Bergblick'))
    // 4 nights × 3 persons × 30 € = 360 € gross, kept net at 7 %
    expect(memo(booking.id)).toMatchObject({ guarantee_cents: 33645, guarantee_vat_rate: 7 })
    expect(getStay(booking.id)).toMatchObject({ nights: 4, guestAddress: 'Ulm' })
  })

  it('keeps a price typed by hand and creates nothing for a wrong departure', async () => {
    const { id: guest } = await createGuest({ ...EMPTY_GUEST, name: 'Paul Muster' })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2027-08-01',
      stay: stay('2027-08-03'),
      guestId: guest,
      status: 'pending',
      priceCents: 21400,
      notes: 'Babybett'
    })
    expect(memo(booking.id).guarantee_cents).toBe(20000)

    const count = () =>
      (getTestDb().sqlite.prepare('SELECT COUNT(*) AS n FROM deal_memo').get() as { n: number }).n
    const before = count()
    await expect(
      createBooking({
        venueId: unit,
        arrival: '2027-09-05',
        stay: stay('2027-09-05'),
        guestId: guest,
        status: 'confirmed',
        priceCents: null,
        notes: ''
      })
    ).rejects.toThrow('Abreise')
    expect(count()).toBe(before)
  })

  it('moves the prepayment along with a new price', async () => {
    const { id: guest } = await createGuest({ ...EMPTY_GUEST, name: 'Lena Beispiel' })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2027-10-01',
      stay: stay('2027-10-02'),
      guestId: guest,
      status: 'confirmed',
      priceCents: null,
      notes: ''
    })
    setPrice(booking.id, 10700)
    expect(memo(booking.id).guarantee_cents).toBe(10000)
    const deposits = getTestDb()
      .sqlite.prepare('SELECT amount_cents FROM deal_memo_deposit WHERE deal_memo_id = ?')
      .all(booking.id)
    expect(deposits).toEqual([{ amount_cents: 10000 }])
  })

  it('renames a booking named after its guest when the guest changes', async () => {
    const { id: first } = await createGuest({ ...EMPTY_GUEST, name: 'Erster Gast' })
    const { id: second } = await createGuest({ ...EMPTY_GUEST, name: 'Zweiter Gast' })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2027-11-01',
      stay: stay('2027-11-03'),
      guestId: first,
      status: 'confirmed',
      priceCents: null,
      notes: ''
    })
    await updateBooking({
      dealMemoId: booking.id,
      venueId: unit,
      arrival: '2027-11-02',
      guestId: second,
      stay: stay('2027-11-05')
    })
    expect(memo(booking.id).name).toBe(bookingName('Zweiter Gast', 'Bergblick'))
    expect(getStay(booking.id)).toMatchObject({ nights: 3 })
  })
})

describe('first setup', () => {
  it('stores the host, the units with price and the channels', async () => {
    const before = setupState()
    const state = await setup({
      host: { ...EMPTY_GUEST, name: 'Haus Beispiel', city: 'Musterdorf' },
      units: [{ name: 'Talblick', kind: 'venue', maxGuests: 2, pricePersonNightCents: 4000 }],
      channels: ['direct', 'booking_com'],
      commissionPercent: 15
    })
    expect(state.units).toBe(before.units + 1)
    expect(state.hasHost).toBe(true)
    const talblick = getTestDb()
      .sqlite.prepare("SELECT id, capacity FROM venue WHERE name = 'Talblick'")
      .get() as {
      id: number
      capacity: number
    }
    expect(talblick.capacity).toBe(2)
    expect(getUnit(talblick.id)).toMatchObject({
      pricePersonNightCents: 4000,
      channels: ['direct', 'booking_com'],
      commissionPercent: 15
    })
  })
})

describe('price models', () => {
  // 2027-07-09 is a Friday: Fri and Sat nights get the weekend surcharge
  const people = { adults: 2, childrenAges: [], pets: 0 }
  it('prices per unit, adds the weekend surcharge and the cleaning fee', () => {
    const unit = {
      ...DEFAULT_RENTAL_UNIT,
      pricePersonNightCents: 10000,
      priceMode: 'unit' as const,
      weekendSurchargePercent: 20,
      cleaningFeeCents: 5000
    }
    // Thu 100 + Fri 120 + Sat 120 = 340, + 50 cleaning
    const quote = quoteStay(people, '2027-07-08', 3, unit)
    expect(quote).toMatchObject({ lodgingCents: 34000, cleaningCents: 5000, totalCents: 39000 })
  })
  it('prices per person by default', () => {
    const quote = quoteStay(people, '2027-07-05', 2, {
      ...DEFAULT_RENTAL_UNIT,
      pricePersonNightCents: 3000
    })
    expect(quote).toMatchObject({ lodgingCents: 12000, cleaningCents: 0, totalCents: 12000 })
  })
})

describe('channels to block', () => {
  it('names the channels with a calendar of their own, not the phone or the own one', () => {
    expect(channelsToBlock(['direct', 'booking_com', 'feratel'], 'feratel')).toEqual([
      'booking_com'
    ])
    expect(channelsToBlock(['direct', 'other'], 'booking_com')).toEqual([])
  })
})

describe('booking form', () => {
  const filled = {
    ...EMPTY_BOOKING_FORM,
    venueId: 1,
    arrival: '2027-07-10',
    departure: '2027-07-12'
  }
  it('asks for what is missing, in order', () => {
    expect(bookingInputOf(EMPTY_BOOKING_FORM)).toEqual({ error: 'Bitte eine Unterkunft wählen.' })
    expect(bookingInputOf({ ...filled, departure: '2027-07-10' })).toMatchObject({
      error: 'Die Abreise muss nach der Anreise liegen.'
    })
    expect(bookingInputOf({ ...filled, childAges: [''] })).toMatchObject({
      error: expect.stringContaining('Alter')
    })
  })
  it('turns the counted guests into a stay', () => {
    expect(bookingInputOf({ ...filled, childAges: ['4', '9'], pets: 1 })).toEqual({
      venueId: 1,
      arrival: '2027-07-10',
      stay: {
        departure: '2027-07-12',
        adults: 2,
        childrenAges: [4, 9],
        pets: 1,
        channel: 'direct',
        channelRef: ''
      }
    })
  })
  it('reads euros as people type them', () => {
    expect(centsOf('')).toBeNull()
    expect(centsOf('840')).toBe(84000)
    expect(centsOf('840,50 €')).toBe(84050)
    expect(centsOf('1.240,50')).toBe(124050)
    expect(centsOf('1.200')).toBe(120000)
    expect(centsOf('840.50')).toBe(84050)
    expect(centsOf('abc')).toBeUndefined()
  })
})

describe('guest pages in the general edition', () => {
  const texts = [
    'Neue Buchung für diesen Gast',
    'Ein Gast mit Buchungen kann nicht gelöscht werden.',
    'Noch keine Gäste. Gäste entstehen auch direkt beim Eintragen einer Buchung.',
    'Bitte den Namen des Gastes eintragen.',
    'Zu allen Gästen',
    'Kein Gast passt zur Suche.',
    'Noch keine Buchung.',
    'Alle Gäste mit Kontakt und Aufenthalten.',
    'Zuletzt da'
  ]
  it('reads the same in the rental edition and speaks of customers and jobs in the general one', () => {
    try {
      setEdition('rental')
      expect(texts.map((text) => editionText('de', text))).toEqual(texts)
      setEdition('general')
      expect(texts.map((text) => editionText('de', text))).toEqual([
        'Neuer Auftrag für diesen Kunden',
        'Ein Kunde mit Aufträgen kann nicht gelöscht werden.',
        'Noch keine Kunden. Kunden entstehen auch direkt beim Eintragen eines Auftrags.',
        'Bitte den Namen des Kunden eintragen.',
        'Zu allen Kunden',
        'Kein Kunde passt zur Suche.',
        'Noch kein Auftrag.',
        'Alle Kunden mit Kontakt und Aufträgen.',
        'Letzter Auftrag'
      ])
    } finally {
      setEdition('music')
    }
  })
})

describe('units', () => {
  it('are created and changed with name, kind, description and address', async () => {
    const { id } = await createUnit({
      name: 'Gipfelstube',
      kind: 'festival',
      details: { ...EMPTY_UNIT_DETAILS, maxGuests: 2, sizeSqm: 18, beds: 2 },
      street: 'Musterweg 2',
      zipCode: '87541',
      city: 'Musterdorf'
    })
    expect(getUnitDetails(id)).toMatchObject({ maxGuests: 2, sizeSqm: 18, beds: 2 })
    updateUnit(id, {
      name: 'Gipfelstube Süd',
      kind: 'venue',
      details: { ...EMPTY_UNIT_DETAILS, maxGuests: 3, bedrooms: 1, color: '#A33A62' },
      street: 'Musterweg 4',
      zipCode: '87541',
      city: 'Musterdorf'
    })
    const row = getTestDb()
      .sqlite.prepare(
        `SELECT v.name, v.kind, v.capacity, a.street FROM venue v
         JOIN address a ON a.id = v.address_id WHERE v.id = ?`
      )
      .get(id)
    expect(row).toEqual({
      name: 'Gipfelstube Süd',
      kind: 'venue',
      capacity: 3,
      street: 'Musterweg 4'
    })
    expect(getUnitDetails(id)).toMatchObject({ bedrooms: 1, sizeSqm: null, color: '#A33A62' })
    expect(getUnitDetails(unit).color).toBeNull()
  })

  it('cannot be deleted while it has bookings', async () => {
    await expect(deleteUnit(unit)).rejects.toThrow('Buchungen')
  })
})
