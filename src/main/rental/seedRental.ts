// Branchenprofil (clone): demo data of the rental edition - a house with three Ferienwohnungen,
// a few guests and bookings around today. Like the music demo data only for development and the
// e2e app (db/seed.ts runs unpackaged only); an installed app starts empty.

import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import { createBooking, setup } from './RentalBookingService'
import { createGuest } from './RentalGuestService'
import { saveUnit, getUnit, saveUnitDetails } from './RentalStayService'
import { EMPTY_GUEST, EMPTY_UNIT_DETAILS } from './stay'

const isoInDays = (offset: number): string => {
  const day = new Date()
  day.setDate(day.getDate() + offset)
  return day.toISOString().slice(0, 10)
}

export async function seedRental(): Promise<void> {
  await setup({
    host: {
      ...EMPTY_GUEST,
      name: 'Haus Beispiel',
      street: 'Musterstraße 1',
      zipCode: '87541',
      city: 'Musterdorf',
      email: 'info@haus-beispiel.example.test',
      phone: '08324 000000'
    },
    units: [
      { name: 'Bergblick', kind: 'venue', maxGuests: 4, pricePersonNightCents: 3500 },
      { name: 'Talblick', kind: 'venue', maxGuests: 2, pricePersonNightCents: 4000 },
      { name: 'Waldrand', kind: 'venue', maxGuests: 6, pricePersonNightCents: 3000 }
    ],
    channels: ['direct', 'booking_com', 'feratel'],
    commissionPercent: 15
  })
  const { lastInsertRowid } = getSqlite()
    .prepare("INSERT INTO bank (id, iban) VALUES (?, 'DE89370400440532013000')")
    .run(nextRowId())
  getSqlite()
    .prepare('UPDATE company SET bank_id = ? WHERE is_default_for_invoicing = 1')
    .run(lastInsertRowid)
  // Kurbeitrag and a pet fee on the first unit, so invoices show both lines
  const units = getSqlite().prepare('SELECT id, name FROM venue ORDER BY id').all() as Array<{
    id: number
    name: string
  }>
  const first = units[0]
  saveUnit(first.id, {
    ...getUnit(first.id),
    petFeeCents: 1500,
    taxAdultNightCents: 260,
    taxChildNightCents: 130,
    cleaningFeeCents: 4500,
    minNights: 3
  })
  const sizes = [
    { sizeSqm: 58, maxGuests: 4, maxChildren: 2, rooms: 3, bedrooms: 2, beds: 4, bathrooms: 1 },
    { sizeSqm: 38, maxGuests: 2, maxChildren: 0, rooms: 2, bedrooms: 1, beds: 2, bathrooms: 1 },
    { sizeSqm: 85, maxGuests: 6, maxChildren: 4, rooms: 4, bedrooms: 3, beds: 6, bathrooms: 2 }
  ]
  units.forEach((unit, index) =>
    saveUnitDetails(unit.id, {
      ...EMPTY_UNIT_DETAILS,
      ...sizes[index],
      floor: ['Erdgeschoss', '1. OG', '2. OG'][index],
      amenities: ['wifi', 'parking', 'kitchen', index === 0 ? 'garden' : 'balcony'],
      checkInFrom: 'ab 16 Uhr',
      checkOutUntil: 'bis 10 Uhr'
    })
  )

  const guest = async (name: string, city: string, mail: string) =>
    (
      await createGuest({
        ...EMPTY_GUEST,
        name,
        street: 'Beispielweg 5',
        zipCode: '80331',
        city,
        email: `${mail}@example.test`,
        phone: '0151 0000000'
      })
    ).id
  const muster = await guest('Familie Muster', 'München', 'muster')
  const beispiel = await guest('Anna Beispiel', 'Stuttgart', 'anna.beispiel')
  const probe = await guest('Paul Probe', 'Ulm', 'paul.probe')

  const book = (
    unit: number,
    guestId: number,
    from: number,
    nights: number,
    stay: { adults: number; childrenAges?: number[]; pets?: number },
    channel: 'direct' | 'booking_com' | 'feratel',
    status: 'confirmed' | 'pending' = 'confirmed'
  ) =>
    createBooking({
      venueId: units[unit].id,
      arrival: isoInDays(from),
      guestId,
      status,
      priceCents: null,
      notes: '',
      stay: {
        departure: isoInDays(from + nights),
        adults: stay.adults,
        childrenAges: stay.childrenAges ?? [],
        pets: stay.pets ?? 0,
        channel,
        channelRef: channel === 'booking_com' ? '4012345678' : ''
      }
    })
  await book(0, muster, 0, 7, { adults: 2, childrenAges: [4, 9], pets: 1 }, 'feratel')
  await book(1, beispiel, -3, 5, { adults: 2 }, 'booking_com')
  await book(2, probe, 5, 4, { adults: 3 }, 'direct', 'pending')
  await book(1, muster, 12, 3, { adults: 2 }, 'direct')
}
