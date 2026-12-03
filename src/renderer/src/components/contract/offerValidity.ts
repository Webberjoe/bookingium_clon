/** Without an option date an offer stands this long */
export const OFFER_VALID_DAYS = 14

/** A date as YYYY-MM-DD (local calendar) */
export function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Until when an offer stands: the option date, else OFFER_VALID_DAYS after `from` */
export function offerValidUntil(optionUntil: string | null, from: Date = new Date()): string {
  if (optionUntil) return optionUntil
  return isoOf(new Date(from.getFullYear(), from.getMonth(), from.getDate() + OFFER_VALID_DAYS))
}
