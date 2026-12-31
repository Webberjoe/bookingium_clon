// Branchenprofil (clone), construction edition: an MS Project plan (.mpp of Project 2010 and
// later, or Project's XML) as Vorgänge of a building project. Pure: the renderer reads the file
// and shows what it holds, the service stores it.

import { read, ReadError } from 'mpp-reader-js/mpp'
import { z } from 'zod'
import { parseXml, type XmlElement } from '../einvoice/xmlTree'
import { addDaysIso } from '../rental/stay'

const Day = z.iso.date()

export const PlanTask = z.object({
  /** The task's id in the plan: a plan read again finds its tasks by it */
  key: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  phase: z.string().max(100),
  milestone: z.boolean(),
  start: Day,
  end: Day,
  /** The plan's own Basisplan, where one was saved */
  baseline: z.object({ start: Day, end: Day }).nullable(),
  actualStart: Day.nullable(),
  actualEnd: Day.nullable(),
  progress: z.number().int().min(0).max(100),
  /** Keys of the tasks it waits for */
  before: z.array(z.string()),
  /** The first person or company assigned */
  person: z.string().max(200).nullable()
})
export type PlanTask = z.infer<typeof PlanTask>

export type PlanProblem = 'not_project' | 'old_version' | 'password' | 'damaged' | 'empty'
export class PlanError extends Error {
  constructor(readonly problem: PlanProblem) {
    super(problem)
  }
}

/** What both formats give, before it becomes Vorgänge */
type RawTask = {
  id: number
  parent?: number
  name: string
  start?: string
  finish?: string
  baselineStart?: string
  baselineFinish?: string
  actualStart?: string
  actualFinish?: string
  percent: number
}
type RawPlan = {
  tasks: RawTask[]
  links: Array<{ from: number; to: number }>
  /** Work resources only: neither material nor money does the work */
  people: Map<number, string>
  assignments: Array<{ task: number; resource: number }>
}

export function readPlan(bytes: Uint8Array): PlanTask[] {
  // An .mpp is an OLE container; Project's XML begins with a tag, maybe after a byte order mark
  const isContainer = bytes[0] === 0xd0 && bytes[1] === 0xcf
  const tasks = planTasks(isContainer ? rawFromMpp(bytes) : rawFromXml(bytes))
  if (tasks.length === 0) throw new PlanError('empty')
  return tasks
}

// ---------- .mpp ----------

/** Project's fields "Baseline Start" and "Baseline Finish" */
const BASELINE_START = 'mpp14:0x0B40002B'
const BASELINE_FINISH = 'mpp14:0x0B40002C'

function rawFromMpp(bytes: Uint8Array): RawPlan {
  let project: ReturnType<typeof read>['project']
  try {
    project = read(bytes).project
  } catch (error) {
    if (!(error instanceof ReadError)) throw error
    throw new PlanError(
      error.code === 'password_protected'
        ? 'password'
        : error.code === 'unsupported_format'
          ? 'old_version'
          : 'damaged'
    )
  }
  const date = (task: (typeof project.tasks)[number], key: string): string | undefined => {
    const value = task.extended[key]
    return value?.type === 'date' ? value.raw : undefined
  }
  return {
    tasks: project.tasks
      // Level 0 is the plan itself; an inactive task was taken out of it
      .filter((task) => task.outline_level !== 0 && task.active !== false && task.name)
      .map((task) => ({
        id: task.id,
        parent: task.parent,
        name: task.name!,
        start: task.start,
        finish: task.finish,
        baselineStart: date(task, BASELINE_START),
        baselineFinish: date(task, BASELINE_FINISH),
        actualStart: task.actual_start,
        actualFinish: task.actual_finish,
        percent: task.percent_complete?.raw ?? 0
      })),
    links: project.relations,
    people: new Map(
      project.resources
        .filter((resource) => resource.kind === 'work' && resource.name)
        .map((resource) => [resource.id, resource.name!])
    ),
    assignments: project.assignments
  }
}

// ---------- XML ----------

const WORK_RESOURCE = '1'

function rawFromXml(bytes: Uint8Array): RawPlan {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe
  const root = parseXml(new TextDecoder(utf16 ? 'utf-16le' : 'utf-8').decode(bytes))
  if (root?.name !== 'Project') throw new PlanError('not_project')
  const list = (name: string, item: string): XmlElement[] =>
    root.children
      .filter((child) => child.name === name)
      .flatMap((child) => child.children.filter((entry) => entry.name === item))
  const text = (element: XmlElement | undefined, name: string): string | undefined =>
    element?.children.find((child) => child.name === name)?.text || undefined

  const tasks: RawTask[] = []
  const links: RawPlan['links'] = []
  // The last task of every level: the next one deeper belongs to it
  const open: number[] = []
  for (const element of list('Tasks', 'Task')) {
    const id = Number(text(element, 'UID'))
    const level = Number(text(element, 'OutlineLevel') ?? 1)
    const name = text(element, 'Name')
    if (level === 0 || !name || text(element, 'IsNull') === '1') continue
    if (text(element, 'Active') === '0') continue
    open.length = Math.min(open.length, level)
    open[level] = id
    const baseline = element.children.find(
      (child) => child.name === 'Baseline' && text(child, 'Number') === '0'
    )
    tasks.push({
      id,
      parent: open[level - 1],
      name,
      start: text(element, 'Start'),
      finish: text(element, 'Finish'),
      baselineStart: text(baseline, 'Start'),
      baselineFinish: text(baseline, 'Finish'),
      actualStart: text(element, 'ActualStart'),
      actualFinish: text(element, 'ActualFinish'),
      percent: Number(text(element, 'PercentComplete') ?? 0)
    })
    for (const link of element.children.filter((child) => child.name === 'PredecessorLink')) {
      if (text(link, 'CrossProject') === '1') continue
      links.push({ from: Number(text(link, 'PredecessorUID')), to: id })
    }
  }
  return {
    tasks,
    links,
    people: new Map(
      list('Resources', 'Resource')
        .filter((resource) => text(resource, 'Type') === WORK_RESOURCE && text(resource, 'Name'))
        .map((resource) => [Number(text(resource, 'UID')), text(resource, 'Name')!])
    ),
    assignments: list('Assignments', 'Assignment').map((assignment) => ({
      task: Number(text(assignment, 'TaskUID')),
      resource: Number(text(assignment, 'ResourceUID'))
    }))
  }
}

// ---------- to Vorgänge ----------

/**
 * Only the tasks without others below them are work; the summary tasks above give the Bauphase.
 * The outermost one does, or the second where a single one holds the whole plan.
 */
function planTasks(raw: RawPlan): PlanTask[] {
  const byId = new Map(raw.tasks.map((task) => [task.id, task]))
  const children = new Map<number | undefined, RawTask[]>()
  for (const task of raw.tasks) {
    const parent = task.parent !== undefined && byId.has(task.parent) ? task.parent : undefined
    children.set(parent, [...(children.get(parent) ?? []), task])
  }
  const roots = children.get(undefined) ?? []
  const whole =
    roots.length === 1 && (children.get(roots[0].id) ?? []).some((child) => children.has(child.id))
      ? roots[0].id
      : undefined

  const above = (task: RawTask): RawTask[] => {
    const chain: RawTask[] = []
    for (let id = task.parent; id !== undefined; id = byId.get(id)?.parent) {
      const parent = byId.get(id)
      if (!parent || chain.includes(parent)) break
      if (id !== whole) chain.unshift(parent)
    }
    return chain
  }
  const leavesOf = (id: number): RawTask[] => {
    const task = byId.get(id)
    if (!task) return []
    const below = children.get(id)
    return below ? below.flatMap((child) => leavesOf(child.id)) : [task]
  }
  // Project never gives a task's unique id to another one; older XML has no GUID
  const keyOf = (task: RawTask): string => String(task.id)

  // A link to a summary task is one to its first work, a link from it one from its last
  const before = new Map<number, Set<string>>()
  for (const { from, to } of raw.links) {
    const sources = leavesOf(from)
    const targets = leavesOf(to)
    const last = sources.map((task) => task.finish ?? '').reduce((a, b) => (a > b ? a : b), '')
    const first = targets.map((task) => task.start ?? '').reduce((a, b) => (a < b ? a : b), '9')
    for (const target of targets.filter((task) => (task.start ?? '') === first)) {
      const set = before.get(target.id) ?? new Set()
      for (const source of sources.filter((task) => (task.finish ?? '') === last)) {
        if (source.id !== target.id) set.add(keyOf(source))
      }
      before.set(target.id, set)
    }
  }
  const person = new Map<number, string>()
  for (const { task, resource } of raw.assignments) {
    const name = raw.people.get(resource)
    if (name && !person.has(task)) person.set(task, name.slice(0, 200))
  }

  return raw.tasks.flatMap((task): PlanTask[] => {
    if (children.has(task.id) || !task.start || !task.finish) return []
    const { start, end } = days(task.start, task.finish)
    const chain = above(task)
    // "Estrich" of two floors would be two tasks of the same name in one Bauphase
    const nearest = chain.length > 1 ? ` (${chain[chain.length - 1].name})` : ''
    const actual = actualDays(task, start, end)
    return [
      {
        key: keyOf(task),
        name: `${task.name.slice(0, Math.max(1, 200 - nearest.length))}${nearest}`.slice(0, 200),
        phase: (chain[0]?.name ?? '').slice(0, 100),
        milestone: task.start === task.finish,
        start,
        end,
        baseline:
          task.baselineStart && task.baselineFinish
            ? days(task.baselineStart, task.baselineFinish)
            : null,
        ...actual,
        before: [...(before.get(task.id) ?? [])],
        person: person.get(task.id) ?? null
      }
    ]
  })
}

/** From the times of day to days; work until midnight ends the day before */
function days(start: string, finish: string): { start: string; end: string } {
  const from = start.slice(0, 10)
  const until = finish.slice(0, 10)
  const end = finish.endsWith('T00:00:00') && until > from ? addDaysIso(until, -1) : until
  return { start: from, end: end < from ? from : end }
}

function actualDays(
  task: RawTask,
  start: string,
  end: string
): Pick<PlanTask, 'actualStart' | 'actualEnd' | 'progress'> {
  const progress = Math.min(100, Math.max(0, Math.round(task.percent)))
  const finished = task.actualFinish !== undefined || progress === 100
  const begun = finished || progress > 0 || task.actualStart !== undefined
  if (!begun) return { actualStart: null, actualEnd: null, progress: 0 }
  const actual = days(
    task.actualStart ?? start,
    task.actualFinish ?? (finished ? end : (task.actualStart ?? start))
  )
  return {
    actualStart: actual.start,
    actualEnd: finished ? actual.end : null,
    progress: finished ? 100 : progress
  }
}
