// Branchenprofil (clone), general edition: stores a job with its days, times and offer lines, and
// repeats it. The price stays on the deal memo (guarantee_cents); with lines it is their sum.

import { container } from 'tsyringe'
import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import { CreateDealMemoInput } from '../api/schemas/deal_memo.schema'
import { DealMemoService } from '../services/DealMemoService'
import { getJobDetails } from './jobDetails'
import { jobVatRate } from './RentalStayService'
import {
  jobLinesTotal,
  jobTimesProblem,
  MAX_REPEATS,
  type JobInput,
  type JobLine,
  type JobTimes,
  type NewJobInput
} from './job'
import { addDaysIso, nightsBetween } from './stay'

const badRequest = (message: string): TRPCError => new TRPCError({ code: 'BAD_REQUEST', message })
const dealMemos = (): DealMemoService => container.resolve(DealMemoService)

function saveTimes(dealMemoId: number, date: string, times: JobTimes): void {
  getSqlite()
    .prepare(
      `INSERT INTO rental_job (id, deal_memo_id, end_date, start_time, end_time)
       VALUES (@id, @dealMemoId, @endDate, @startTime, @endTime)
       ON CONFLICT (deal_memo_id) DO UPDATE SET end_date = excluded.end_date,
         start_time = excluded.start_time, end_time = excluded.end_time`
    )
    .run({
      id: nextRowId(),
      dealMemoId,
      endDate: times.endDate === date ? null : times.endDate,
      startTime: times.startTime,
      endTime: times.endTime
    })
}

function saveLines(dealMemoId: number, lines: JobLine[]): void {
  getSqlite()
    .prepare(
      `INSERT INTO rental_job (id, deal_memo_id, lines) VALUES (?, ?, ?)
       ON CONFLICT (deal_memo_id) DO UPDATE SET lines = excluded.lines`
    )
    .run(nextRowId(), dealMemoId, JSON.stringify(lines))
}

function checkTimes(date: string, times: JobTimes): void {
  const problem = jobTimesProblem(date, times)
  if (problem) throw badRequest(problem)
}

/** A new job with all it has; without its details none is left behind */
async function insertJob(
  input: Omit<NewJobInput, 'status'> & { status: string; vatRate: number | null; lines: JobLine[] }
): Promise<{ id: number; name: string }> {
  checkTimes(input.date, input)
  const memo = await dealMemos().createDealMemo(
    CreateDealMemoInput.parse({
      name: input.name,
      date: input.date,
      bandId: input.customerId,
      venueId: input.venueId,
      status: input.status,
      notes: input.notes,
      deal: '',
      guaranteeAmount: input.priceCents === null ? null : input.priceCents / 100,
      guaranteeVatRate: input.vatRate
    })
  )
  try {
    saveTimes(memo.id, input.date, input)
    if (input.lines.length > 0) saveLines(memo.id, input.lines)
  } catch (error) {
    await dealMemos().deleteDealMemo(memo.id)
    throw error
  }
  return { id: memo.id, name: input.name }
}

export function createJob(input: NewJobInput): Promise<{ id: number; name: string }> {
  return insertJob({
    ...input,
    vatRate: input.priceCents === null ? null : jobVatRate(),
    lines: []
  })
}

/** What, when and where of a job */
export async function updateJob(dealMemoId: number, input: JobInput): Promise<void> {
  checkTimes(input.date, input)
  await dealMemos().updateDealMemo({
    id: dealMemoId,
    name: input.name,
    date: input.date,
    venueId: input.venueId
  })
  saveTimes(dealMemoId, input.date, input)
}

/** The offer's lines; the job's price becomes their sum. Without lines the price stays */
export async function setJobLines(dealMemoId: number, lines: JobLine[]): Promise<void> {
  const memo = getSqlite()
    .prepare('SELECT guarantee_vat_rate AS vatRate FROM deal_memo WHERE id = ?')
    .get(dealMemoId) as { vatRate: number | null } | undefined
  if (!memo) throw new TRPCError({ code: 'NOT_FOUND', message: 'Auftrag nicht gefunden' })
  if (lines.length > 0) {
    await dealMemos().updateDealMemo({
      id: dealMemoId,
      guaranteeAmount: jobLinesTotal(lines) / 100,
      guaranteeVatRate: memo.vatRate ?? jobVatRate()
    })
  }
  saveLines(dealMemoId, lines)
}

/**
 * The job again on other days: customer, place, price, lines, times and length, without
 * invoices, documents and notes of the first one. A day that has this job already is left out,
 * so repeating twice makes no second one.
 */
export async function repeatJob(
  dealMemoId: number,
  dates: string[]
): Promise<{ created: number; skipped: number }> {
  const sqlite = getSqlite()
  const job = sqlite
    .prepare(
      `SELECT name, date, band_id, venue_id, status, guarantee_cents, guarantee_vat_rate
       FROM deal_memo WHERE id = ?`
    )
    .get(dealMemoId) as
    | {
        name: string
        date: string
        band_id: number
        venue_id: number | null
        status: string
        guarantee_cents: number | null
        guarantee_vat_rate: number | null
      }
    | undefined
  if (!job) throw new TRPCError({ code: 'NOT_FOUND', message: 'Auftrag nicht gefunden' })
  if (job.status === 'cancelled') throw badRequest('Ein abgesagter Auftrag wird nicht wiederholt.')
  const days = [...new Set(dates)].filter((day) => day !== job.date)
  if (days.length > MAX_REPEATS) throw badRequest('So viele Termine gehen nicht auf einmal.')
  const details = getJobDetails(dealMemoId)
  const length = details.endDate === null ? null : nightsBetween(job.date, details.endDate)
  // A name made of customer and day ("Muster · 04.12.2026") gets the new day
  const german = (day: string): string => day.split('-').reverse().join('.')
  const nameOn = (day: string): string => job.name.replace(german(job.date), german(day))
  const exists = sqlite.prepare(
    `SELECT 1 FROM deal_memo WHERE date = ? AND band_id = ? AND name = ? AND status != 'cancelled'`
  )
  let created = 0
  for (const day of days) {
    if (exists.get(day, job.band_id, nameOn(day))) continue
    await insertJob({
      name: nameOn(day),
      date: day,
      customerId: job.band_id,
      venueId: job.venue_id,
      status: job.status,
      notes: '',
      priceCents: job.guarantee_cents,
      vatRate: job.guarantee_vat_rate,
      endDate: length === null ? null : addDaysIso(day, length),
      startTime: details.startTime,
      endTime: details.endTime,
      lines: details.lines
    })
    created += 1
  }
  return { created, skipped: days.length - created }
}
