// Branchenprofil (clone), rental edition: the Putzplan and the year per unit - over a change of
// year, with blocked nights, cancelled bookings and children of every age.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import {
  DEFAULT_RENTAL_UNIT,
  EMPTY_GUEST,
  EMPTY_UNIT_DETAILS,
  ensureRentalTables
} from '../src/main/rental/stay'
import type { RentalStayInput } from '../src/main/rental/stay'
import { saveUnit, saveUnitDetails, setPrice } from '../src/main/rental/RentalStayService'
import { saveBlock } from '../src/main/rental/RentalCalendarService'
import { createGuest } from '../src/main/rental/RentalGuestService'
import {
  cancelBooking,
  createBooking,
  updateBooking
} from '../src/main/rental/RentalBookingService'
import {
  cleaningPlan,
  copyCosts,
  listCosts,
  markCleaned,
  saveCost,
  yearReport
} from '../src/main/rental/RentalReportService'
import { cleaningText } from '../src/renderer/src/components/rental/cleaning'
import { profitOf, taxByMonth, totalsOf } from '../src/renderer/src/components/rental/reportSums'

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

  it('takes commission, VAT and the entered costs off the revenue', async () => {
    saveUnit(unit, { ...DEFAULT_RENTAL_UNIT, commissionPercent: 10 })
    saveUnitDetails(unit, { ...EMPTY_UNIT_DETAILS, beds: 4 })
    // 1000.00 on Booking.com, 50.00 of it for the dog and paid to the house: 10 % of 950.00
    const id = await book('2050-03-30', '2050-04-02', null, { channel: 'booking_com', pets: 1 })
    setPrice(id, 100000, { petFeeCents: 5000, taxCents: 1000 })
    const report = yearReport(2050)
    expect(report.units[0]).toMatchObject({
      revenueCents: 100000,
      commissionCents: 9500,
      withoutCommission: 0,
      vatCents: 6542,
      beds: 4
    })
    // The entered Kurbeitrag, spread over two months, adds up again
    expect(report.tax.map((row) => row.cents)).toEqual([667, 333])

    const cost = { id: null, year: 2050 }
    saveCost({ ...cost, label: 'Bettenpauschale', basis: 'bed', amount: 2000 })
    saveCost({ ...cost, label: 'Verwaltung', basis: 'percent', amount: 1250 })
    saveCost({ ...cost, label: 'Webseite', basis: 'month', amount: 500 })
    saveCost({ ...cost, label: 'Wäsche', basis: 'stay', amount: 1500 })
    expect(() => saveCost({ ...cost, label: 'webseite', basis: 'year', amount: 1 })).toThrow(
      /gibt es in diesem Jahr schon/
    )
    const { costs, profitCents } = profitOf(report.units, listCosts(2050))
    expect(costs.map((row) => row.cents)).toEqual([8000, 12500, 6000, 1500])
    expect(profitCents).toBe(100000 - 9500 - 6542 - 28000)

    saveCost({ ...cost, year: 2051, label: 'Webseite', basis: 'year', amount: 7000 })
    copyCosts(2051)
    copyCosts(2051)
    expect(listCosts(2051).map((row) => [row.label, row.amount])).toEqual([
      ['Webseite', 7000],
      ['Bettenpauschale', 2000],
      ['Verwaltung', 1250],
      ['Wäsche', 1500]
    ])
  })
})
