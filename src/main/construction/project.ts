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
export type Party = PartyInput & { id: number; companyName: string | null }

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
  progress: z.number().int().min(0).max(100),
  predecessorId: Id.nullable(),
  partyId: Id.nullable()
})
export type TaskInput = z.infer<typeof TaskInput>
export type Task = TaskInput & { id: number }

export type TaskProblem = 'planned_order' | 'actual_order' | 'start_missing' | 'end_missing'

/** What does not fit together in a task's dates; null when they are fine */
export function taskProblem(
  task: Pick<TaskInput, 'plannedStart' | 'plannedEnd' | 'actualStart' | 'actualEnd' | 'progress'>
): TaskProblem | null {
  if (task.plannedEnd < task.plannedStart) return 'planned_order'
  if (task.actualStart === null && (task.actualEnd !== null || task.progress > 0)) {
    return 'start_missing'
  }
  if (task.actualStart !== null && task.actualEnd !== null && task.actualEnd < task.actualStart) {
    return 'actual_order'
  }
  if (task.progress === 100 && task.actualEnd === null) return 'end_missing'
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
 * as long as planned, and a task moves with the one it waits for only as far as that one pushes it.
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
    const length = daysBetween(task.plannedStart, task.plannedEnd)
    let start = task.actualStart
    if (start === null) {
      start = later(task.plannedStart, today)
      const before = task.predecessorId === null ? undefined : byId.get(task.predecessorId)
      // A circle can only come from another computer's change (sync); it then pushes nothing
      if (before && !visiting.has(before.id)) {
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
    // Long tasks weigh more than short ones
    const days = (task: Task): number => daysBetween(task.plannedStart, task.plannedEnd) + 1
    const total = group.reduce((sum, task) => sum + days(task), 0)
    const complete = all.every((forecast) => forecast.state === 'done')
    const progress = complete
      ? 100
      : Math.min(
          99,
          Math.round(group.reduce((sum, task) => sum + days(task) * progressOf(task), 0) / total)
        )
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
  /** All amounts net */
  budgetCents: Cents,
  /** null: not awarded yet */
  contractCents: Cents.nullable(),
  /** Nachträge; a reduction is negative */
  changeCents: z.number().int().min(-100_000_000_000).max(100_000_000_000),
  billedCents: Cents,
  /** Schlussrechnung checked: nothing more comes */
  settled: z.boolean(),
  partyId: Id.nullable()
})
export type CostInput = z.infer<typeof CostInput>
export type Cost = CostInput & { id: number }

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
    Pick<CostInput, 'budgetCents' | 'contractCents' | 'changeCents' | 'billedCents' | 'settled'>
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
    const open = cost.settled || awarded === null ? 0 : Math.max(0, awarded - cost.billedCents)
    // Nachträge without a contract yet come on top of the budget
    const expected =
      cost.settled || awarded !== null
        ? 0
        : Math.max(0, cost.budgetCents + cost.changeCents - cost.billedCents)
    sums.budgetCents += cost.budgetCents
    sums.awardedCents += awarded ?? 0
    sums.billedCents += cost.billedCents
    sums.openCents += open
    sums.expectedCents += expected
    sums.forecastCents += cost.billedCents + open + expected
  }
  return sums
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
  partyId: Id.nullable()
})
export type NoteInput = z.infer<typeof NoteInput>
export type Note = NoteInput & {
  id: number
  doneAt: string | null
  projectName: string | null
  taskName: string | null
  costName: string | null
  partyName: string | null
}

export const isOpenTodo = (note: Pick<Note, 'todo' | 'doneAt'>): boolean =>
  note.todo && note.doneAt === null

export const isOverdue = (note: Pick<Note, 'todo' | 'doneAt' | 'dueDate'>, today: string) =>
  isOpenTodo(note) && note.dueDate !== null && note.dueDate < today

export type ProjectData = { parties: Party[]; tasks: Task[]; costs: Cost[]; notes: Note[] }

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
