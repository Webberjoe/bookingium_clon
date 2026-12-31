// Branchenprofil (clone), construction edition: reading MS Project plans - a real .mpp and its XML,
// phases and links of nested tasks, and what reading a plan a second time changes.
import 'reflect-metadata'
import { readFileSync } from 'fs'
import { join } from 'path'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import { ensureConstructionTables } from '../src/main/construction/tables'
import { importPlan, previewPlan, type ImportPlanInput } from '../src/main/construction/importPlan'
import {
  listInvoices,
  listParties,
  listTasks,
  projectData,
  saveCost,
  saveInvoice,
  saveParty,
  saveTask,
  upcoming
} from '../src/main/construction/ConstructionService'
import { PlanError, readPlan, type PlanTask } from '../src/main/construction/projectPlan'
import {
  billedAndBuilt,
  forecastTasks,
  moneyNeeded,
  type Cost,
  type Task
} from '../src/main/construction/project'
import { EMPTY_GUEST, ensureRentalTables } from '../src/main/rental/stay'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { createJob } from '../src/main/rental/JobService'

setupTestDb()

const fixture = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(join(__dirname, 'fixtures/ms-project', name)))
const xml = (tasks: string, more = ''): Uint8Array =>
  new TextEncoder().encode(
    `<?xml version="1.0"?><Project xmlns="http://schemas.microsoft.com/project"><Tasks>${tasks}</Tasks>${more}</Project>`
  )
const row = (uid: number, level: number, name: string, from: string, until: string, more = '') =>
  `<Task><UID>${uid}</UID><Name>${name}</Name><OutlineLevel>${level}</OutlineLevel>` +
  `<Start>${from}T08:00:00</Start><Finish>${until}T17:00:00</Finish>${more}</Task>`
const after = (uid: number) =>
  `<PredecessorLink><PredecessorUID>${uid}</PredecessorUID><Type>1</Type></PredecessorLink>`
const problemOf = (bytes: Uint8Array): string => {
  try {
    readPlan(bytes)
    return ''
  } catch (error) {
    return error instanceof PlanError ? error.problem : String(error)
  }
}

let project: number

beforeAll(async () => {
  setEdition('construction')
  ensureRentalTables(getTestDb().sqlite)
  ensureConstructionTables(getTestDb().sqlite)
  const customerId = (await createGuest({ ...EMPTY_GUEST, name: 'Wohnbau Muster' })).id
  project = (
    await createJob({
      name: 'Neubau',
      date: '2041-01-01',
      endDate: '2042-06-30',
      startTime: '',
      endTime: '',
      customerId,
      venueId: null,
      status: 'confirmed',
      notes: '',
      priceCents: null
    })
  ).id
})

describe('reading a plan', () => {
  it('reads a real .mpp and the XML of the same plan alike', () => {
    const fromMpp = readPlan(fixture('05_progress_and_baseline.mpp'))
    const fromXml = readPlan(fixture('05_progress_and_baseline.xml'))
    expect(fromMpp[1]).toMatchObject({
      name: '2.1. Requirements Gathering — 3d',
      phase: '2. Analysis',
      milestone: false,
      start: '2026-09-02',
      end: '2026-09-04',
      baseline: { start: '2026-09-01', end: '2026-09-03' },
      actualStart: '2026-09-02',
      actualEnd: '2026-09-04',
      progress: 100
    })
    expect(fromMpp[0]).toMatchObject({ milestone: true })
    expect(fromMpp[1].before).toEqual([fromMpp[0].key])
    const plain = (tasks: PlanTask[]) =>
      tasks.map((task) => ({ ...task, key: '', before: task.before.length }))
    expect(plain(fromXml)).toEqual(plain(fromMpp))
    expect(fromXml.map((task) => task.key)).toEqual(fromMpp.map((task) => task.key))
  })

  it('takes the Bauphase from the summary tasks, below one that holds the whole plan', () => {
    const tasks = readPlan(
      xml(
        row(1, 1, 'Neubau', '2041-01-01', '2041-06-30') +
          row(2, 2, 'Rohbau', '2041-01-01', '2041-02-28') +
          row(3, 3, 'Gründung', '2041-01-01', '2041-01-31') +
          row(4, 3, 'Wände', '2041-02-01', '2041-02-28', after(3)) +
          row(5, 2, 'Ausbau', '2041-03-01', '2041-06-30', after(2)) +
          row(6, 3, 'EG', '2041-03-01', '2041-04-30') +
          row(7, 4, 'Estrich', '2041-03-01', '2041-04-30') +
          row(8, 3, 'OG', '2041-05-01', '2041-06-30') +
          row(9, 4, 'Estrich', '2041-05-01', '2041-06-30')
      )
    )
    expect(tasks.map(({ name, phase, before }) => [name, phase, before])).toEqual([
      ['Gründung', 'Rohbau', []],
      ['Wände', 'Rohbau', ['3']],
      // The link between the summary tasks: from the last work to the first
      ['Estrich (EG)', 'Ausbau', ['4']],
      ['Estrich (OG)', 'Ausbau', []]
    ])
  })

  it('leaves out what is no work and takes only people as responsible', () => {
    const tasks = readPlan(
      xml(
        row(0, 0, 'Datei', '2041-01-01', '2041-01-02') +
          row(1, 1, 'Dach', '2041-01-01', '2041-01-02') +
          row(2, 1, 'Entfallen', '2041-01-01', '2041-01-02', '<Active>0</Active>'),
        '<Resources><Resource><UID>1</UID><Name>Ziegel</Name><Type>0</Type></Resource>' +
          '<Resource><UID>2</UID><Name>Zimmerei Probe</Name><Type>1</Type></Resource></Resources>' +
          '<Assignments><Assignment><TaskUID>1</TaskUID><ResourceUID>1</ResourceUID></Assignment>' +
          '<Assignment><TaskUID>1</TaskUID><ResourceUID>2</ResourceUID></Assignment></Assignments>'
      )
    )
    expect(tasks.map(({ name, person }) => [name, person])).toEqual([['Dach', 'Zimmerei Probe']])
  })

  it('says what is wrong with a file', () => {
    expect(problemOf(new TextEncoder().encode('PDF'))).toBe('not_project')
    expect(problemOf(new TextEncoder().encode('<Invoice></Invoice>'))).toBe('not_project')
    expect(problemOf(xml(''))).toBe('empty')
    expect(problemOf(fixture('05_progress_and_baseline.mpp').slice(0, 3000))).toBe('damaged')
  })
})

describe('storing a plan', () => {
  const plan = (key: string, more: Partial<PlanTask> = {}): PlanTask => ({
    key,
    name: `Vorgang ${key}`,
    phase: 'Rohbau',
    milestone: false,
    start: '2041-05-01',
    end: '2041-05-10',
    baseline: null,
    actualStart: null,
    actualEnd: null,
    progress: 0,
    before: [],
    person: null,
    ...more
  })
  const store = (tasks: PlanTask[], more: Partial<ImportPlanInput> = {}) =>
    importPlan({ projectId: project, tasks, keepPlanned: true, addPeople: true, ...more })
  const named = (name: string): Task => listTasks(project).find((task) => task.name === name)!

  it('enters tasks with links and people, and compares a second reading with the first', () => {
    const manager = saveParty({
      id: null,
      projectId: project,
      parentId: null,
      name: 'Jana Beispiel',
      role: 'Bauleitung',
      companyId: null,
      phone: '',
      email: ''
    })
    const first = [
      plan('a', { person: 'Rohbau Muster' }),
      plan('b', { person: 'jana beispiel' }),
      plan('c', { start: '2041-05-11', end: '2041-05-20', before: ['a', 'b'] })
    ]
    expect(store(first)).toEqual({ added: 3, updated: 0, people: 1, missing: 0 })
    expect(named('Vorgang b').partyId).toBe(manager)
    expect(listParties(project)[1]).toMatchObject({ name: 'Rohbau Muster', parentId: manager })
    expect(named('Vorgang c').predecessorIds).toEqual([
      named('Vorgang a').id,
      named('Vorgang b').id
    ])

    // Entered here by hand: further progress, and a task the plan does not know
    const own = saveTask({ ...named('Vorgang a'), id: null, name: 'Gerüst', partyId: null })
    saveTask({ ...named('Vorgang a'), actualStart: '2041-05-01', progress: 60 })
    saveTask({
      ...named('Vorgang c'),
      predecessorIds: [...named('Vorgang c').predecessorIds, own]
    })
    const again = store([
      plan('a', { actualStart: '2041-05-02', progress: 20 }),
      plan('c', { start: '2041-05-18', end: '2041-05-30', before: ['a'] })
    ])
    expect(again).toEqual({ added: 0, updated: 2, people: 0, missing: 1 })
    expect(named('Vorgang a')).toMatchObject({ actualStart: '2041-05-01', progress: 60 })
    expect(named('Vorgang c')).toMatchObject({
      plannedStart: '2041-05-11',
      plannedEnd: '2041-05-20',
      expectedStart: '2041-05-18',
      expectedEnd: '2041-05-30'
    })
    expect(named('Vorgang c').predecessorIds.sort()).toEqual([named('Vorgang a').id, own].sort())
    expect(listTasks(project)).toHaveLength(4)

    // Another plan counts from 1 too: its tasks are new, not changes of these
    expect(
      previewPlan(project, [plan('a', { name: 'Zaun' }), plan('c', { name: 'Tor', person: 'Neu' })])
    ).toEqual({ added: 2, updated: 0, people: 1, missing: 0 })

    // On request the plan is the new Soll
    store([plan('c', { start: '2041-05-18', end: '2041-05-30' })], { keepPlanned: false })
    expect(named('Vorgang c')).toMatchObject({ plannedEnd: '2041-05-30', expectedEnd: null })
  })

  it('stores a whole real plan, its Basisplan as Soll', () => {
    const tasks = readPlan(fixture('05_progress_and_baseline.mpp'))
    expect(store(tasks).added).toBe(tasks.length)
    expect(named('2.1. Requirements Gathering — 3d')).toMatchObject({
      plannedStart: '2026-09-01',
      plannedEnd: '2026-09-03',
      actualEnd: '2026-09-04'
    })
  })
})

describe('what schedule and costs say about each other', () => {
  const task = (id: number, plannedStart: string, plannedEnd: string, more = {}): Task => ({
    id,
    projectId: 1,
    name: `Vorgang ${id}`,
    phase: 'Rohbau',
    milestone: false,
    plannedStart,
    plannedEnd,
    actualStart: null,
    actualEnd: null,
    expectedStart: null,
    expectedEnd: null,
    progress: 0,
    predecessorIds: [],
    partyId: null,
    ...more
  })
  const line = (more: Partial<Cost> = {}): Cost => ({
    id: 1,
    projectId: 1,
    costGroup: 300,
    name: 'Rohbau',
    phase: 'Rohbau',
    budgetCents: 100_000,
    contractCents: null,
    changeCents: 0,
    billedCents: 0,
    invoicedCents: 0,
    settled: false,
    partyId: null,
    ...more
  })
  const TODAY = '2041-05-10'

  it('waits for the last of several tasks, and follows an expected date', () => {
    const forecast = forecastTasks(
      [
        task(1, '2041-05-11', '2041-05-20'),
        task(2, '2041-05-11', '2041-05-20', {
          expectedStart: '2041-05-15',
          expectedEnd: '2041-05-31'
        }),
        task(3, '2041-05-21', '2041-05-25', { predecessorIds: [1, 2] })
      ],
      TODAY
    )
    expect(forecast.get(2)).toMatchObject({ start: '2041-05-15', end: '2041-05-31', delay: 11 })
    expect(forecast.get(3)).toMatchObject({ start: '2041-06-01', end: '2041-06-05' })
  })

  it('spreads the open money over the work and moves it with a delay', () => {
    const money = (tasks: Task[], costs = [line()]) =>
      moneyNeeded(costs, tasks, forecastTasks(tasks, TODAY), TODAY)
    // 10 days in May, 30 in June
    const half = money([task(1, '2041-05-22', '2041-06-30')])
    expect(half.months).toEqual([
      { month: '2041-05', openCents: 0, expectedCents: 25_000 },
      { month: '2041-06', openCents: 0, expectedCents: 75_000 }
    ])
    const late = money([
      task(1, '2041-05-22', '2041-06-30', {
        expectedStart: '2041-07-01',
        expectedEnd: '2041-07-20'
      })
    ])
    expect(late.months.map(({ month }) => month)).toEqual(['2041-07'])
    // Done but not billed in full: now. Without work in the schedule: no date
    const over = task(1, '2041-04-01', '2041-04-02', {
      actualStart: '2041-04-01',
      actualEnd: '2041-04-02'
    })
    expect(
      money([over], [line({ contractCents: 90_000, invoicedCents: 40_000 }), line({ phase: '' })])
    ).toEqual({
      months: [{ month: '2041-05', openCents: 50_000, expectedCents: 0 }],
      undatedCents: 100_000
    })
  })

  it('spreads fees over the whole project, and compares only trades with what is built', () => {
    const over = task(1, '2041-04-01', '2041-04-02', {
      actualStart: '2041-04-01',
      actualEnd: '2041-04-02',
      partyId: 7
    })
    const tasks = [over, task(2, '2041-06-01', '2041-06-10')]
    const fee = line({ costGroup: 700, phase: '', partyId: 7, contractCents: 80_000 })
    expect(moneyNeeded([fee], tasks, forecastTasks(tasks, TODAY), TODAY).months).toEqual([
      { month: '2041-06', openCents: 80_000, expectedCents: 0 }
    ])
    expect(billedAndBuilt(fee, tasks)).toBeNull()
  })

  it('notices more billed than built', () => {
    const half = [task(1, '2041-05-01', '2041-05-20', { actualStart: '2041-05-01', progress: 50 })]
    expect(billedAndBuilt(line({ contractCents: 100, invoicedCents: 55 }), half)).toEqual({
      billed: 55,
      built: 50,
      ahead: false
    })
    expect(billedAndBuilt(line({ contractCents: 100, billedCents: 70 }), half)?.ahead).toBe(true)
    expect(billedAndBuilt(line(), half)).toBeNull()
  })

  it('sums the invoices up, each Beleg only once', () => {
    const costId = saveCost({ ...line({ contractCents: 90_000 }), id: null, projectId: project })
    const receiptId = Number(
      getTestDb()
        .sqlite.prepare(
          "INSERT INTO receipt (id, file_name, file_path, file_size) VALUES (1, 'r.pdf', 'r.pdf', 1)"
        )
        .run().lastInsertRowid
    )
    const invoice = { id: null, costId, receiptId, day: '2041-05-01', number: '1', netCents: 5_000 }
    saveInvoice(invoice)
    expect(() => saveInvoice(invoice)).toThrow(/schon bei einer/)
    saveInvoice({ ...invoice, receiptId: null, netCents: -500 })
    expect(projectData(project).costs[0].invoicedCents).toBe(4_500)
    expect(listInvoices(project)).toHaveLength(2)
  })

  it('lists what begins, ends or is due in the next two weeks', () => {
    const kinds = upcoming('2041-05-08')
      .filter(({ projectId }) => projectId === project)
      .map(({ kind, name, day }) => [kind, name, day])
    expect(kinds).toContainEqual(['end', 'Vorgang a', '2041-05-10'])
    expect(kinds).toContainEqual(['start', 'Vorgang c', '2041-05-18'])
    expect(kinds.some(([, , day]) => day > '2041-05-22')).toBe(false)
  })
})
