// Branchenprofil (clone), general edition: reads what a job has beyond the deal memo (rental_job).

import { getSqlite } from '../db'
import { JobLine, NO_JOB_DETAILS, type JobDetails } from './job'

/** A job's days, times and lines; the empty ones when nothing is stored */
export function getJobDetails(dealMemoId: number): JobDetails {
  const row = getSqlite()
    .prepare(
      `SELECT j.end_date, j.start_time, j.end_time, j.lines, d.date FROM rental_job j
       JOIN deal_memo d ON d.id = j.deal_memo_id WHERE j.deal_memo_id = ?`
    )
    .get(dealMemoId) as
    | { end_date: string | null; start_time: string; end_time: string; lines: string; date: string }
    | undefined
  if (!row) return NO_JOB_DETAILS
  let lines: JobLine[] = []
  try {
    lines = JobLine.array().parse(JSON.parse(row.lines))
  } catch {
    // Unreadable lines: the price on the deal memo still stands
  }
  return {
    // The first day may have moved past it elsewhere (sync, import)
    endDate: row.end_date !== null && row.end_date > row.date ? row.end_date : null,
    startTime: row.start_time,
    endTime: row.end_time,
    lines
  }
}
