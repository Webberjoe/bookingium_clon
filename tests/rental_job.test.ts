// Branchenprofil (clone), general edition: jobs over several days, with times and offer lines,
// and jobs that repeat - each amount the same in offer, job and invoice.
import 'reflect-metadata'
import { container } from 'tsyringe'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import { EMPTY_GUEST, ensureRentalTables } from '../src/main/rental/stay'
import { invoiceLines, listDepartures } from '../src/main/rental/RentalStayService'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { createJob, repeatJob, setJobLines, updateJob } from '../src/main/rental/JobService'
import { getJobDetails } from '../src/main/rental/jobDetails'
import {
  jobLinesTotal,
  jobTimesProblem,
  MAX_REPEATS,
  repeatDates,
  type JobLine,
  type NewJobInput
} from '../src/main/rental/job'
import { letterOf } from '../src/main/rental/LetterService'
import { letterContent } from '../src/main/rental/letterText'
import { CalendarFeedService } from '../src/main/services/CalendarFeedService'
import { OpenItemsService } from '../src/main/services/OpenItemsService'
import { buildCalendar } from '../src/main/calendar/ics'
import { linesOf } from '../src/renderer/src/components/general/jobLines'

setupTestDb()

let customer: number
const LINES: JobLine[] = [
  { description: 'Aufbau', quantity: 2.5, unit: 'hour', unitPriceCents: 6050 },
  { description: 'Kabel', quantity: 3, unit: 'piece', unitPriceCents: 1999 }
]
// 151,25 + 59,97
const TOTAL = 21122

const job = async (changes: Partial<NewJobInput> = {}): Promise<number> =>
  (
    await createJob({
      name: 'Bühnentechnik',
      date: '2041-05-10',
      endDate: null,
      startTime: '',
      endTime: '',
      customerId: customer,
      venueId: null,
      status: 'confirmed',
      notes: '',
      priceCents: null,
      ...changes
    })
  ).id
const memo = (id: number) =>
  getTestDb()
    .sqlite.prepare('SELECT date, name, status, guarantee_cents FROM deal_memo WHERE id = ?')
    .get(id)

beforeAll(async () => {
  setEdition('general')
  ensureRentalTables(getTestDb().sqlite)
  customer = (await createGuest({ ...EMPTY_GUEST, name: 'Muster Veranstaltungen' })).id
})

describe('offer lines', () => {
  it('make the price, the offer and the invoice alike', async () => {
    const id = await job()
    await setJobLines(id, LINES)
    expect(jobLinesTotal(LINES)).toBe(TOTAL)
    expect(memo(id)).toMatchObject({ guarantee_cents: TOTAL })
    expect(invoiceLines(id)?.lineItems).toMatchObject([
      { description: 'Aufbau', quantity: 2.5, unit: 'hour', unitPriceNet: 60.5, taxRate: 19 },
      { description: 'Kabel', quantity: 3, unit: 'piece', unitPriceNet: 19.99, taxRate: 19 }
    ])
    const offer = letterContent(letterOf(id)!, 'offer', 'de')
    expect(offer.items.map((item) => item.quantity)).toEqual(['2,5 Stunden', '3 Stück'])
    expect(offer.price[0][1]).toMatch(/^211,22/)
  })

  it('bill the price alone when it was changed elsewhere', async () => {
    const id = await job()
    await setJobLines(id, LINES)
    getTestDb().sqlite.prepare('UPDATE deal_memo SET guarantee_cents = 5000 WHERE id = ?').run(id)
    expect(invoiceLines(id)?.lineItems).toMatchObject([{ quantity: 1, unitPriceNet: 50 }])
    expect(letterContent(letterOf(id)!, 'offer', 'de').items).toEqual([])
  })

  it('are read from what was typed, and refused with the reason', () => {
    const typed = { key: 0, description: 'Aufbau', quantity: '2,5', unit: 'hour', price: '60,50' }
    expect(linesOf([{ ...typed, unit: 'hour' }])).toEqual([LINES[0]])
    expect(linesOf([{ ...typed, unit: 'hour', quantity: '0' }])).toHaveProperty('error')
    expect(linesOf([{ ...typed, unit: 'hour', price: '' }])).toHaveProperty('error')
    // An untouched line at the end is no mistake
    expect(linesOf([{ ...typed, unit: 'hour', description: '', price: '' }])).toEqual([])
  })
})

describe('days and times', () => {
  it('run through letter, invoice period, calendar and open points', async () => {
    const id = await job({ endDate: '2041-05-12', startTime: '09:00', endTime: '17:00' })
    expect(listDepartures()).toContainEqual({ dealMemoId: id, departure: '2041-05-13' })
    expect(invoiceLines(id)).toMatchObject({
      periodStartDate: '2041-05-10',
      periodEndDate: '2041-05-12'
    })
    const date = Object.fromEntries(letterContent(letterOf(id)!, 'order', 'de').facts).Termin
    expect(date).toMatch(/10\.05\.2041 – .*12\.05\.2041, 09:00 – 17:00 Uhr$/)

    const events = await container.resolve(CalendarFeedService).events()
    const ics = buildCalendar(
      events.filter((event) => event.id === id),
      new Date()
    )
    expect(ics).toContain('DTSTART;VALUE=DATE:20410510')
    expect(ics).toContain('DTEND;VALUE=DATE:20410513')

    await updateJob(id, {
      name: 'Bühnentechnik',
      date: '2041-05-10',
      endDate: '2041-05-10',
      startTime: '09:00',
      endTime: '17:00',
      venueId: null
    })
    expect(getJobDetails(id).endDate).toBeNull()
    const timed = await container.resolve(CalendarFeedService).events()
    expect(
      buildCalendar(
        timed.filter((event) => event.id === id),
        new Date()
      )
    ).toContain('DTSTART:20410510T090000')
  })

  it('asks for no invoice while the job goes on', async () => {
    const day = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toLocaleDateString('sv-SE')
    const running = await job({ date: day(-2), endDate: day(1) })
    const over = await job({ date: day(-3), endDate: day(-2) })
    const due = (await container.resolve(OpenItemsService).list())
      .filter((item) => item.kind === 'invoice')
      .map((item) => item.eventId)
    expect(due).toContain(over)
    expect(due).not.toContain(running)
  })

  it('refuses times that cannot be', async () => {
    const times = { endDate: null, startTime: '09:00', endTime: '17:00' }
    expect(jobTimesProblem('2041-05-10', times)).toBeNull()
    expect(jobTimesProblem('2041-05-10', { ...times, endTime: '08:00' })).not.toBeNull()
    expect(jobTimesProblem('2041-05-10', { ...times, startTime: '' })).not.toBeNull()
    expect(jobTimesProblem('2041-05-10', { ...times, endDate: '2041-05-09' })).not.toBeNull()
    // Overnight over two days is fine
    expect(
      jobTimesProblem('2041-05-10', { endDate: '2041-05-11', startTime: '20:00', endTime: '02:00' })
    ).toBeNull()
    await expect(job({ endDate: '2041-05-01' })).rejects.toThrow()
  })
})

describe('repeating', () => {
  it('keeps the rhythm, also at the end of a month', () => {
    expect(repeatDates('2041-01-31', 'month', '2041-04-30')).toEqual([
      '2041-02-28',
      '2041-03-31',
      '2041-04-30'
    ])
    expect(repeatDates('2041-12-24', 'two_weeks', '2042-01-21')).toEqual([
      '2042-01-07',
      '2042-01-21'
    ])
    expect(repeatDates('2041-01-01', 'week', '2099-01-01')).toHaveLength(MAX_REPEATS)
    expect(repeatDates('2041-01-10', 'week', '2041-01-16')).toEqual([])
  })

  it('copies the job once per day, however often it is asked', async () => {
    const id = await job({
      name: 'Muster · 01.06.2041',
      date: '2041-06-01',
      endDate: '2041-06-02',
      startTime: '08:00',
      notes: 'nur diesmal'
    })
    await setJobLines(id, LINES)
    const days = ['2041-06-08', '2041-06-15', '2041-06-01']
    expect(await repeatJob(id, days)).toEqual({ created: 2, skipped: 0 })
    expect(await repeatJob(id, days)).toEqual({ created: 0, skipped: 2 })
    const copy = getTestDb()
      .sqlite.prepare("SELECT id, notes FROM deal_memo WHERE date = '2041-06-08'")
      .get() as { id: number; notes: string }
    expect(memo(copy.id)).toMatchObject({ name: 'Muster · 08.06.2041', guarantee_cents: TOTAL })
    expect(copy.notes).toBe('')
    expect(getJobDetails(copy.id)).toEqual({
      endDate: '2041-06-09',
      startTime: '08:00',
      endTime: '',
      lines: LINES
    })
  })
})
