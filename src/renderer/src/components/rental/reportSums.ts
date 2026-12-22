// Branchenprofil (clone), rental edition: sums of the Auswertung (pure).

import type { TouristTaxRow, UnitReport } from '../../../../main/rental/RentalReportService'

/** All units together */
export function totalsOf(units: UnitReport[]): Omit<UnitReport, 'venueId' | 'unit'> {
  const sum = (key: keyof Omit<UnitReport, 'venueId' | 'unit'>): number =>
    units.reduce((total, unit) => total + unit[key], 0)
  return {
    nights: sum('nights'),
    availableNights: sum('availableNights'),
    stays: sum('stays'),
    revenueCents: sum('revenueCents'),
    commissionCents: sum('commissionCents'),
    feeCents: sum('feeCents'),
    withoutPrice: sum('withoutPrice')
  }
}

/** One row per month of one unit or all; with `whole` a single row for the year */
export function taxByMonth(
  rows: TouristTaxRow[],
  venueId: number | null,
  whole = false
): Array<Omit<TouristTaxRow, 'venueId'>> {
  const months = new Map<string, Omit<TouristTaxRow, 'venueId'>>()
  for (const row of rows) {
    if (venueId !== null && row.venueId !== venueId) continue
    const month = whole ? '' : row.month
    const old = months.get(month)
    months.set(month, {
      month,
      adultNights: (old?.adultNights ?? 0) + row.adultNights,
      childNights: (old?.childNights ?? 0) + row.childNights,
      freeNights: (old?.freeNights ?? 0) + row.freeNights,
      cents: (old?.cents ?? 0) + row.cents
    })
  }
  return [...months.values()]
}
