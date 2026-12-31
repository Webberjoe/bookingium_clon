import { z } from 'zod'
import { TERMS } from '../terms'
import { VenueKind } from './venue.schema'
import { MonthInput, SortDirection } from './base.schema'

// ========================================
// CSV export of the lists
// ========================================

export const ExportList = z.enum([
  'bands',
  'persons',
  'companies',
  'venues',
  'hotels',
  'events',
  'invoices',
  'banks'
])
export type ExportList = z.infer<typeof ExportList>

/** Default file names */
export const EXPORT_LIST_LABELS: Record<ExportList, string> = {
  bands: TERMS.band.plural,
  persons: TERMS.person.plural,
  companies: TERMS.company.plural,
  venues: `${TERMS.club.plural} und ${TERMS.festival.plural}`,
  hotels: TERMS.hotel.plural,
  events: TERMS.event.plural,
  invoices: TERMS.invoice.plural,
  banks: TERMS.bank.plural
}

/** One list as the grid shows it: same search and filter, all pages */
export const ExportListInput = z.object({
  list: ExportList,
  search: z.string().optional(),
  // Clubs and festivals only
  kind: VenueKind.optional(),
  // Invoices only: the list's month filter
  month: MonthInput,
  // The grid's sort order
  sortBy: z.string().optional(),
  sortDir: SortDirection.optional()
})
export type ExportListInput = z.infer<typeof ExportListInput>

/** Branchenprofil (clone): a table a page has put together itself (Auswertung) */
export const ExportTableInput = z.object({
  name: z.string().trim().min(1).max(200),
  columns: z
    .array(z.object({ header: z.string(), kind: z.enum(['text', 'number', 'date', 'money']) }))
    .min(1),
  /** Dates as YYYY-MM-DD, amounts in euros */
  rows: z.array(z.array(z.union([z.string(), z.number(), z.null()])))
})
export type ExportTableInput = z.infer<typeof ExportTableInput>

export const ExportResultDto = z.object({
  canceled: z.boolean(),
  // The written file; for all lists the folder holding one file each
  filePath: z.string().nullable(),
  rows: z.number()
})
export type ExportResultDto = z.infer<typeof ExportResultDto>
