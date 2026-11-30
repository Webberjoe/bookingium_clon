// Branchenprofil (clone): the stay of a booking in the rental edition - stored apart from the
// deal memo, checked against the arrival, and compared with the other bookings of its unit.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { conflictsOf, findConflicts, getStay, saveStay } from '../src/main/rental/RentalStayService'
import { ensureRentalTables, nightsBetween, staysOverlap } from '../src/main/rental/stay'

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
