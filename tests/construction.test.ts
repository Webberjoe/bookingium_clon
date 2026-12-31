// Branchenprofil (clone), construction edition: forecast of dates and costs, links that stay
// inside their project, and what deleting leaves behind.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import { ensureConstructionTables } from '../src/main/construction/tables'
import {
  costSums,
  forecastTasks,
  phasesOf,
  taskProblem,
  type Cost,
  type CostInput,
  type NoteInput,
  type PartyInput,
  type Task,
  type TaskInput
} from '../src/main/construction/project'
import {
  deleteParty,
  listNotes,
  listParties,
  overview,
  projectData,
  saveCost,
  saveNote,
  saveParty,
  saveTask,
  setNoteDone
} from '../src/main/construction/ConstructionService'
import { EMPTY_GUEST, ensureRentalTables } from '../src/main/rental/stay'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { createJob } from '../src/main/rental/JobService'
import { jobTimesProblem, NO_JOB_DETAILS } from '../src/main/rental/job'
import {
  progressLine,
  scheduleScale
} from '../src/renderer/src/components/construction/scheduleScale'
import { groupNotes } from '../src/renderer/src/components/construction/noteGroups'

setupTestDb()

const TODAY = '2041-05-10'
let project: number
let other: number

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
  progress: 0,
  expectedStart: null,
  expectedEnd: null,
  predecessorIds: [],
  partyId: null,
  ...more
})
const stored = (entry: Task, more: Partial<TaskInput> = {}): number =>
  saveTask({ ...entry, id: null, projectId: project, ...more })
const party = (name: string, more: Partial<PartyInput> = {}): number =>
  saveParty({
    id: null,
    projectId: project,
    parentId: null,
    name,
    role: '',
    companyId: null,
    phone: '',
    email: '',
    ...more
  })
const cost = (more: Partial<CostInput> = {}): CostInput => ({
  id: null,
  projectId: project,
  costGroup: 300,
  name: 'Rohbau',
  phase: '',
  budgetCents: 100_000,
  contractCents: null,
  changeCents: 0,
  billedCents: 0,
  settled: false,
  partyId: null,
  ...more
})
/** A stored cost line, as the sums see it */
const line = (more: Partial<Cost> = {}): Cost => ({
  ...cost(more),
  id: 1,
  invoicedCents: 0,
  ...more
})
const note = (title: string, more: Partial<NoteInput> = {}): number =>
  saveNote({
    id: null,
    projectId: project,
    day: TODAY,
    kind: 'note',
    title,
    text: '',
    todo: false,
    dueDate: null,
    taskId: null,
    costId: null,
    partyId: null,
    companyId: null,
    customerId: null,
    ...more
  })

beforeAll(async () => {
  setEdition('construction')
  ensureRentalTables(getTestDb().sqlite)
  ensureConstructionTables(getTestDb().sqlite)
  const customerId = (await createGuest({ ...EMPTY_GUEST, name: 'Wohnbau Muster' })).id
  const job = async (name: string) =>
    (
      await createJob({
        name,
        date: '2041-01-01',
        endDate: '2043-06-30',
        startTime: '',
        endTime: '',
        customerId,
        venueId: null,
        status: 'confirmed',
        notes: '',
        priceCents: null
      })
    ).id
  project = await job('Neubau')
  other = await job('Umbau')
})

describe('schedule', () => {
  it('pushes the next task by a delay, and a gap absorbs it', () => {
    const forecast = forecastTasks(
      [
        // Ten days late
        task(1, '2041-04-01', '2041-04-30', { actualStart: '2041-04-01', actualEnd: '2041-05-10' }),
        task(2, '2041-05-01', '2041-05-20', { predecessorIds: [1] }),
        // Planned five days after 2, so only five days of the delay arrive
        task(3, '2041-05-26', '2041-05-30', { predecessorIds: [2] }),
        // Waits for nobody
        task(4, '2041-06-01', '2041-06-02')
      ],
      TODAY
    )
    expect(forecast.get(1)).toMatchObject({ state: 'done', delay: 10 })
    expect(forecast.get(2)).toMatchObject({ start: '2041-05-11', end: '2041-05-30', delay: 10 })
    expect(forecast.get(3)).toMatchObject({ start: '2041-05-31', delay: 5 })
    expect(forecast.get(4)).toMatchObject({ start: '2041-06-01', delay: 0 })
  })

  it('counts work not begun or not ended by today as late, and keeps a planned overlap', () => {
    const forecast = forecastTasks(
      [
        task(1, '2041-05-01', '2041-05-05'),
        task(2, '2041-04-20', '2041-05-06', { actualStart: '2041-04-20', progress: 50 }),
        task(3, '2041-05-03', '2041-05-20', { predecessorIds: [1] })
      ],
      TODAY
    )
    expect(forecast.get(1)).toMatchObject({ start: TODAY, end: '2041-05-14', delay: 9 })
    expect(forecast.get(2)).toMatchObject({ end: TODAY, delay: 4, state: 'running' })
    // Two days before the end of 1, as planned
    expect(forecast.get(3)!.start).toBe('2041-05-12')
  })

  it('puts the progress line left of today when behind, right when ahead', () => {
    const reached = (more: object, from = '2041-05-01', to = '2041-05-20'): string =>
      forecastTasks([task(1, from, to, more)], TODAY).get(1)!.reached
    expect(reached({ actualStart: '2041-05-01', progress: 10 })).toBe('2041-05-03')
    expect(reached({ actualStart: '2041-05-01', progress: 80 })).toBe('2041-05-17')
    expect(reached({})).toBe('2041-05-01')
    expect(reached({}, '2041-06-01', '2041-06-02')).toBe(TODAY)
    expect(
      reached({ actualStart: '2041-04-01', actualEnd: '2041-04-09' }, '2041-04-01', '2041-04-05')
    ).toBe(TODAY)
    expect(
      progressLine(50, [
        { height: 40, reached: null },
        { height: 52, reached: 30 }
      ])
    ).toEqual([
      [50, 0],
      [50, 44],
      [30, 66],
      [50, 88],
      [50, 92]
    ])
  })

  it('does not hang on tasks waiting for each other in a circle', () => {
    const circle = [
      task(1, '2041-06-01', '2041-06-02', { predecessorIds: [2] }),
      task(2, '2041-06-03', '2041-06-04', { predecessorIds: [1] })
    ]
    expect(forecastTasks(circle, TODAY).size).toBe(2)
  })

  it('sums a phase up, done only when every task is', () => {
    const tasks = [
      task(1, '2041-04-01', '2041-04-10', {
        actualStart: '2041-04-01',
        actualEnd: '2041-04-10',
        progress: 100
      }),
      task(2, '2041-04-11', '2041-04-20'),
      task(3, '2041-07-01', '2041-07-01', { phase: 'Abnahme' })
    ]
    const phases = phasesOf(tasks, forecastTasks(tasks, TODAY), TODAY)
    expect(phases.map((phase) => phase.name)).toEqual(['Rohbau', 'Abnahme'])
    expect(phases[0]).toMatchObject({ progress: 50, state: 'running', plannedEnd: '2041-04-20' })
    expect(phases[0].delay).toBe(29)
  })

  it('names what does not fit', () => {
    const problem = (more: object) => taskProblem(task(1, '2041-05-01', '2041-05-05', more))
    expect(problem({})).toBeNull()
    expect(problem({ plannedEnd: '2041-04-01' })).toBe('planned_order')
    expect(problem({ progress: 20 })).toBe('start_missing')
    expect(problem({ actualStart: '2041-05-03', actualEnd: '2041-05-02' })).toBe('actual_order')
    expect(problem({ actualStart: '2041-05-03', progress: 100 })).toBe('end_missing')
  })

  it('refuses a circle, a foreign link and a milestone of two days', () => {
    const first = stored(task(1, '2041-05-01', '2041-05-05'))
    const second = stored(task(2, '2041-05-06', '2041-05-07'), { predecessorIds: [first] })
    const again = { ...task(first, '2041-05-01', '2041-05-05'), projectId: project }
    expect(() => saveTask({ ...again, predecessorIds: [second] })).toThrow(/im Kreis/)
    expect(() => saveTask({ ...again, projectId: other })).toThrow(/nicht zu diesem Projekt/)
    expect(() => stored(task(3, '2041-05-01', '2041-05-02'), { milestone: true })).toThrow(
      /einen Tag/
    )
  })

  it('keeps month names apart on a long project', () => {
    const { months, at } = scheduleScale(['2041-01-15', '2046-12-31'])
    expect(months.length).toBeLessThanOrEqual(12)
    expect(months[0].january).toBe(true)
    expect(at('2041-01-15')).toBeGreaterThan(0)
    expect(at('2046-12-31')).toBeLessThan(100)
  })
})

describe('costs', () => {
  it('forecasts by what is billed, awarded and still open', () => {
    // Not awarded: the budget. A Nachtrag before the contract comes on top
    expect(costSums([line()])).toMatchObject({ expectedCents: 100_000, forecastCents: 100_000 })
    expect(costSums([line({ changeCents: 5_000 })]).forecastCents).toBe(105_000)
    expect(
      costSums([line({ contractCents: 90_000, changeCents: 20_000, billedCents: 30_000 })])
    ).toMatchObject({ awardedCents: 110_000, openCents: 80_000, forecastCents: 110_000 })
    // More billed than awarded counts as it is
    expect(costSums([line({ contractCents: 90_000, billedCents: 95_000 })]).forecastCents).toBe(
      95_000
    )
    // The final invoice ends it, below the contract too
    expect(
      costSums([line({ contractCents: 90_000, billedCents: 85_000, settled: true })]).forecastCents
    ).toBe(85_000)
  })
})

describe('people and notes', () => {
  it('moves those below up when a place is deleted, and refuses a circle', () => {
    const top = party('Bauherr')
    const middle = party('Bauleitung', { parentId: top })
    const trade = party('Rohbau', { parentId: middle })
    expect(() => party('Bauherr', { id: top, parentId: trade })).toThrow(/unterstehen/)
    const about = note('Angebot fehlt', { partyId: middle })
    deleteParty(middle)
    expect(listParties(project).find(({ id }) => id === trade)?.parentId).toBe(top)
    // The note stays, without the link
    expect(listNotes(project).find(({ id }) => id === about)?.partyId).toBeNull()
    // The own company's chart is apart from the projects'
    const own = party('Geschäftsführung', { projectId: null })
    expect(listParties(null).map(({ id }) => id)).toEqual([own])
    expect(() => party('Polier', { parentId: own })).toThrow(/nicht zu diesem Projekt/)
  })

  it('links a note inside its project only and shows what it is about', () => {
    const costId = saveCost(cost({ name: 'Dach' }))
    const id = note('Nachtrag prüfen', { costId, todo: true, dueDate: '2041-05-09' })
    expect(listNotes(project).find((entry) => entry.id === id)).toMatchObject({
      costName: 'Dach',
      projectName: 'Neubau'
    })
    expect(() => note('Falsch', { projectId: other, costId })).toThrow(/nicht zu diesem Projekt/)
  })

  it('arranges to-dos by when they are due', () => {
    const later = note('Später', { todo: true, dueDate: '2041-06-30' })
    const ticked = note('Fertig', { todo: true })
    setNoteDone(ticked, true)
    const groups = groupNotes(listNotes(project), 'todo', TODAY)
    expect(groups.map((group) => group.key)).toEqual(['late', 'later', 'done'])
    expect(groups[1].notes.map(({ id }) => id)).toEqual([later])
    expect(groupNotes(listNotes(), 'project', TODAY)[0].title).toBe('Neubau')
  })

  it('sums the projects up for the start page and deletes everything with a project', () => {
    expect(overview(TODAY).find(({ id }) => id === project)).toMatchObject({
      budgetCents: 100_000,
      openTodos: 2,
      overdueTodos: 1
    })
    getTestDb().sqlite.prepare('DELETE FROM deal_memo WHERE id = ?').run(project)
    expect(projectData(project)).toEqual({
      parties: [],
      tasks: [],
      costs: [],
      invoices: [],
      notes: []
    })
  })
})

it('lets a building project take years, a job of the general edition not', () => {
  const times = { ...NO_JOB_DETAILS, endDate: '2043-06-30' }
  expect(jobTimesProblem('2041-01-01', times)).toBeNull()
  setEdition('general')
  expect(jobTimesProblem('2041-01-01', times)).not.toBeNull()
  setEdition('construction')
})
