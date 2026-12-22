// Branchenprofil (clone), rental edition: the Putzplan (which unit is to be cleaned when, and how
// long there is until the next guests) and the Auswertung of a year per unit. Both only read what
// the bookings hold; the one thing stored is the tick "geputzt".

import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { listBlocks } from './RentalCalendarService'
import { bookingPrice, getStay, getUnit, getUnitDetails } from './RentalStayService'
import { addDaysIso, nightsBetween, quoteStay } from './stay'

/** Cleanings not ticked stay on the plan this many days after the departure */
const OVERDUE_DAYS = 7

export type CleaningDto = {
  dealMemoId: number
  venueId: number
  unit: string
  /** The day the guests leave */
  day: string
  checkOutUntil: string
  checkInFrom: string
  done: boolean
  /** The next guests of the unit, null when none are booked */
  next: { arrival: string; persons: number; pets: number; arrivalTime: string } | null
}

/** The cleanings from..to by departure day, with older ones not ticked yet */
export function cleaningPlan(from: string, to: string): CleaningDto[] {
  const rows = getSqlite()
    .prepare(
      `SELECT d.id AS dealMemoId, d.venue_id AS venueId, v.name AS unit, s.departure AS day,
         s.cleaned_for IS s.departure AS done,
         (SELECT n.id FROM deal_memo n WHERE n.venue_id = d.venue_id AND n.id != d.id
            AND n.date >= s.departure AND n.status != 'cancelled' AND n.archived_at IS NULL
          ORDER BY n.date LIMIT 1) AS nextId,
         (SELECT MIN(n.date) FROM deal_memo n WHERE n.venue_id = d.venue_id AND n.id != d.id
            AND n.date >= s.departure AND n.status != 'cancelled'
            AND n.archived_at IS NULL) AS nextArrival
       FROM rental_stay s JOIN deal_memo d ON d.id = s.deal_memo_id
       JOIN venue v ON v.id = d.venue_id
       WHERE d.status = 'confirmed' AND s.departure <= @to
         AND (s.departure >= @from
           OR (s.departure >= @overdue AND s.cleaned_for IS NOT s.departure))
       ORDER BY s.departure, v.name COLLATE NOCASE`
    )
    .all({ from, to, overdue: addDaysIso(from, -OVERDUE_DAYS) }) as Array<{
    dealMemoId: number
    venueId: number
    unit: string
    day: string
    done: number
    nextId: number | null
    nextArrival: string | null
  }>
  return rows.map(({ nextId, nextArrival, done, ...row }) => {
    const unit = getUnitDetails(row.venueId)
    const next = nextId === null ? null : getStay(nextId)
    return {
      ...row,
      done: done === 1,
      checkOutUntil: unit.checkOutUntil,
      checkInFrom: unit.checkInFrom,
      next:
        nextArrival === null
          ? null
          : {
              arrival: nextArrival,
              persons: next ? next.adults + next.childrenAges.length : 0,
              pets: next?.pets ?? 0,
              arrivalTime: next?.arrivalTime ?? ''
            }
    }
  })
}

/** Ticks a unit as cleaned after a stay. Kept with the departure, so a moved one opens again */
export function markCleaned(dealMemoId: number, done: boolean): void {
  const changed = getSqlite()
    .prepare(
      'UPDATE rental_stay SET cleaned_for = CASE WHEN ? THEN departure END WHERE deal_memo_id = ?'
    )
    .run(done ? 1 : 0, dealMemoId)
  if (changed.changes === 0) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Erst den Aufenthalt eintragen.' })
  }
}

export type UnitReport = {
  venueId: number
  unit: string
  /** Booked nights of the year, and those that could be booked (without blocked ones) */
  nights: number
  availableNights: number
  /** Stays that ended in the year; their amounts are below (gross, cents) */
  stays: number
  revenueCents: number
  commissionCents: number
  /** Fees of bookings cancelled whose stay would have ended in the year */
  feeCents: number
  /** Ended stays without a price: the revenue is not complete */
  withoutPrice: number
}

export type TouristTaxRow = {
  /** 2026-08 */
  month: string
  venueId: number
  adultNights: number
  childNights: number
  /** Nights of children too young to pay */
  freeNights: number
  cents: number
}

export type RentalReport = { units: UnitReport[]; tax: TouristTaxRow[] }

/** A year per unit: nights count on their day, amounts with the stay's departure */
export function yearReport(year: number): RentalReport {
  const start = `${year}-01-01`
  const end = `${year + 1}-01-01`
  const nightsWithin = (from: string, until: string): number =>
    Math.max(0, nightsBetween(from > start ? from : start, until < end ? until : end))
  const sqlite = getSqlite()
  const units = new Map<number, UnitReport>(
    (
      sqlite.prepare('SELECT id, name FROM venue ORDER BY name COLLATE NOCASE').all() as Array<{
        id: number
        name: string
      }>
    ).map(({ id, name }) => [
      id,
      {
        venueId: id,
        unit: name,
        nights: 0,
        availableNights: nightsBetween(start, end),
        stays: 0,
        revenueCents: 0,
        commissionCents: 0,
        feeCents: 0,
        withoutPrice: 0
      }
    ])
  )
  for (const block of listBlocks(start, addDaysIso(end, -1))) {
    const unit = units.get(block.venueId)
    if (unit) unit.availableNights -= nightsWithin(block.from, block.until)
  }

  // Archived bookings belong to their year like all others
  const bookings = sqlite
    .prepare(
      `SELECT d.id, d.venue_id AS venueId, d.date AS arrival, d.status, s.departure
       FROM rental_stay s JOIN deal_memo d ON d.id = s.deal_memo_id
       WHERE d.venue_id IS NOT NULL AND d.status != 'pending'
         AND d.date < @end AND s.departure > @start`
    )
    .all({ start, end }) as Array<{
    id: number
    venueId: number
    arrival: string
    status: string
    departure: string
  }>
  const tax = new Map<string, TouristTaxRow>()
  for (const booking of bookings) {
    const unit = units.get(booking.venueId)
    const stay = getStay(booking.id)
    if (!unit || !stay) continue
    const endsHere = booking.departure >= start && booking.departure < end
    if (booking.status === 'cancelled') {
      if (endsHere) unit.feeCents += stay.cancellationFeeCents ?? 0
      continue
    }
    unit.nights += nightsWithin(booking.arrival, booking.departure)
    if (endsHere) {
      const { grossCents } = bookingPrice(booking.id)
      unit.stays += 1
      unit.revenueCents += grossCents ?? 0
      unit.commissionCents += stay.commissionCents ?? 0
      if (grossCents === null) unit.withoutPrice += 1
    }

    const prices = getUnit(booking.venueId)
    if (prices.taxAdultNightCents === null) continue
    const paying = stay.childrenAges.filter((age) => age >= prices.taxChildFromAge).length
    for (let day = booking.arrival; day < booking.departure; day = addDaysIso(day, 1)) {
      if (day < start || day >= end) continue
      const month = day.slice(0, 7)
      const key = `${month} ${booking.venueId}`
      const row = tax.get(key) ?? {
        month,
        venueId: booking.venueId,
        adultNights: 0,
        childNights: 0,
        freeNights: 0,
        cents: 0
      }
      row.adultNights += stay.adults
      row.childNights += paying
      row.freeNights += stay.childrenAges.length - paying
      row.cents += quoteStay(stay, day, 1, prices).taxCents ?? 0
      tax.set(key, row)
    }
  }
  return {
    units: [...units.values()],
    tax: [...tax.values()].sort((a, b) => a.month.localeCompare(b.month))
  }
}
