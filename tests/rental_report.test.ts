// Branchenprofil (clone), rental edition: the Putzplan and the year per unit - over a change of
// year, with blocked nights, cancelled bookings and children of every age.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import { DEFAULT_RENTAL_UNIT, EMPTY_GUEST, ensureRentalTables } from '../src/main/rental/stay'
import type { RentalStayInput } from '../src/main/rental/stay'
import { saveUnit } from '../src/main/rental/RentalStayService'
import { saveBlock } from '../src/main/rental/RentalCalendarService'
import { createGuest } from '../src/main/rental/RentalGuestService'
import {
  cancelBooking,
  createBooking,
  updateBooking
} from '../src/main/rental/RentalBookingService'
import { cleaningPlan, markCleaned, yearReport } from '../src/main/rental/RentalReportService'
import { cleaningText } from '../src/renderer/src/components/rental/cleaning'
import { taxByMonth, totalsOf } from '../src/renderer/src/components/rental/reportSums'

setupTestDb()

let unit: number
let guest: number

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
  priceCents: number | null,
  extra: Partial<RentalStayInput> = {},
  status: 'confirmed' | 'pending' = 'confirmed'
) =>
  (
    await createBooking({
      venueId: unit,
      arrival,
      stay: stay(departure, extra),
      guestId: guest,
      status,
      priceCents,
      notes: ''
    })
  ).id

beforeAll(async () => {
  setEdition('rental')
  const { sqlite } = getTestDb()
  ensureRentalTables(sqlite)
  unit = Number(
    sqlite.prepare("INSERT INTO venue (name) VALUES ('Bergblick')").run().lastInsertRowid
  )
  saveUnit(unit, {
    ...DEFAULT_RENTAL_UNIT,
    taxAdultNightCents: 200,
    taxChildNightCents: 100,
    taxChildFromAge: 6
  })
  guest = (await createGuest({ ...EMPTY_GUEST, name: 'Anna Beispiel' })).id
})

describe('Putzplan', () => {
  it('names the next guests, and opens again when the departure moves', async () => {
    const id = await book('2040-05-01', '2040-05-05', 40000)
    await book('2040-05-05', '2040-05-08', 30000, { childrenAges: [3], pets: 1 })
    const plan = () => cleaningPlan('2040-05-04', '2040-05-06')
    expect(plan()).toMatchObject([
      {
        dealMemoId: id,
        day: '2040-05-05',
        done: false,
        next: { arrival: '2040-05-05', persons: 3, pets: 1 }
      }
    ])
    expect(cleaningText(plan())).toContain('Bergblick: Gästewechsel')
    expect(cleaningText(plan())).not.toContain('Anna')

    markCleaned(id, true)
    expect(plan()[0].done).toBe(true)
    // An open one stays on the plan after its day, a done one goes
    expect(cleaningPlan('2040-05-07', '2040-05-07')).toEqual([])
    await updateBooking({
      dealMemoId: id,
      guestId: guest,
      venueId: unit,
      arrival: '2040-05-01',
      stay: stay('2040-05-04')
    })
    expect(cleaningPlan('2040-05-07', '2040-05-07')).toMatchObject([
      { day: '2040-05-04', done: false }
    ])
  })
})

describe('Auswertung', () => {
  it('counts nights on their day and money at departure', async () => {
    // Four nights in 2041, two in 2042
    await book('2041-12-28', '2042-01-03', 60000, { childrenAges: [3, 8] })
    await book('2041-07-01', '2041-07-03', null)
    await book('2041-08-01', '2041-08-05', 10000, {}, 'pending')
    await cancelBooking(await book('2041-09-01', '2041-09-05', 50000), 5000)
    saveBlock({ id: null, venueId: unit, from: '2040-12-30', until: '2041-01-11', reason: '' })

    const old = yearReport(2041)
    expect(old.units[0]).toMatchObject({
      nights: 6,
      availableNights: 355,
      stays: 1,
      revenueCents: 0,
      withoutPrice: 1,
      feeCents: 5000
    })
    expect(yearReport(2042).units[0]).toMatchObject({ nights: 2, stays: 1, revenueCents: 60000 })
    // 4 nights with two adults and one paying child; the child of 3 is free
    expect(old.tax.find((row) => row.month === '2041-12')).toMatchObject({
      adultNights: 8,
      childNights: 4,
      freeNights: 4,
      cents: 2000
    })
    expect(taxByMonth(old.tax, unit, true)[0].cents).toBe(2000 + 800)
    expect(taxByMonth(old.tax, -1)).toEqual([])
    expect(totalsOf(old.units).nights).toBe(6)
  })
})
