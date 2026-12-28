// Branchenprofil (clone): a Buchungsbestätigung from a Verwaltung (a letter, as pdf.js gives its
// text) read into a draft booking, and matched to the stored unit, guest and booking.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { readConfirmation } from '../src/main/rental/confirmation'
import { ensureRentalTables } from '../src/main/rental/stay'
import {
  createBooking,
  matchConfirmation,
  updateFromConfirmation
} from '../src/main/rental/RentalBookingService'
import {
  getStay,
  invoiceLines,
  quoteOf,
  rentalOpenItems,
  setPrice
} from '../src/main/rental/RentalStayService'
import { setEdition } from '../src/main/edition/edition'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { EMPTY_GUEST } from '../src/main/rental/stay'

setupTestDb()

// The shape of the real letter, with invented people and places
const LETTER = `Haus Beispiel
Frau Erika Gastgeber
Beispielgasse 2
87541 Musterdorf
Telefon: 0171 1234567
haus@beispiel.example.test
Haus Beispiel * Beispielgasse 2 * 87541 Musterdorf
Frau
Martina Muster
Musterweg 17
58791 Musterstadt
Tel. 0151 0000000
martina@muster.example.test
Musterdorf, 07. Dezember 2026
Buchungsbestätigung
Sehr geehrte Frau Muster,
hiermit bestätigen wir die online Buchung unserer
Ferienwohnung „Gipfelblick“ für 2 Erwachsene
in der Zeit vom 27.12.2026 (Anreisetag) bis 03.01.2027 (Abreisetag).
Der Preis setzt sich wie folgt zusammen:
Ferienwohnung „Gipfelblick“ 7 Nächte   720,00 Euro
Kurbeitrag Erwachsene 7 x 3,30 Euro x 2 Personen   46,20 Euro
Gesamtpreis der Buchung:   766,20 Euro
Bitte überweisen Sie spät. 1 Woche vor Reiseantritt den Gesamtbetrag in
Höhe von 766,20 Euro.`

// Booked on Booking.com, with a child and a dog; Kurbeitrag and dog go to the house
const PORTAL = LETTER.replace(
  'die online Buchung unserer\n',
  'die online Buchung über das Portal   booking.com \nunserer '
)
  .replace('für 2 Erwachsene', 'für 2 Erwachsene und 1 Kind (6 Jahre) und 1 Hund')
  .replace('Kurbeitrag Erwachsene', 'Aufpreis Hund   50,00 Euro\nKurbeitrag Erwachsene')
  .replace('Gesamtpreis der', 'Kurbeitrag Kind 7 x 2,00 Euro   14,00 Euro \nGesamtpreis der')
  .replace(/766,20/, '830,20')
  .replace(
    /Bitte überweisen[\s\S]*/,
    'Die Bezahlung erfolgt über booking.com, den\nKurbeitrag und den\nAufpreis für den Hund in Höhe von 110,20 Euro\nüberweisen Sie bitte vorab.'
  )

describe('readConfirmation', () => {
  it('reads portal, dog, surcharge and the Kurbeitrag of adults and children', () => {
    expect(readConfirmation(PORTAL)).toMatchObject({
      channel: 'booking_com',
      adults: 2,
      childrenAges: [6],
      pets: 1,
      priceCents: 77000,
      petFeeCents: 5000,
      taxCents: 6020
    })
  })

  it('tells where a booking came from, and says so when the letter does not', () => {
    const channel = (words: string) =>
      readConfirmation(LETTER.replace('die online Buchung', words))?.channel
    expect(channel('die online Buchung')).toBe('feratel')
    expect(channel('Ihre Buchung per E-Mail')).toBe('direct')
    expect(channel('Ihre Buchung per Mail')).toBe('direct')
    expect(channel('Ihre telefonische Buchung')).toBe('direct')
    expect(channel('die online Buchung über Airbnb')).toBe('airbnb')
    expect(channel('die Buchung über unsere Webseite')).toBe('website')
    expect(channel('die Buchung')).toBeNull()
  })

  it('counts pets named without a number', () => {
    const pets = (words: string) =>
      readConfirmation(LETTER.replace('2 Erwachsene', `2 Erwachsene ${words}`))?.pets
    expect(pets('und 2 Hunde')).toBe(2)
    expect(pets('mit Hund')).toBe(1)
    expect(pets('und einen Hund')).toBe(1)
    expect(pets('')).toBe(0)
  })

  it('reads unit, period, guests, price without Kurbeitrag and the guest', () => {
    expect(readConfirmation(LETTER)).toEqual({
      unitName: 'Gipfelblick',
      arrival: '2026-12-27',
      departure: '2027-01-03',
      adults: 2,
      childrenAges: [],
      pets: 0,
      channel: 'feratel',
      priceCents: 72000,
      petFeeCents: 0,
      taxCents: 4620,
      guest: {
        ...EMPTY_GUEST,
        name: 'Martina Muster',
        street: 'Musterweg 17',
        zipCode: '58791',
        city: 'Musterstadt',
        phone: '0151 0000000',
        email: 'martina@muster.example.test'
      }
    })
  })

  it('takes children with their ages, and leaves ages open where they are missing', () => {
    const withAges = LETTER.replace('2 Erwachsene', '2 Erwachsene und 2 Kinder (4 und 9 Jahre)')
    expect(readConfirmation(withAges)?.childrenAges).toEqual([4, 9])
    const without = LETTER.replace('2 Erwachsene', '2 Erwachsene und 1 Kind')
    expect(readConfirmation(without)?.childrenAges).toEqual([null])
  })

  it('finds nothing in a letter without unit or period', () => {
    expect(readConfirmation('Rechnung Nr. 12 über 50,00 Euro')).toBeNull()
  })
})

describe('matchConfirmation', () => {
  let unit: number
  beforeAll(() => {
    const { sqlite } = getTestDb()
    ensureRentalTables(sqlite)
    unit = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Gipfelblick')").run().lastInsertRowid
    )
  })

  it('matches the unit by name; a new guest and no booking yet', () => {
    const found = matchConfirmation(LETTER)
    expect(found).toMatchObject({ venueId: unit, guestId: null, duplicate: null })
  })

  it('finds the stored guest and the booking imported before', async () => {
    const guest = await createGuest({ ...EMPTY_GUEST, name: 'Martina Muster', city: 'Musterstadt' })
    const booking = await createBooking({
      venueId: unit,
      arrival: '2026-12-27',
      guestId: guest.id,
      status: 'confirmed',
      priceCents: 72000,
      notes: '',
      stay: {
        departure: '2027-01-03',
        adults: 2,
        childrenAges: [],
        pets: 0,
        channel: 'feratel',
        channelRef: ''
      }
    })
    expect(matchConfirmation(LETTER)).toMatchObject({
      guestId: guest.id,
      duplicate: { id: booking.id, sameGuest: true, guestId: guest.id }
    })
  })

  it('updates the stored booking and keeps everything else of it', async () => {
    setEdition('rental')
    const { sqlite } = getTestDb()
    const found = matchConfirmation(PORTAL)!
    const { id } = found.duplicate!
    sqlite.prepare("UPDATE deal_memo SET notes = 'Babybett' WHERE id = ?").run(id)
    const count = () => sqlite.prepare('SELECT COUNT(*) AS n FROM deal_memo').get()
    const before = count()
    await updateFromConfirmation(id, {
      venueId: unit,
      arrival: found.arrival,
      guestId: found.duplicate!.guestId,
      status: 'confirmed',
      priceCents: found.priceCents,
      notes: '',
      parts: { petFeeCents: found.petFeeCents, taxCents: found.taxCents },
      stay: {
        departure: found.departure,
        adults: found.adults,
        childrenAges: [6],
        pets: found.pets,
        channel: found.channel!,
        channelRef: ''
      }
    })
    expect(count()).toEqual(before)
    expect(sqlite.prepare('SELECT notes FROM deal_memo WHERE id = ?').get(id)).toEqual({
      notes: 'Babybett'
    })
    expect(getStay(id)).toMatchObject({
      channel: 'booking_com',
      pets: 1,
      grossCents: 77000,
      petFeeCents: 5000,
      taxCents: 6020
    })
    // The unit has no rates: the letter's Kurbeitrag is billed all the same
    expect(quoteOf(id)?.taxCents).toBe(6020)
    expect(invoiceLines(id)!.lineItems[1].unitPriceNet).toBe(60.2)
    // The guest owes the house Kurbeitrag and dog only, a week before arrival
    const due = (today: string) =>
      rentalOpenItems(today, id).filter((item) => item.kind === 'deposit')
    expect(due('2026-12-19')).toEqual([])
    expect(due('2026-12-20')).toMatchObject([{ date: '2026-12-20', depositAmount: 110.2 }])

    // A surcharge above the price is refused, a new price alone leaves the parts
    expect(() => setPrice(id, 4000, { petFeeCents: 5000 })).toThrow()
    setPrice(id, 78000)
    expect(getStay(id)).toMatchObject({ grossCents: 78000, petFeeCents: 5000, taxCents: 6020 })
  })
})
