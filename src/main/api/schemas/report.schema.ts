import { z } from 'zod'

/** One band's year: shows (not cancelled), fees of those shows, invoiced and paid net (EUR) */
const BandYearDto = z.object({
  // null: invoices not linked to a band's event
  bandId: z.number().nullable(),
  bandName: z.string(),
  shows: z.number(),
  confirmed: z.number(),
  fees: z.number(),
  invoiced: z.number(),
  paid: z.number()
})

export const YearReportDto = z.object({
  year: z.number(),
  shows: z.number(),
  confirmed: z.number(),
  fees: z.number(),
  invoiced: z.number(),
  paid: z.number(),
  // issued or overdue, not yet paid
  open: z.number(),
  // invoices in another currency than EUR: counted here, left out of the sums
  otherCurrencyInvoices: z.number(),
  bands: z.array(BandYearDto),
  months: z.array(z.object({ month: z.number(), shows: z.number(), fees: z.number() }))
})
export type YearReportDto = z.infer<typeof YearReportDto>

export const YearReportInput = z.object({ year: z.number().int().min(1900).max(2200) })
