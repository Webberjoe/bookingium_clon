// Branchenprofil (clone), construction edition: a building project's people, schedule, costs and
// notes, and what follows from them - the forecast of dates and of costs. Pure: renderer and main.

import { z } from 'zod'
import { addDaysIso, nightsBetween } from '../rental/stay'

const Id = z.number().int().positive()
const Name = z.string().trim().min(1, 'Bitte eine Bezeichnung eintragen.').max(200)
const Cents = z.number().int().min(0).max(100_000_000_000)

/** Whole days from one ISO day to another; negative when `to` is earlier */
export const daysBetween = nightsBetween

// ---------- people ----------

export const PartyInput = z.object({
  id: Id.nullable(),
  /** null: the own company's organisation chart */
  projectId: Id.nullable(),
  parentId: Id.nullable(),
  name: Name,
  role: z.string().trim().max(100),
  companyId: Id.nullable(),
  phone: z.string().trim().max(50),
  email: z.string().trim().max(200)
})
export type PartyInput = z.infer<typeof PartyInput>
export type Party = PartyInput & {
  id: number
  companyName: string | null
  /** The company's own contact data, used where the entry has none */
  companyPhone: string
  companyEmail: string
}

/** The ids of everything below a node, itself included */
export function subtree(
  nodes: ReadonlyArray<{ id: number; parentId: number | null }>,
  id: number
): Set<number> {
  const found = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const node of nodes) {
      if (node.parentId !== null && found.has(node.parentId) && !found.has(node.id)) {
        found.add(node.id)
        grew = true
      }
    }
  }
  return found
}

// ---------- schedule ----------

export const TaskInput = z.object({
  id: Id.nullable(),
  projectId: Id,
  name: Name,
  /** The section of the Rahmenterminplan it belongs to */
  phase: z.string().trim().max(100),
  milestone: z.boolean(),
  plannedStart: z.iso.date(),
  plannedEnd: z.iso.date(),
  actualStart: z.iso.date().nullable(),
  actualEnd: z.iso.date().nullable(),
  /** What is expected now, where it is not simply the plan moved by the tasks before */
  expectedStart: z.iso.date().nullable(),
  expectedEnd: z.iso.date().nullable(),
  progress: z.number().int().min(0).max(100),
  /** The tasks it waits for */
  predecessorIds: z.array(Id).max(200),
  partyId: Id.nullable()
})
export type TaskInput = z.infer<typeof TaskInput>
export type Task = TaskInput & { id: number }

export type TaskProblem =
  | 'planned_order'
  | 'expected_order'
  | 'actual_order'
  | 'start_missing'
  | 'end_missing'

/** What does not fit together in a task's dates; null when they are fine */
export function taskProblem(
  task: Pick<
    TaskInput,
    | 'plannedStart'
    | 'plannedEnd'
    | 'expectedStart'
    | 'expectedEnd'
    | 'actualStart'
    | 'actualEnd'
    | 'progress'
  >
): TaskProblem | null {
  if (task.plannedEnd < task.plannedStart) return 'planned_order'
  if (task.actualStart === null && (task.actualEnd !== null || task.progress > 0)) {
    return 'start_missing'
  }
  if (task.actualStart !== null && task.actualEnd !== null && task.actualEnd < task.actualStart) {
    return 'actual_order'
  }
  if (task.progress === 100 && task.actualEnd === null) return 'end_missing'
  const begins = task.actualStart ?? task.expectedStart
  if (begins !== null && task.expectedEnd !== null && task.expectedEnd < begins) {
    return 'expected_order'
  }
  return null
}

export type TaskForecast = {
  start: string
  end: string
  /** Days the (expected) end is after the planned one; negative: earlier */
  delay: number
  state: 'done' | 'running' | 'planned'
  /** Where on the plan the work stands: the day by which this much should have been done */
  reached: string
}

/**
 * Where every task ends, from what has happened: an end or start entered counts, work begun takes
 * as long as planned or until the end expected now, and a task moves with those it waits for only as
 * far as they push it.
 */
// shortcut: calendar days, no weekends or public holidays; add a work calendar once durations are planned in working days
export function forecastTasks(tasks: readonly Task[], today: string): Map<number, TaskForecast> {
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const done = new Map<number, TaskForecast>()
  const visiting = new Set<number>()
  const later = (a: string, b: string): string => (a > b ? a : b)

  const of = (task: Task): TaskForecast => {
    const known = done.get(task.id)
    if (known) return known
    visiting.add(task.id)
    const length =
      task.expectedEnd === null
        ? daysBetween(task.plannedStart, task.plannedEnd)
        : Math.max(
            0,
            daysBetween(
              task.actualStart ?? task.expectedStart ?? task.plannedStart,
              task.expectedEnd
            )
          )
    let start = task.actualStart
    if (start === null) {
      start = later(task.expectedStart ?? task.plannedStart, today)
      for (const id of task.predecessorIds) {
        const before = byId.get(id)
        // A circle can only come from another computer's change (sync); it then pushes nothing
        if (!before || visiting.has(id)) continue
        // Planned to overlap: the overlap stays. Planned with a gap: the gap absorbs the delay
        const lag = Math.min(1, daysBetween(before.plannedEnd, task.plannedStart))
        start = later(start, addDaysIso(of(before).end, lag))
      }
    }
    const end =
      task.actualEnd ??
      (task.actualStart === null
        ? addDaysIso(start, length)
        : later(addDaysIso(start, length), today))
    const forecast: TaskForecast = {
      start,
      end,
      delay: daysBetween(task.plannedEnd, end),
      state: task.actualEnd !== null ? 'done' : task.actualStart !== null ? 'running' : 'planned',
      reached: reachedDay(task.plannedStart, task.plannedEnd, progressOf(task), today)
    }
    visiting.delete(task.id)
    done.set(task.id, forecast)
    return forecast
  }
  tasks.forEach(of)
  return done
}

const progressOf = (task: Pick<Task, 'progress' | 'actualEnd'>): number =>
  task.actualEnd !== null ? 100 : task.progress

/**
 * The Fortschrittslinie's point: today where the work is on plan, left of it where it is behind,
 * right of it where it is ahead.
 */
function reachedDay(start: string, end: string, progress: number, today: string): string {
  if (progress === 100) return end > today ? end : today
  if (progress === 0) return start < today ? start : today
  return addDaysIso(start, Math.round(((daysBetween(start, end) + 1) * progress) / 100))
}

/** How far several tasks are together; long ones weigh more than short ones */
function builtPercent(tasks: readonly Task[]): number {
  const days = (task: Task): number => daysBetween(task.plannedStart, task.plannedEnd) + 1
  const total = tasks.reduce((sum, task) => sum + days(task), 0)
  return total === 0
    ? 0
    : tasks.reduce((sum, task) => sum + days(task) * progressOf(task), 0) / total
}

export type Phase = {
  name: string
  tasks: Task[]
  plannedStart: string
  plannedEnd: string
  /** The first (expected) start and last (expected) end */
  start: string
  end: string
  delay: number
  state: TaskForecast['state']
  progress: number
  reached: string
}

/** The Rahmenterminplan: the tasks by phase, in the order the phases begin */
export function phasesOf(
  tasks: readonly Task[],
  forecasts: ReadonlyMap<number, TaskForecast>,
  today: string
): Phase[] {
  const groups = new Map<string, Task[]>()
  for (const task of [...tasks].sort(
    (a, b) => a.plannedStart.localeCompare(b.plannedStart) || a.id - b.id
  )) {
    groups.set(task.phase, [...(groups.get(task.phase) ?? []), task])
  }
  return [...groups].map(([name, group]) => {
    const all = group.map((task) => forecasts.get(task.id)!)
    const min = (days: string[]): string => days.reduce((a, b) => (a < b ? a : b))
    const max = (days: string[]): string => days.reduce((a, b) => (a > b ? a : b))
    const plannedStart = min(group.map((task) => task.plannedStart))
    const plannedEnd = max(group.map((task) => task.plannedEnd))
    const end = max(all.map((forecast) => forecast.end))
    const complete = all.every((forecast) => forecast.state === 'done')
    const progress = complete ? 100 : Math.min(99, Math.round(builtPercent(group)))
    return {
      name,
      tasks: group,
      plannedStart,
      plannedEnd,
      start: min(all.map((forecast) => forecast.start)),
      end,
      delay: daysBetween(plannedEnd, end),
      state: complete
        ? 'done'
        : all.every((forecast) => forecast.state === 'planned')
          ? 'planned'
          : 'running',
      progress,
      reached: reachedDay(plannedStart, plannedEnd, progress, today)
    }
  })
}

// ---------- costs ----------

/** Kostengruppen of DIN 276:2018-12, first level */
export const COST_GROUPS = [100, 200, 300, 400, 500, 600, 700, 800] as const
export type CostGroup = (typeof COST_GROUPS)[number]

export const CostInput = z.object({
  id: Id.nullable(),
  projectId: Id,
  costGroup: z.union(COST_GROUPS.map((group) => z.literal(group))),
  name: Name,
  /** The Bauphase it is spent in, by the schedule's name; empty: when its Auftragnehmer works */
  phase: z.string().trim().max(100),
  /** All amounts net */
  budgetCents: Cents,
  /** null: not awarded yet */
  contractCents: Cents.nullable(),
  /** Nachträge; a reduction is negative */
  changeCents: z.number().int().min(-100_000_000_000).max(100_000_000_000),
  /** Billed without an entry of its own in the invoices */
  billedCents: Cents,
  /** Schlussrechnung checked: nothing more comes */
  settled: z.boolean(),
  partyId: Id.nullable()
})
export type CostInput = z.infer<typeof CostInput>
export type Cost = CostInput & { id: number; /** The sum of its invoices */ invoicedCents: number }

/** An invoice of the Auftragnehmer, checked; with its Beleg where there is one */
export const InvoiceInput = z.object({
  id: Id.nullable(),
  costId: Id,
  receiptId: Id.nullable(),
  day: z.iso.date(),
  number: z.string().trim().max(100),
  /** A credit note is negative */
  netCents: z.number().int().min(-100_000_000_000).max(100_000_000_000)
})
export type InvoiceInput = z.infer<typeof InvoiceInput>
export type BuildInvoice = InvoiceInput & { id: number; receiptName: string | null }

/** A Beleg an invoice can be taken from */
export type ReceiptChoice = {
  id: number
  day: string | null
  supplier: string
  supplierCompanyId: number | null
  reference: string
  grossCents: number | null
}

const sameName = (a: string, b: string): boolean =>
  a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase()

/** Whether a Beleg comes from someone involved: the same company, or the same name */
export function isFrom(
  receipt: Pick<ReceiptChoice, 'supplier' | 'supplierCompanyId'>,
  party: Pick<Party, 'name' | 'companyId' | 'companyName'>
): boolean {
  if (receipt.supplierCompanyId !== null && receipt.supplierCompanyId === party.companyId) {
    return true
  }
  return (
    sameName(receipt.supplier, party.name) || sameName(receipt.supplier, party.companyName ?? '')
  )
}

/** Open Belege of a project's Auftragnehmer, each with the cost line it belongs to */
export function matchingReceipts(
  receipts: readonly ReceiptChoice[],
  { costs, parties }: Pick<ProjectData, 'costs' | 'parties'>
): Array<{ receipt: ReceiptChoice; cost: Cost }> {
  // A settled line expects no more invoices
  const open = costs.filter((cost) => !cost.settled && cost.partyId !== null)
  return receipts.flatMap((receipt) => {
    const cost = open.find((line) => {
      const party = parties.find((entry) => entry.id === line.partyId)
      return party !== undefined && isFrom(receipt, party)
    })
    return cost ? [{ receipt, cost }] : []
  })
}

export type CostSums = {
  budgetCents: number
  /** Contracts with their Nachträge */
  awardedCents: number
  billedCents: number
  /** Awarded, not billed yet */
  openCents: number
  /** Neither billed nor awarded: still the budget */
  expectedCents: number
  /** billed + open + expected: what it will cost */
  forecastCents: number
}

export function costSums(
  costs: ReadonlyArray<
    Pick<
      Cost,
      'budgetCents' | 'contractCents' | 'changeCents' | 'billedCents' | 'invoicedCents' | 'settled'
    >
  >
): CostSums {
  const sums: CostSums = {
    budgetCents: 0,
    awardedCents: 0,
    billedCents: 0,
    openCents: 0,
    expectedCents: 0,
    forecastCents: 0
  }
  for (const cost of costs) {
    const awarded =
      cost.contractCents === null ? null : Math.max(0, cost.contractCents + cost.changeCents)
    const billed = cost.billedCents + cost.invoicedCents
    const open = cost.settled || awarded === null ? 0 : Math.max(0, awarded - billed)
    // Nachträge without a contract yet come on top of the budget
    const expected =
      cost.settled || awarded !== null
        ? 0
        : Math.max(0, cost.budgetCents + cost.changeCents - billed)
    sums.budgetCents += cost.budgetCents
    sums.awardedCents += awarded ?? 0
    sums.billedCents += billed
    sums.openCents += open
    sums.expectedCents += expected
    sums.forecastCents += billed + open + expected
  }
  return sums
}

/** The work a cost line pays for: its Auftragnehmer's tasks, its Bauphase's, or where both meet */
export function tasksOfCost(cost: Pick<Cost, 'partyId' | 'phase'>, tasks: readonly Task[]): Task[] {
  const ofParty = cost.partyId === null ? [] : tasks.filter((t) => t.partyId === cost.partyId)
  const ofPhase = cost.phase === '' ? [] : tasks.filter((t) => t.phase === cost.phase)
  const both = ofParty.filter((task) => ofPhase.includes(task))
  return both.length > 0 ? both : ofParty.length > 0 ? ofParty : ofPhase
}

/** Baunebenkosten and Finanzierung run along with the whole project, not with one trade's work */
const runsAlong = (cost: Pick<Cost, 'costGroup' | 'phase'>): boolean =>
  cost.costGroup >= 700 && cost.phase === ''

/** Points the invoices may run ahead of the work before it is worth a look */
const AHEAD = 10

/**
 * How much of the contract is billed and how much of its work is done, both in percent; null when
 * the schedule or the contract is missing, and for fees, which are not paid by what is built.
 * `ahead`: more is billed than built.
 */
export function billedAndBuilt(
  cost: Cost,
  tasks: readonly Task[]
): { billed: number; built: number; ahead: boolean } | null {
  const work = tasksOfCost(cost, tasks)
  const { awardedCents, billedCents } = costSums([cost])
  if (cost.costGroup >= 700 || work.length === 0 || awardedCents === 0) return null
  const billed = Math.round((billedCents / awardedCents) * 100)
  const built = Math.round(builtPercent(work))
  return { billed, built, ahead: billed > built + AHEAD }
}

export type MoneyMonth = { month: string; openCents: number; expectedCents: number }

/**
 * When the money still to be paid is needed: each line's rest spread over the days its work still
 * takes, by the forecast - so a delay moves it. Work done but not billed counts for this month.
 */
export function moneyNeeded(
  costs: readonly Cost[],
  tasks: readonly Task[],
  forecasts: ReadonlyMap<number, TaskForecast>,
  today: string
): { months: MoneyMonth[]; undatedCents: number } {
  const months = new Map<string, MoneyMonth>()
  let undatedCents = 0
  for (const cost of costs) {
    const { openCents, expectedCents } = costSums([cost])
    const rest = openCents + expectedCents
    if (rest === 0) continue
    const work = runsAlong(cost) ? tasks : tasksOfCost(cost, tasks)
    if (work.length === 0) {
      undatedCents += rest
      continue
    }
    const days: string[] = []
    for (const task of work) {
      const { start, end, state } = forecasts.get(task.id)!
      if (state === 'done') continue
      const from = start > today ? start : today
      for (let i = 0; i <= daysBetween(from, end); i++) days.push(addDaysIso(from, i).slice(0, 7))
    }
    if (days.length === 0) days.push(today.slice(0, 7))
    const perMonth = new Map<string, number>()
    for (const month of days) perMonth.set(month, (perMonth.get(month) ?? 0) + 1)
    // The last month takes what rounding leaves, so the months add up to the rest
    let left = rest
    const entries = [...perMonth].sort(([a], [b]) => a.localeCompare(b))
    entries.forEach(([month, count], index) => {
      const cents = index === entries.length - 1 ? left : Math.round((rest * count) / days.length)
      left -= cents
      const entry = months.get(month) ?? { month, openCents: 0, expectedCents: 0 }
      if (openCents > 0) entry.openCents += cents
      else entry.expectedCents += cents
      months.set(month, entry)
    })
  }
  if (months.size === 0) return { months: [], undatedCents }
  // Months without a payment stay on the axis
  const filled: MoneyMonth[] = []
  const last = [...months.keys()].reduce((a, b) => (a > b ? a : b))
  let month = [...months.keys()].reduce((a, b) => (a < b ? a : b))
  while (month <= last) {
    filled.push(months.get(month) ?? { month, openCents: 0, expectedCents: 0 })
    month = addDaysIso(`${month}-28`, 4).slice(0, 7)
  }
  return { months: filled, undatedCents }
}

// ---------- notes ----------

export const NoteKind = z.enum(['note', 'diary', 'meeting', 'decision', 'defect'])
export type NoteKind = z.infer<typeof NoteKind>

export const NoteInput = z.object({
  id: Id.nullable(),
  projectId: Id.nullable(),
  day: z.iso.date(),
  kind: NoteKind,
  title: Name,
  text: z.string().trim().max(20_000),
  todo: z.boolean(),
  dueDate: z.iso.date().nullable(),
  taskId: Id.nullable(),
  costId: Id.nullable(),
  partyId: Id.nullable(),
  companyId: Id.nullable(),
  /** The Auftraggeber */
  customerId: Id.nullable()
})
export type NoteInput = z.infer<typeof NoteInput>
export type Note = NoteInput & {
  id: number
  doneAt: string | null
  projectName: string | null
  taskName: string | null
  costName: string | null
  partyName: string | null
  companyName: string | null
  customerName: string | null
}

export const isOpenTodo = (note: Pick<Note, 'todo' | 'doneAt'>): boolean =>
  note.todo && note.doneAt === null

export const isOverdue = (note: Pick<Note, 'todo' | 'doneAt' | 'dueDate'>, today: string) =>
  isOpenTodo(note) && note.dueDate !== null && note.dueDate < today

export type ProjectData = {
  parties: Party[]
  tasks: Task[]
  costs: Cost[]
  invoices: BuildInvoice[]
  notes: Note[]
}

/** Something on site in the next days, or a to-do that is due */
export type Upcoming = {
  key: string
  day: string
  kind: 'start' | 'end' | 'milestone' | 'todo'
  name: string
  /** Null: a to-do without a project */
  projectId: number | null
  projectName: string | null
  partyName: string | null
  /** Expected later than planned */
  late: boolean
}

/** What a company does for the own projects */
export type CompanyWork = {
  projects: Array<{
    id: number
    name: string
    role: string
    awardedCents: number
    billedCents: number
  }>
  /** Belege from it, newest first, with the project they are entered in */
  receipts: Array<{
    id: number
    day: string | null
    reference: string
    grossCents: number | null
    projectId: number | null
    projectName: string | null
  }>
  notes: Note[]
}

/** A dated thing of the projects in the calendar; `task` lasts from start to end */
export type CalendarItem = {
  key: string
  kind: 'task' | 'milestone' | 'todo'
  name: string
  start: string
  end: string
  projectId: number | null
  projectName: string | null
  done: boolean
  late: boolean
}

export type ProjectSummary = {
  id: number
  name: string
  /** Planned and expected end of the last task; null without a schedule */
  plannedEnd: string | null
  end: string | null
  budgetCents: number
  forecastCents: number
  openTodos: number
  overdueTodos: number
}
