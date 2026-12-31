// Branchenprofil (clone), construction edition: reads and writes a project's people, schedule,
// costs and notes (tables.ts). Raw SQL like the rental services: the tables are the clone's own.

import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import {
  costSums,
  forecastTasks,
  isOpenTodo,
  isOverdue,
  subtree,
  taskProblem,
  type Cost,
  type CostInput,
  type Note,
  type NoteInput,
  type Party,
  type PartyInput,
  type ProjectData,
  type ProjectSummary,
  type Task,
  type TaskInput
} from './project'

type Table = 'build_party' | 'build_task' | 'build_cost' | 'build_note'
type Value = string | number | null

const badRequest = (message: string): TRPCError => new TRPCError({ code: 'BAD_REQUEST', message })

/** Inserts or updates one row; the column names come from this file only */
function save(table: Table, id: number | null, values: Record<string, Value>): number {
  const columns = Object.keys(values)
  if (id === null) {
    const { lastInsertRowid } = getSqlite()
      .prepare(
        `INSERT INTO ${table} (id, created_at, ${columns.join(', ')})
         VALUES (@id, @created_at, ${columns.map((column) => `@${column}`).join(', ')})`
      )
      .run({ ...values, id: nextRowId(), created_at: new Date().toISOString() })
    return Number(lastInsertRowid)
  }
  const { changes } = getSqlite()
    .prepare(
      `UPDATE ${table} SET ${columns.map((column) => `${column} = @${column}`).join(', ')}
       WHERE id = @id`
    )
    .run({ ...values, id })
  if (changes === 0) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Der Eintrag wurde inzwischen gelöscht.' })
  }
  return id
}

/** A link must stay inside the project; `IS` also matches the own company's chart (null) */
function checkLink(table: Table, id: number | null, projectId: number | null): void {
  if (id === null) return
  const found = getSqlite()
    .prepare(`SELECT 1 FROM ${table} WHERE id = ? AND project_id IS ?`)
    .get(id, projectId)
  if (!found) throw badRequest('Die Verknüpfung gehört nicht zu diesem Projekt.')
}

/** An entry keeps its project: what is linked to it would point across projects otherwise */
function checkOwner(table: Table, id: number | null, projectId: number | null): void {
  if (id !== null) checkLink(table, id, projectId)
}

// ---------- people ----------

export function listParties(projectId: number | null): Party[] {
  return getSqlite()
    .prepare(
      `SELECT p.id, p.project_id AS projectId, p.parent_id AS parentId, p.name, p.role,
         p.company_id AS companyId, c.name AS companyName, p.phone, p.email
       FROM build_party p LEFT JOIN company c ON c.id = p.company_id
       WHERE p.project_id IS ? ORDER BY p.created_at, p.id`
    )
    .all(projectId) as Party[]
}

export function saveParty(input: PartyInput): number {
  checkOwner('build_party', input.id, input.projectId)
  checkLink('build_party', input.parentId, input.projectId)
  if (
    input.id !== null &&
    input.parentId !== null &&
    subtree(listParties(input.projectId), input.id).has(input.parentId)
  ) {
    throw badRequest('Eine Stelle kann nicht sich selbst oder einer Stelle darunter unterstehen.')
  }
  return save('build_party', input.id, {
    project_id: input.projectId,
    parent_id: input.parentId,
    name: input.name,
    role: input.role,
    company_id: input.companyId,
    phone: input.phone,
    email: input.email
  })
}

/** Whoever is below moves up to the deleted one's place */
export function deleteParty(id: number): void {
  const sqlite = getSqlite()
  sqlite.transaction(() => {
    sqlite
      .prepare(
        `UPDATE build_party SET parent_id = (SELECT parent_id FROM build_party WHERE id = @id)
         WHERE parent_id = @id`
      )
      .run({ id })
    sqlite.prepare('DELETE FROM build_party WHERE id = ?').run(id)
  })()
}

// ---------- schedule ----------

export function listTasks(projectId: number): Task[] {
  const rows = getSqlite()
    .prepare(
      `SELECT id, project_id AS projectId, name, phase, milestone, planned_start AS plannedStart,
         planned_end AS plannedEnd, actual_start AS actualStart, actual_end AS actualEnd, progress,
         predecessor_id AS predecessorId, party_id AS partyId
       FROM build_task WHERE project_id = ? ORDER BY planned_start, planned_end, id`
    )
    .all(projectId) as Array<Omit<Task, 'milestone'> & { milestone: number }>
  return rows.map((row) => ({ ...row, milestone: row.milestone === 1 }))
}

export function saveTask(input: TaskInput): number {
  if (taskProblem(input)) throw badRequest('Die Termine passen nicht zusammen.')
  if (input.milestone && input.plannedStart !== input.plannedEnd) {
    throw badRequest('Ein Meilenstein hat nur einen Tag.')
  }
  checkOwner('build_task', input.id, input.projectId)
  checkLink('build_task', input.predecessorId, input.projectId)
  checkLink('build_party', input.partyId, input.projectId)
  if (input.id !== null && input.predecessorId !== null) {
    const waiting = listTasks(input.projectId).map((task) => ({
      id: task.id,
      parentId: task.predecessorId
    }))
    if (subtree(waiting, input.id).has(input.predecessorId)) {
      throw badRequest('Die Vorgänge würden im Kreis aufeinander warten.')
    }
  }
  return save('build_task', input.id, {
    project_id: input.projectId,
    name: input.name,
    phase: input.phase,
    milestone: input.milestone ? 1 : 0,
    planned_start: input.plannedStart,
    planned_end: input.plannedEnd,
    actual_start: input.actualStart,
    actual_end: input.actualEnd,
    progress: input.actualEnd !== null ? 100 : input.progress,
    predecessor_id: input.predecessorId,
    party_id: input.partyId
  })
}

export function deleteTask(id: number): void {
  getSqlite().prepare('DELETE FROM build_task WHERE id = ?').run(id)
}

// ---------- costs ----------

export function listCosts(projectId: number): Cost[] {
  const rows = getSqlite()
    .prepare(
      `SELECT id, project_id AS projectId, cost_group AS costGroup, name,
         budget_cents AS budgetCents, contract_cents AS contractCents,
         change_cents AS changeCents, billed_cents AS billedCents, settled, party_id AS partyId
       FROM build_cost WHERE project_id = ? ORDER BY cost_group, created_at, id`
    )
    .all(projectId) as Array<Omit<Cost, 'settled'> & { settled: number }>
  return rows.map((row) => ({ ...row, settled: row.settled === 1 }))
}

export function saveCost(input: CostInput): number {
  checkOwner('build_cost', input.id, input.projectId)
  checkLink('build_party', input.partyId, input.projectId)
  return save('build_cost', input.id, {
    project_id: input.projectId,
    cost_group: input.costGroup,
    name: input.name,
    budget_cents: input.budgetCents,
    contract_cents: input.contractCents,
    change_cents: input.changeCents,
    billed_cents: input.billedCents,
    settled: input.settled ? 1 : 0,
    party_id: input.partyId
  })
}

export function deleteCost(id: number): void {
  getSqlite().prepare('DELETE FROM build_cost WHERE id = ?').run(id)
}

// ---------- notes ----------

/** The notes of one project, or of all (without cancelled and archived projects) */
export function listNotes(projectId?: number): Note[] {
  const rows = getSqlite()
    .prepare(
      `SELECT n.id, n.project_id AS projectId, d.name AS projectName, n.day, n.kind, n.title,
         n.text, n.todo, n.due_date AS dueDate, n.done_at AS doneAt, n.task_id AS taskId,
         t.name AS taskName, n.cost_id AS costId, c.name AS costName, n.party_id AS partyId,
         p.name AS partyName
       FROM build_note n
       LEFT JOIN deal_memo d ON d.id = n.project_id
       LEFT JOIN build_task t ON t.id = n.task_id
       LEFT JOIN build_cost c ON c.id = n.cost_id
       LEFT JOIN build_party p ON p.id = n.party_id
       WHERE ${
         projectId === undefined
           ? "n.project_id IS NULL OR (d.status != 'cancelled' AND d.archived_at IS NULL)"
           : 'n.project_id = @projectId'
       }
       ORDER BY n.day DESC, n.created_at DESC, n.id DESC`
    )
    .all({ projectId: projectId ?? null }) as Array<Omit<Note, 'todo'> & { todo: number }>
  return rows.map((row) => ({ ...row, todo: row.todo === 1 }))
}

export function saveNote(input: NoteInput): number {
  checkLink('build_task', input.taskId, input.projectId)
  checkLink('build_cost', input.costId, input.projectId)
  checkLink('build_party', input.partyId, input.projectId)
  return save('build_note', input.id, {
    project_id: input.projectId,
    day: input.day,
    kind: input.kind,
    title: input.title,
    text: input.text,
    todo: input.todo ? 1 : 0,
    due_date: input.todo ? input.dueDate : null,
    // No longer a to-do: nothing to tick any more
    ...(input.todo ? {} : { done_at: null }),
    task_id: input.taskId,
    cost_id: input.costId,
    party_id: input.partyId
  })
}

export function setNoteDone(id: number, done: boolean): void {
  save('build_note', id, { done_at: done ? new Date().toISOString() : null })
}

export function deleteNote(id: number): void {
  getSqlite().prepare('DELETE FROM build_note WHERE id = ?').run(id)
}

// ---------- the whole project ----------

export function projectData(projectId: number): ProjectData {
  return {
    parties: listParties(projectId),
    tasks: listTasks(projectId),
    costs: listCosts(projectId),
    notes: listNotes(projectId)
  }
}

/** Every running project on one line: end, costs, to-dos */
export function overview(today: string): ProjectSummary[] {
  const projects = getSqlite()
    .prepare(
      `SELECT id, name FROM deal_memo
       WHERE status != 'cancelled' AND archived_at IS NULL ORDER BY date, id`
    )
    .all() as Array<{ id: number; name: string }>
  const latest = (days: string[]): string | null =>
    days.length === 0 ? null : days.reduce((a, b) => (a > b ? a : b))
  return projects.map(({ id, name }) => {
    const { tasks, costs, notes } = projectData(id)
    const { budgetCents, forecastCents } = costSums(costs)
    return {
      id,
      name,
      plannedEnd: latest(tasks.map((task) => task.plannedEnd)),
      end: latest([...forecastTasks(tasks, today).values()].map((task) => task.end)),
      budgetCents,
      forecastCents,
      openTodos: notes.filter(isOpenTodo).length,
      overdueTodos: notes.filter((note) => isOverdue(note, today)).length
    }
  })
}
