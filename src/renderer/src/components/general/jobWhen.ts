import type { JobTimes } from '../../../../main/rental/job'

/** A job's days and times in a form */
export type JobWhen = { date: string } & JobTimes

export const NO_JOB_WHEN: JobWhen = { date: '', endDate: null, startTime: '', endTime: '' }
