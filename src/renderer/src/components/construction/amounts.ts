// Branchenprofil (clone), construction edition: amounts as they are typed.
import { centsOf } from '@/components/rental/bookingForm'

export const typedAmount = (cents: number | null): string =>
  cents === null || cents === 0 ? '' : (cents / 100).toFixed(2).replace('.', ',')

/** "-1.500" takes something off; undefined: not an amount, null: empty */
export function signedCents(text: string): number | null | undefined {
  const cents = centsOf(text.replace(/^\s*[-−]/, ''))
  return cents && /^\s*[-−]/.test(text) ? -cents : cents
}
