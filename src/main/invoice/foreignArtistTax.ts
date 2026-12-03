// §50a EStG (Ausländersteuer): a German promoter withholds tax from the fee of an artist who
// lives abroad and pays it to the Bundeszentralamt für Steuern. Pure, so the renderer shows it.

/** Withholding rate in percent (§50a Abs. 2 EStG) */
export const FOREIGN_ARTIST_TAX_RATE = 15
/** Solidaritätszuschlag on top, in percent of the tax */
export const SOLIDARITY_RATE = 5.5
/** Up to this fee per show nothing is withheld (§50a Abs. 2 Satz 3 EStG) */
export const FOREIGN_ARTIST_TAX_FREE_LIMIT = 250

export interface ForeignArtistTax {
  tax: number
  solidarity: number
  total: number
  /** What reaches the artist after both */
  payout: number
}

const cents = (value: number): number => Math.round(value * 100) / 100

/** The withholding on a net fee; null when the fee stays under the limit */
export function foreignArtistTax(fee: number): ForeignArtistTax | null {
  if (!(fee > FOREIGN_ARTIST_TAX_FREE_LIMIT)) return null
  const tax = cents((fee * FOREIGN_ARTIST_TAX_RATE) / 100)
  const solidarity = cents((tax * SOLIDARITY_RATE) / 100)
  return { tax, solidarity, total: cents(tax + solidarity), payout: cents(fee - tax - solidarity) }
}
