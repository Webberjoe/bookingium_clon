// Branchenprofil (clone), rental edition: what a year costs the host beyond the portals' commission
// (Bettenpauschale, a Verwaltung's share, the website …), taken off in the Auswertung. Entered per
// year, so an amount that changes leaves the years before as they were. Pure.

import { z } from 'zod'

/** What the amount is per; percent: of the revenue */
export const RentalCostBasis = z.enum(['year', 'month', 'bed', 'stay', 'percent'])
export type RentalCostBasis = z.infer<typeof RentalCostBasis>

export const RentalCostInput = z.object({
  id: z.number().int().positive().nullable(),
  year: z.number().int().min(2000).max(2100),
  label: z.string().trim().min(1, 'Bitte eine Bezeichnung eintragen.').max(100),
  basis: RentalCostBasis,
  /** Cents; for percent hundredths of a percent (12.5 % = 1250) */
  amount: z.number().int().min(0).max(100_000_000)
})
export type RentalCostInput = z.infer<typeof RentalCostInput>
export type RentalCost = RentalCostInput & { id: number }

/** A cost over the year, in cents */
export function costCents(
  cost: Pick<RentalCost, 'basis' | 'amount'>,
  year: { revenueCents: number; stays: number; beds: number }
): number {
  switch (cost.basis) {
    case 'year':
      return cost.amount
    case 'month':
      return cost.amount * 12
    case 'bed':
      return cost.amount * year.beds
    case 'stay':
      return cost.amount * year.stays
    case 'percent':
      return Math.round((year.revenueCents * cost.amount) / 10_000)
  }
}
