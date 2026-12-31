// Branchenprofil (clone), construction edition: stores an MS Project plan (projectPlan.ts) in a
// project's schedule. Read again, it updates its tasks; nothing is ever deleted.

import { z } from 'zod'
import { getSqlite } from '../db'
import { listParties, listTasks, saveParty, writeTask } from './ConstructionService'
import { PlanTask } from './projectPlan'
import type { Task, TaskInput } from './project'

export const ImportPlanInput = z.object({
  projectId: z.number().int().positive(),
  tasks: z.array(PlanTask).min(1).max(20_000),
  /**
   * For tasks that are here already: keep their Soll and take the plan's dates as what is expected
   * now, or make the plan's dates the new Soll
   */
  keepPlanned: z.boolean(),
  /** Enter the plan's people who are not among the Beteiligte yet */
  addPeople: z.boolean()
})
export type ImportPlanInput = z.infer<typeof ImportPlanInput>
export type ImportPlanResult = {
  added: number
  updated: number
  /** New among the Beteiligte */
  people: number
  /** From an earlier reading, not in the plan any more; they stay */
  missing: number
}

/**
 * The stored task each task of the plan is, by its id there. Ids count from 1 in every plan, so
 * where most of the names behind them differ this is another plan and its tasks are new ones.
 */
function matchPlan(projectId: number, tasks: readonly PlanTask[]): Map<string, number> {
  const rows = getSqlite()
    .prepare(
      `SELECT id, import_key AS key, name FROM build_task
       WHERE project_id = ? AND import_key != '' ORDER BY id`
    )
    .all(projectId) as Array<{ id: number; key: string; name: string }>
  const byKey = new Map<string, typeof rows>()
  for (const row of rows) byKey.set(row.key, [...(byKey.get(row.key) ?? []), row])
  const found = new Map<string, number>()
  let known = 0
  let named = 0
  for (const { key, name } of tasks) {
    const candidates = byKey.get(key)
    if (!candidates) continue
    const same = candidates.find((row) => sameName(row.name, name))
    known += 1
    if (same) named += 1
    found.set(key, (same ?? candidates[0]).id)
  }
  return named * 2 >= known ? found : new Map()
}

function missingFrom(projectId: number, found: ReadonlyMap<string, number>): number {
  if (found.size === 0) return 0
  const { count } = getSqlite()
    .prepare("SELECT count(*) AS count FROM build_task WHERE project_id = ? AND import_key != ''")
    .get(projectId) as { count: number }
  return count - found.size
}

/** What importPlan would do, for the window to say before anything is stored */
export function previewPlan(projectId: number, tasks: readonly PlanTask[]): ImportPlanResult {
  const found = matchPlan(projectId, tasks)
  const parties = listParties(projectId)
  const names = new Set(tasks.flatMap(({ person }) => (person === null ? [] : [person])))
  return {
    added: tasks.length - found.size,
    updated: found.size,
    people: [...names].filter((name) => !parties.some((party) => sameName(party.name, name)))
      .length,
    missing: missingFrom(projectId, found)
  }
}

const sameName = (a: string, b: string): boolean =>
  a.trim().toLocaleLowerCase('de') === b.trim().toLocaleLowerCase('de')

type Dates = Pick<
  TaskInput,
  | 'plannedStart'
  | 'plannedEnd'
  | 'expectedStart'
  | 'expectedEnd'
  | 'actualStart'
  | 'actualEnd'
  | 'progress'
>

/** The plan's dates as Soll, expected and Ist, next to what is stored */
export function mergedDates(plan: PlanTask, stored: Task | undefined, keepPlanned: boolean): Dates {
  const planned =
    stored && keepPlanned
      ? { start: stored.plannedStart, end: stored.plannedEnd }
      : (plan.baseline ?? { start: plan.start, end: plan.end })
  // Progress entered on site is not taken back by an older plan
  const fromSite = stored !== undefined && stored.progress > plan.progress
  const { actualStart, actualEnd, progress } = fromSite ? stored : plan
  const moved = plan.start !== planned.start || plan.end !== planned.end
  const milestone = plan.milestone
  const expected = moved && actualEnd === null
  return {
    plannedStart: planned.start,
    plannedEnd: milestone ? planned.start : planned.end,
    expectedStart: expected && actualStart === null ? plan.start : null,
    expectedEnd: expected && (actualStart === null || plan.end >= actualStart) ? plan.end : null,
    actualStart: milestone ? actualEnd : actualStart,
    actualEnd,
    progress: milestone && actualEnd === null ? 0 : progress
  }
}

export function importPlan(input: ImportPlanInput): ImportPlanResult {
  const sqlite = getSqlite()
  return sqlite.transaction(() => {
    const { projectId, keepPlanned } = input
    const stored = new Map(listTasks(projectId).map((task) => [task.id, task]))
    const idOf = matchPlan(projectId, input.tasks)
    const missing = missingFrom(projectId, idOf)
    const fromPlan = new Set(
      sqlite
        .prepare("SELECT id FROM build_task WHERE project_id = ? AND import_key != ''")
        .pluck()
        .all(projectId) as number[]
    )
    const parties = listParties(projectId)
    // New people answer to the Bauleitung where there is exactly one
    const managers = parties.filter((party) => sameName(party.role, 'Bauleitung'))
    const result: ImportPlanResult = { added: 0, updated: 0, people: 0, missing }

    const partyOf = (name: string | null): number | null => {
      if (name === null) return null
      const known = parties.find((party) => sameName(party.name, name))
      if (known) return known.id
      if (!input.addPeople) return null
      const party = {
        projectId,
        parentId: managers.length === 1 ? managers[0].id : null,
        name,
        role: '',
        companyId: null,
        phone: '',
        email: ''
      }
      const id = saveParty({ id: null, ...party })
      parties.push({ ...party, id, companyName: null, companyPhone: '', companyEmail: '' })
      result.people += 1
      return id
    }

    const setKey = sqlite.prepare('UPDATE build_task SET import_key = ? WHERE id = ?')
    const ready = input.tasks.map((plan) => {
      const known = stored.get(idOf.get(plan.key) ?? 0)
      const values: Omit<TaskInput, 'id' | 'predecessorIds'> = {
        projectId,
        name: plan.name,
        phase: plan.phase,
        milestone: plan.milestone,
        ...mergedDates(plan, known, keepPlanned),
        partyId: known?.partyId ?? partyOf(plan.person)
      }
      // The links follow once every task has its id
      const id = writeTask({
        ...values,
        id: known?.id ?? null,
        predecessorIds: known?.predecessorIds ?? []
      })
      if (known) result.updated += 1
      else {
        setKey.run(plan.key, id)
        idOf.set(plan.key, id)
        result.added += 1
      }
      return { plan, id, values, known }
    })
    for (const { plan, id, values, known } of ready) {
      // Links to tasks entered here by hand stay; those among the plan's tasks are the plan's
      const own = (known?.predecessorIds ?? []).filter((before) => !fromPlan.has(before))
      const before = plan.before.map((key) => idOf.get(key)).filter((key) => key !== undefined)
      writeTask({ ...values, id, predecessorIds: [...new Set([...own, ...before])] })
    }
    return result
  })()
}
