// Branchenprofil (clone): a Buchungsbestätigung from a Verwaltung (a letter, as pdf.js gives its
// text) read into a draft booking, and matched to the stored unit, guest and booking.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { readConfirmation } from '../src/main/rental/confirmation'
import { ensureRentalTables } from '../src/main/rental/stay'
import { createBooking, matchConfirmation } from '../src/main/rental/RentalBookingService'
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

describe('readConfirmation', () => {
  it('reads unit, period, guests, price without Kurbeitrag and the guest', () => {
    expect(readConfirmation(LETTER)).toEqual({
      unitName: 'Gipfelblick',
      arrival: '2026-12-27',
      departure: '2027-01-03',
      adults: 2,
      childrenAges: [],
      priceCents: 72000,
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
      duplicate: { id: booking.id }
    })
  })
})
