// §50a EStG: the withholding on the fee of a band that lives abroad.
import { describe, it, expect } from 'vitest'
import { foreignArtistTax } from '../src/main/invoice/foreignArtistTax'

describe('Ausländersteuer', () => {
  it('withholds 15 % plus 5.5 % Soli on it, together 15.825 %', () => {
    expect(foreignArtistTax(2000)).toEqual({
      tax: 300,
      solidarity: 16.5,
      total: 316.5,
      payout: 1683.5
    })
    expect(foreignArtistTax(1234.56)).toEqual({
      tax: 185.18,
      solidarity: 10.18,
      total: 195.36,
      payout: 1039.2
    })
  })

  it('withholds nothing up to 250 € per show', () => {
    expect(foreignArtistTax(250)).toBeNull()
    expect(foreignArtistTax(0)).toBeNull()
    expect(foreignArtistTax(250.01)?.tax).toBe(37.5)
  })
})
