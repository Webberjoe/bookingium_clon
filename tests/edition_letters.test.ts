// Branchenprofil (clone): what the rental and general editions send instead of the concert
// contract and the advancing mail - the letters (Buchungsbestätigung, Angebot,
// Auftragsbestätigung), the Anreiseinfos / Vorabklärung - and guests as a Verteiler source.
import 'reflect-metadata'
import { container } from 'tsyringe'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import {
  ensureRentalTables,
  DEFAULT_RENTAL_UNIT,
  EMPTY_GUEST,
  EMPTY_UNIT_DETAILS
} from '../src/main/rental/stay'
import { saveUnit, saveUnitDetails } from '../src/main/rental/RentalStayService'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { createBooking } from '../src/main/rental/RentalBookingService'
import { letterOf } from '../src/main/rental/LetterService'
import {
  letterContent,
  letterLangOf,
  letterMail,
  preparationMail,
  type EditionLetter
} from '../src/main/rental/letterText'
import { ContactListRepository } from '../src/main/repositories/ContactListRepository'
import { buildContactList } from '../src/main/services/ContactListService'
import { ContactListFilters } from '../src/main/api/schemas/contactList.schema'
import { OpenItemsService } from '../src/main/services/OpenItemsService'

setupTestDb()

let unit: number
let booking: number

beforeAll(async () => {
  setEdition('rental')
  const { sqlite } = getTestDb()
  ensureRentalTables(sqlite)
  unit = Number(
    sqlite.prepare("INSERT INTO venue (name) VALUES ('Haus Sonnhang')").run().lastInsertRowid
  )
  saveUnit(unit, { ...DEFAULT_RENTAL_UNIT, pricePersonNightCents: 3000 })
  saveUnitDetails(unit, {
    ...EMPTY_UNIT_DETAILS,
    // typed with its word: the letter must not say "ab ab"
    checkInFrom: 'ab 16 Uhr',
    checkOutUntil: '10 Uhr',
    arrivalInfo: 'Schlüsselbox am Eingang, Code 1234. WLAN: Sonnhang'
  })
  const { id: guest } = await createGuest({
    ...EMPTY_GUEST,
    name: 'Familie Brief',
    street: 'Musterweg 3',
    zipCode: '80331',
    city: 'München',
    email: 'brief@example.test'
  })
  booking = (
    await createBooking({
      venueId: unit,
      arrival: '2027-08-02',
      stay: {
        departure: '2027-08-06',
        adults: 2,
        childrenAges: [4],
        pets: 0,
        channel: 'direct',
        channelRef: ''
      },
      guestId: guest,
      status: 'confirmed',
      priceCents: 53500,
      notes: ''
    })
  ).id
})

afterEach(() => setEdition('rental'))

describe('Buchungsbestätigung', () => {
  it('names unit, dates with times, guests and the price including VAT', () => {
    const letter = letterOf(booking)!
    expect(letter.recipient?.email).toBe('brief@example.test')
    const content = letterContent(letter, 'confirmation', 'de')
    expect(content.title).toBe('Buchungsbestätigung')
    expect(content.greeting).toBe('Guten Tag Familie Brief,')
    const facts = Object.fromEntries(content.facts)
    expect(facts.Unterkunft).toBe('Haus Sonnhang')
    expect(facts.Anreise).toMatch(/02\.08\.2027, ab 16 Uhr$/)
    expect(facts.Abreise).toMatch(/06\.08\.2027, bis 10 Uhr$/)
    expect(facts.Nächte).toBe('4')
    expect(facts.Gäste).toBe('2 Erwachsene, 1 Kind')
    expect(content.price[0][0]).toBe('Preis (inkl. 7 % MwSt.)')
    expect(content.price[0][1]).toMatch(/535,00/)
    expect(content.fileName).toBe('Buchungsbestaetigung_Familie Brief_2027-08-02')
  })

  it('goes out with a mail to the guest, in English for a guest abroad', () => {
    const letter = letterOf(booking)!
    expect(letterMail(letter, 'confirmation', 'de')).toMatchObject({
      to: 'brief@example.test',
      subject: 'Buchungsbestätigung: Haus Sonnhang, 02.08.2027 – 06.08.2027'
    })
    expect(letterLangOf('Österreich')).toBe('de')
    expect(letterLangOf('')).toBe('de')
    expect(letterLangOf('Netherlands')).toBe('en')
    expect(letterContent(letter, 'confirmation', 'en').facts[1][0]).toBe('Arrival')
  })

  it('sends the unit’s Anreiseinfos and asks for the arrival time', () => {
    const mail = preparationMail(letterOf(booking)!, 'de')
    expect(mail.subject).toBe('Anreiseinfos: Haus Sonnhang, 02.08.2027')
    expect(mail.body).toContain('Schlüsselbox am Eingang, Code 1234')
    expect(mail.body).toContain('ab 16 Uhr')
    expect(mail.body).toContain('wann Sie ungefähr ankommen')
  })
})

describe('Angebot and Auftragsbestätigung (general)', () => {
  const job: EditionLetter = {
    edition: 'general',
    dealMemoId: 1,
    name: 'Fassade streichen',
    status: 'pending',
    date: '2027-05-10',
    departure: null,
    nights: null,
    job: null,
    place: { name: 'Baustelle Muster', lines: ['Musterstraße 1', '70173 Stuttgart'] },
    checkInFrom: '',
    checkOutUntil: '',
    adults: 0,
    children: 0,
    pets: 0,
    channelRef: '',
    netCents: 100000,
    grossCents: null,
    vatRate: 19,
    taxNote: '',
    touristTaxCents: null,
    deposits: [{ amountCents: 30000, dueDate: '2027-05-01' }],
    arrivalInfo: '',
    host: null,
    recipient: null,
    logoPath: null,
    today: '2027-04-01'
  }

  it('shows net, VAT and gross, the deposit and how long an offer stands', () => {
    const offer = letterContent(job, 'offer', 'de')
    expect(offer.greeting).toBe('Sehr geehrte Damen und Herren,')
    expect(offer.price.map(([label]) => label)).toEqual([
      'Preis netto',
      'zzgl. 19 % USt.',
      'Gesamt brutto',
      'Anzahlung (fällig am 01.05.2027)'
    ])
    expect(offer.price[2][1]).toMatch(/1\.190,00/)
    expect(offer.notes[0]).toBe('Dieses Angebot gilt bis zum 15.04.2027.')
    expect(letterContent(job, 'order', 'de').title).toBe('Auftragsbestätigung')
  })

  it('asks the open points of the job in the Vorabklärung', () => {
    const mail = preparationMail(job, 'de')
    expect(mail.subject).toBe('Vorabklärung: Fassade streichen, 10.05.2027')
    expect(mail.body).toContain('Baustelle Muster, Musterstraße 1, 70173 Stuttgart')
  })
})

describe('Verteiler', () => {
  const build = (kinds: ContactListFilters['kinds']) =>
    buildContactList(
      new ContactListRepository().loadSources(),
      ContactListFilters.parse({ kinds }),
      new Set()
    ).recipients.map((row) => row.email)

  it('reaches guests in the rental edition, and no units', () => {
    expect(build([])).toContain('brief@example.test')
    expect(
      new ContactListRepository().loadSources().some((source) => source.kind === 'venue')
    ).toBe(false)
  })

  it('has no guests in the music edition', () => {
    setEdition('music')
    expect(
      new ContactListRepository().loadSources().some((source) => source.kind === 'customer')
    ).toBe(false)
  })
})

describe('A1 papers (general)', () => {
  it('reminds of a job abroad, seen from the own company’s country', async () => {
    setEdition('general')
    const { sqlite } = getTestDb()
    const address = (code: string) =>
      Number(
        sqlite
          .prepare(
            "INSERT INTO address (street, zip_code, city, country_code) VALUES ('', '', '', ?)"
          )
          .run(code).lastInsertRowid
      )
    sqlite.prepare('UPDATE company SET is_default_for_invoicing = 0').run()
    sqlite
      .prepare(
        "INSERT INTO company (name, is_default_for_invoicing, address_id) VALUES ('Muster Bau', 1, ?)"
      )
      .run(address('AT'))
    const job = (code: string) => {
      const venue = Number(
        sqlite
          .prepare('INSERT INTO venue (name, address_id) VALUES (?, ?)')
          .run(`Baustelle ${code}`, address(code)).lastInsertRowid
      )
      const day = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      return Number(
        sqlite
          .prepare(
            "INSERT INTO deal_memo (name, date, status, venue_id, band_id) VALUES (?, ?, 'confirmed', ?, (SELECT MIN(id) FROM band))"
          )
          .run(`Auftrag ${code}`, day, venue).lastInsertRowid
      )
    }
    const atHome = job('AT')
    const abroad = job('DE')
    const items = await container.resolve(OpenItemsService).list()
    const papers = items.filter((item) => item.kind === 'papers').map((item) => item.eventId)
    expect(papers).toContain(abroad)
    expect(papers).not.toContain(atHome)
  })
})
