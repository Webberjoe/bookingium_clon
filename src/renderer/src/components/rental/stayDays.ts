// Branchenprofil (clone), rental edition: which calendar days a booking's stay covers. A stay
// covers its nights, arrival up to the day before departure; without a stored stay a booking
// covers its own day only. Pure.

import { addDaysIso } from '../../../../main/rental/stay'

/** Every night of a stay as ISO days; [arrival] without a departure */
export function stayNights(arrival: string, departure: string | undefined): string[] {
  const nights = [arrival]
  if (!departure) return nights
  // shortcut: stops after a year, a longer stay is a typo and would freeze the calendar
  for (let day = addDaysIso(arrival, 1); day < departure && nights.length < 366; ) {
    nights.push(day)
    day = addDaysIso(day, 1)
  }
  return nights
}

/** Whether the stay arrival..departure has a night on `day` (or arrives that day) */
export function stayCovers(arrival: string, departure: string | undefined, day: string): boolean {
  return arrival === day || (departure !== undefined && arrival <= day && day < departure)
}

/** Whether the stay has a night between `from` and `to` (ISO days, both inclusive) */
export function stayWithin(
  arrival: string,
  departure: string | undefined,
  from: string,
  to: string
): boolean {
  const lastNight = departure ? addDaysIso(departure, -1) : arrival
  return arrival <= to && lastNight >= from
}
