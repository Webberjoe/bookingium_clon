// Branchenprofil (clone), general edition: what a job has beyond the deal memo - its last day,
// times and the lines of its offer - and the days a job repeats on. Pure: renderer and main.

import { z } from 'zod'
import { lineNetCents } from '../einvoice/amounts'
import { INVOICE_UNITS } from '../einvoice/codes'
import { currentEdition } from '../edition/edition'
import { t } from '../i18n/translate'
import { addDaysIso } from './stay'

const Time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Uhrzeit bitte wie 09:00.')
  .or(z.literal(''))

const MAX_CENTS = 100_000_000
/** One job runs at most this long; more is a typo in the year. A building project takes years */
export const maxJobDays = (): number => (currentEdition() === 'construction' ? 3653 : 366)

export const JobTimes = z.object({
  /** The last day; null for a job of one day */
  endDate: z.iso.date().nullable(),
  startTime: Time,
  endTime: Time
})
export type JobTimes = z.infer<typeof JobTimes>

export const JobLine = z.object({
  description: z.string().trim().min(1, 'Jede Position braucht eine Bezeichnung.').max(500),
  quantity: z.number().positive('Die Menge muss größer als 0 sein.').max(100_000),
  unit: z.enum(INVOICE_UNITS.map((unit) => unit.value)),
  /** Net price of one unit */
  unitPriceCents: z.number().int().min(0).max(MAX_CENTS)
})
export type JobLine = z.infer<typeof JobLine>

export const JobInput = JobTimes.extend({
  name: z.string().trim().min(1).max(255),
  date: z.iso.date(),
  venueId: z.number().int().positive().nullable()
})
export type JobInput = z.infer<typeof JobInput>

export const NewJobInput = JobInput.extend({
  customerId: z.number().int().positive(),
  status: z.enum(['confirmed', 'pending']),
  notes: z.string().trim().max(10_000),
  /** Net; null while there is none */
  priceCents: z.number().int().min(0).max(MAX_CENTS).nullable()
})
export type NewJobInput = z.infer<typeof NewJobInput>

export type JobDetails = JobTimes & { lines: JobLine[] }

export const NO_JOB_DETAILS: JobDetails = { endDate: null, startTime: '', endTime: '', lines: [] }

/** Why the times cannot be; null when they are fine */
export function jobTimesProblem(date: string, times: JobTimes): string | null {
  const { endDate, startTime, endTime } = times
  if (endDate !== null && endDate < date) return t('Der letzte Tag liegt vor dem ersten.')
  if (endDate !== null && endDate >= addDaysIso(date, maxJobDays())) {
    return currentEdition() === 'construction'
      ? t('Das Projekt dauert länger als zehn Jahre. Bitte das Datum prüfen.')
      : t('Der Auftrag dauert länger als ein Jahr. Bitte das Datum prüfen.')
  }
  if (endTime && !startTime) return t('Bitte auch den Beginn eintragen.')
  const oneDay = endDate === null || endDate === date
  if (oneDay && endTime && endTime <= startTime) return t('Das Ende liegt vor dem Beginn.')
  return null
}

/** One line's net amount, rounded as the invoice rounds it */
export function jobLineCents(line: Pick<JobLine, 'quantity' | 'unitPriceCents'>): number {
  return lineNetCents(line.quantity, line.unitPriceCents / 100)
}

export function jobLinesTotal(lines: JobLine[]): number {
  return lines.reduce((sum, line) => sum + jobLineCents(line), 0)
}

export const JobRhythm = z.enum(['week', 'two_weeks', 'four_weeks', 'month'])
export type JobRhythm = z.infer<typeof JobRhythm>

/** At most this many jobs at once */
export const MAX_REPEATS = 60

const DAYS: Partial<Record<JobRhythm, number>> = { week: 7, two_weeks: 14, four_weeks: 28 }

/** The same day `months` later; the 31st becomes the last day of a shorter month */
function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split('-').map(Number)
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last)))
    .toISOString()
    .slice(0, 10)
}

/** The days a job repeats on after `date`, up to and including `until` */
export function repeatDates(date: string, rhythm: JobRhythm, until: string): string[] {
  const days: string[] = []
  const step = DAYS[rhythm]
  for (let n = 1; n <= MAX_REPEATS; n++) {
    // Always from the first day, so the 31st comes back after February
    const next = step ? addDaysIso(date, n * step) : addMonths(date, n)
    if (next > until) break
    days.push(next)
  }
  return days
}
