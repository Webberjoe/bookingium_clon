// Branchenprofil (clone), rental edition: sums of the Auswertung (pure).

import type { TouristTaxRow, UnitReport } from '../../../../main/rental/RentalReportService'
import { costCents, type RentalCost } from '../../../../main/rental/costs'

/** All units together */
export function totalsOf(units: UnitReport[]): Omit<UnitReport, 'venueId' | 'unit'> {
  const sum = (key: keyof Omit<UnitReport, 'venueId' | 'unit'>): number =>
    units.reduce((total, unit) => total + (unit[key] ?? 0), 0)
  return {
    nights: sum('nights'),
    availableNights: sum('availableNights'),
    stays: sum('stays'),
    revenueCents: sum('revenueCents'),
    commissionCents: sum('commissionCents'),
    withoutCommission: sum('withoutCommission'),
    vatCents: sum('vatCents'),
    beds: sum('beds'),
    feeCents: sum('feeCents'),
    withoutPrice: sum('withoutPrice')
  }
}

/** What is left of a year: revenue and fees less commission, VAT and the costs entered */
export function profitOf(
  units: UnitReport[],
  costs: RentalCost[]
): { costs: Array<RentalCost & { cents: number }>; profitCents: number } {
  const total = totalsOf(units)
  const year = { ...total, beds: total.beds ?? 0 }
  const rows = costs.map((cost) => ({ ...cost, cents: costCents(cost, year) }))
  return {
    costs: rows,
    profitCents:
      total.revenueCents +
      total.feeCents -
      total.commissionCents -
      total.vatCents -
      rows.reduce((sum, row) => sum + row.cents, 0)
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
