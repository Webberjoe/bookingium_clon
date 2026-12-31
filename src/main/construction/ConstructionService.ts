// Branchenprofil (clone), construction edition: reads and writes a project's people, schedule,
// costs and notes (tables.ts). Raw SQL like the rental services: the tables are the clone's own.

import { TRPCError } from '@trpc/server'
import { getSqlite } from '../db'
import { addDaysIso } from '../rental/stay'
import { nextRowId } from '../sync/ids'
import {
  costSums,
  type CalendarItem,
  type CompanyWork,
  forecastTasks,
  isOpenTodo,
  isOverdue,
  subtree,
  taskProblem,
  type BuildInvoice,
  type Cost,
  type CostInput,
  type InvoiceInput,
  type Note,
  type NoteInput,
  type Party,
  type PartyInput,
  type ProjectData,
  type ProjectSummary,
  type ReceiptChoice,
  type Task,
  type TaskInput,
  type Upcoming
} from './project'

type Table = 'build_party' | 'build_task' | 'build_cost' | 'build_note' | 'build_invoice'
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
         p.company_id AS companyId, c.name AS companyName, p.phone, p.email,
         coalesce(nullif(k.phone, ''), k.mobile_phone, '') AS companyPhone,
         coalesce(k.email, '') AS companyEmail
       FROM build_party p LEFT JOIN company c ON c.id = p.company_id
       LEFT JOIN contact k ON k.id = c.contact_id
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
         expected_start AS expectedStart, expected_end AS expectedEnd,
         predecessor_id AS firstBefore, party_id AS partyId
       FROM build_task WHERE project_id = ? ORDER BY planned_start, planned_end, id`
    )
    .all(projectId) as Array<
    Omit<Task, 'milestone' | 'predecessorIds'> & { milestone: number; firstBefore: number | null }
  >
  const before = new Map<number, Set<number>>()
  // 2026.12.12 kept a single one in predecessor_id
  for (const { id, firstBefore } of rows) {
    before.set(id, new Set(firstBefore === null ? [] : [firstBefore]))
  }
  const links = getSqlite()
    .prepare(
      `SELECT l.task_id AS taskId, l.before_id AS beforeId
       FROM build_task_link l JOIN build_task t ON t.id = l.task_id
       WHERE t.project_id = ? ORDER BY l.id`
    )
    .all(projectId) as Array<{ taskId: number; beforeId: number }>
  for (const { taskId, beforeId } of links) before.get(taskId)?.add(beforeId)
  return rows.map((row) => {
    const task = {
      ...row,
      milestone: row.milestone === 1,
      predecessorIds: [...before.get(row.id)!],
      firstBefore: undefined
    }
    delete task.firstBefore
    return task
  })
}

/** Only what changed is written, so two computers' links merge */
function setPredecessors(taskId: number, wanted: readonly number[]): void {
  const sqlite = getSqlite()
  const stored = sqlite
    .prepare('SELECT id, before_id AS beforeId FROM build_task_link WHERE task_id = ?')
    .all(taskId) as Array<{ id: number; beforeId: number }>
  for (const { id, beforeId } of stored) {
    if (!wanted.includes(beforeId)) {
      sqlite.prepare('DELETE FROM build_task_link WHERE id = ?').run(id)
    }
  }
  const insert = sqlite.prepare(
    'INSERT INTO build_task_link (id, task_id, before_id, created_at) VALUES (?, ?, ?, ?)'
  )
  for (const beforeId of new Set(wanted)) {
    if (!stored.some((link) => link.beforeId === beforeId)) {
      insert.run(nextRowId(), taskId, beforeId, new Date().toISOString())
    }
  }
}

/** Everything that waits for a task, itself included */
export function waitingFor(tasks: readonly Task[], id: number): Set<number> {
  const found = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const task of tasks) {
      if (!found.has(task.id) && task.predecessorIds.some((before) => found.has(before))) {
        found.add(task.id)
        grew = true
      }
    }
  }
  return found
}

export function saveTask(input: TaskInput): number {
  if (input.milestone && input.plannedStart !== input.plannedEnd) {
    throw badRequest('Ein Meilenstein hat nur einen Tag.')
  }
  checkOwner('build_task', input.id, input.projectId)
  for (const before of input.predecessorIds) checkLink('build_task', before, input.projectId)
  checkLink('build_party', input.partyId, input.projectId)
  if (input.id !== null && input.predecessorIds.length > 0) {
    const waiting = waitingFor(listTasks(input.projectId), input.id)
    if (input.predecessorIds.some((before) => waiting.has(before))) {
      throw badRequest('Die Vorgänge würden im Kreis aufeinander warten.')
    }
  }
  return getSqlite().transaction(() => writeTask(input))()
}

/** Writes a task whose links the caller has checked (saveTask, importPlan) */
export function writeTask(input: TaskInput): number {
  if (taskProblem(input)) throw badRequest('Die Termine passen nicht zusammen.')
  const id = save('build_task', input.id, taskValues(input))
  setPredecessors(id, input.predecessorIds)
  return id
}

function taskValues(input: Omit<TaskInput, 'id' | 'predecessorIds'>): Record<string, Value> {
  return {
    project_id: input.projectId,
    name: input.name,
    phase: input.phase,
    milestone: input.milestone ? 1 : 0,
    planned_start: input.plannedStart,
    planned_end: input.plannedEnd,
    actual_start: input.actualStart,
    actual_end: input.actualEnd,
    progress: input.actualEnd !== null ? 100 : input.progress,
    // Over: nothing is expected any more
    expected_start: input.actualStart !== null ? null : input.expectedStart,
    expected_end: input.actualEnd !== null ? null : input.expectedEnd,
    // Kept in build_task_link after 2026.12.12
    predecessor_id: null,
    party_id: input.partyId
  }
}

export function deleteTask(id: number): void {
  getSqlite().prepare('DELETE FROM build_task WHERE id = ?').run(id)
}

// ---------- costs ----------

export function listCosts(projectId: number): Cost[] {
  const rows = getSqlite()
    .prepare(
      `SELECT id, project_id AS projectId, cost_group AS costGroup, name, phase,
         (SELECT coalesce(sum(i.net_cents), 0) FROM build_invoice i
          WHERE i.cost_id = build_cost.id) AS invoicedCents,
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
    phase: input.phase,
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

// ---------- invoices ----------

export function listInvoices(projectId: number): BuildInvoice[] {
  return getSqlite()
    .prepare(
      `SELECT i.id, i.cost_id AS costId, i.receipt_id AS receiptId, i.day, i.number,
         i.net_cents AS netCents, r.file_name AS receiptName
       FROM build_invoice i JOIN build_cost c ON c.id = i.cost_id
       LEFT JOIN receipt r ON r.id = i.receipt_id
       WHERE c.project_id = ? ORDER BY i.day, i.id`
    )
    .all(projectId) as BuildInvoice[]
}

export function saveInvoice(input: InvoiceInput): number {
  if (
    input.receiptId !== null &&
    getSqlite()
      .prepare('SELECT 1 FROM build_invoice WHERE receipt_id = ? AND id IS NOT ?')
      .get(input.receiptId, input.id)
  ) {
    throw badRequest('Dieser Beleg ist schon bei einer Kostenposition eingetragen.')
  }
  return save('build_invoice', input.id, {
    cost_id: input.costId,
    receipt_id: input.receiptId,
    day: input.day,
    number: input.number,
    net_cents: input.netCents
  })
}

export function deleteInvoice(id: number): void {
  getSqlite().prepare('DELETE FROM build_invoice WHERE id = ?').run(id)
}

/** Belege not entered with a cost line yet, newest first */
// shortcut: the newest 200; add a search once someone has more unentered ones
export function openReceipts(): ReceiptChoice[] {
  return getSqlite()
    .prepare(
      `SELECT r.id, r.receipt_date AS day, coalesce(c.name, r.supplier_name) AS supplier,
         r.supplier_company_id AS supplierCompanyId,
         r.reference, r.amount_cents AS grossCents
       FROM receipt r LEFT JOIN company c ON c.id = r.supplier_company_id
       WHERE r.category = 'incoming' AND r.trip_id IS NULL
         AND NOT EXISTS (SELECT 1 FROM build_invoice i WHERE i.receipt_id = r.id)
       ORDER BY coalesce(r.receipt_date, r.created_at) DESC, r.id DESC LIMIT 200`
    )
    .all() as ReceiptChoice[]
}

// ---------- notes ----------

/** The notes of one project, of all (without cancelled and archived projects), or about someone */
export function listNotes(projectId?: number): Note[] {
  return projectId === undefined
    ? readNotes("n.project_id IS NULL OR (d.status != 'cancelled' AND d.archived_at IS NULL)")
    : readNotes('n.project_id = @id', projectId)
}

/** Notes about a company, itself or its place in a project */
export const notesOfCompany = (id: number): Note[] =>
  readNotes('n.company_id = @id OR p.company_id = @id', id)

/** Notes about a customer and those of their projects */
export const notesOfCustomer = (id: number): Note[] =>
  readNotes('n.customer_id = @id OR d.band_id = @id', id)

/** `where` comes from this file only */
function readNotes(where: string, id: number | null = null): Note[] {
  const rows = getSqlite()
    .prepare(
      `SELECT n.id, n.project_id AS projectId, d.name AS projectName, n.day, n.kind, n.title,
         n.text, n.todo, n.due_date AS dueDate, n.done_at AS doneAt, n.task_id AS taskId,
         t.name AS taskName, n.cost_id AS costId, c.name AS costName, n.party_id AS partyId,
         p.name AS partyName, n.company_id AS companyId, f.name AS companyName,
         n.customer_id AS customerId, b.name AS customerName
       FROM build_note n
       LEFT JOIN deal_memo d ON d.id = n.project_id
       LEFT JOIN build_task t ON t.id = n.task_id
       LEFT JOIN build_cost c ON c.id = n.cost_id
       LEFT JOIN build_party p ON p.id = n.party_id
       LEFT JOIN company f ON f.id = n.company_id
       LEFT JOIN band b ON b.id = n.customer_id
       WHERE ${where}
       ORDER BY n.day DESC, n.created_at DESC, n.id DESC`
    )
    .all({ id }) as Array<Omit<Note, 'todo'> & { todo: number }>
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
    party_id: input.partyId,
    company_id: input.companyId,
    customer_id: input.customerId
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
    invoices: listInvoices(projectId),
    notes: listNotes(projectId)
  }
}

/** Neither cancelled nor archived */
function runningProjects(): Array<{ id: number; name: string }> {
  return getSqlite()
    .prepare(
      `SELECT id, name FROM deal_memo
       WHERE status != 'cancelled' AND archived_at IS NULL ORDER BY date, id`
    )
    .all() as Array<{ id: number; name: string }>
}

const UPCOMING_DAYS = 14

/** What begins, ends or is due in the next two weeks, over all projects */
export function upcoming(today: string): Upcoming[] {
  const until = addDaysIso(today, UPCOMING_DAYS)
  const soon = (day: string): boolean => day >= today && day <= until
  const items: Upcoming[] = []
  for (const project of runningProjects()) {
    const tasks = listTasks(project.id)
    const parties = new Map(listParties(project.id).map((party) => [party.id, party.name]))
    const forecasts = forecastTasks(tasks, today)
    for (const task of tasks) {
      const { start, end, state, delay } = forecasts.get(task.id)!
      const add = (kind: Upcoming['kind'], day: string): void =>
        void items.push({
          key: `${kind}-${task.id}`,
          day,
          kind,
          name: task.name,
          projectId: project.id,
          projectName: project.name,
          partyName: task.partyId === null ? null : (parties.get(task.partyId) ?? null),
          late: delay > 0
        })
      if (state === 'done') continue
      if (task.milestone) {
        if (soon(end)) add('milestone', end)
        continue
      }
      if (state === 'planned' && soon(start)) add('start', start)
      if (soon(end)) add('end', end)
    }
  }
  for (const note of listNotes()) {
    if (!isOpenTodo(note) || note.dueDate === null || !soon(note.dueDate)) continue
    items.push({
      key: `todo-${note.id}`,
      day: note.dueDate,
      kind: 'todo',
      name: note.title,
      projectId: note.projectId,
      projectName: note.projectName,
      partyName: note.partyName,
      late: false
    })
  }
  return items.sort((a, b) => a.day.localeCompare(b.day))
}

/** Schedule, milestones and to-dos with a date within `from`..`to`, over all running projects */
export function calendarItems(from: string, to: string, today: string): CalendarItem[] {
  const items: CalendarItem[] = []
  const add = (item: CalendarItem): void => {
    if (item.start <= to && item.end >= from) items.push(item)
  }
  for (const project of runningProjects()) {
    const tasks = listTasks(project.id)
    const forecasts = forecastTasks(tasks, today)
    for (const task of tasks) {
      const { start, end, state, delay } = forecasts.get(task.id)!
      add({
        key: `task-${task.id}`,
        kind: task.milestone ? 'milestone' : 'task',
        name: task.name,
        start: task.milestone ? end : start,
        end,
        projectId: project.id,
        projectName: project.name,
        done: state === 'done',
        late: state !== 'done' && delay > 0
      })
    }
  }
  for (const note of listNotes()) {
    if (!note.todo || note.dueDate === null) continue
    add({
      key: `note-${note.id}`,
      kind: 'todo',
      name: note.title,
      start: note.dueDate,
      end: note.dueDate,
      projectId: note.projectId,
      projectName: note.projectName,
      done: note.doneAt !== null,
      late: isOverdue(note, today)
    })
  }
  return items
}

// ---------- someone's part in the projects ----------

export function companyWork(companyId: number): CompanyWork {
  const sqlite = getSqlite()
  const parties = sqlite
    .prepare(
      `SELECT p.id AS partyId, d.id, d.name, p.role
       FROM build_party p JOIN deal_memo d ON d.id = p.project_id
       WHERE p.company_id = ? AND d.status != 'cancelled' ORDER BY d.date DESC, d.id, p.id`
    )
    .all(companyId) as Array<{ partyId: number; id: number; name: string; role: string }>
  const receipts = sqlite
    .prepare(
      `SELECT r.id, r.receipt_date AS day, r.reference, r.amount_cents AS grossCents,
         d.id AS projectId, d.name AS projectName
       FROM receipt r JOIN company f ON f.id = @companyId
       LEFT JOIN build_invoice i ON i.receipt_id = r.id
       LEFT JOIN build_cost c ON c.id = i.cost_id
       LEFT JOIN deal_memo d ON d.id = c.project_id
       WHERE r.category = 'incoming' AND (r.supplier_company_id = @companyId
         OR (r.supplier_company_id IS NULL
             AND lower(trim(r.supplier_name)) = lower(trim(f.name))))
       ORDER BY coalesce(r.receipt_date, r.created_at) DESC, r.id DESC LIMIT 200`
    )
    .all({ companyId }) as CompanyWork['receipts']
  return {
    projects: parties.map(({ partyId, id, name, role }) => {
      const { awardedCents, billedCents } = costSums(
        listCosts(id).filter((cost) => cost.partyId === partyId)
      )
      return { id, name, role, awardedCents, billedCents }
    }),
    receipts,
    notes: notesOfCompany(companyId)
  }
}

/**
 * Whom an e-mail address belongs to in the projects: the companies involved, the customers and the
 * running project, as long as it is a single one - with several, only a person can tell which.
 */
// shortcut: older mail of the address goes to its only project too; compare the mail's date with the project's once that bothers
export function mailOwners(
  address: string
): Array<{ entityType: 'company' | 'band' | 'event'; entityId: number }> {
  const sqlite = getSqlite()
  const parties = sqlite
    .prepare(
      `SELECT p.company_id AS companyId, d.id AS projectId
       FROM build_party p LEFT JOIN company c ON c.id = p.company_id
       LEFT JOIN contact k ON k.id = c.contact_id
       LEFT JOIN deal_memo d
         ON d.id = p.project_id AND d.status != 'cancelled' AND d.archived_at IS NULL
       WHERE lower(trim(p.email)) = @address OR lower(trim(k.email)) = @address
         OR EXISTS (SELECT 1 FROM contact_email e
                    WHERE e.contact_id = k.id AND lower(trim(e.email)) = @address)`
    )
    .all({ address }) as Array<{ companyId: number | null; projectId: number | null }>
  const customers = sqlite
    .prepare(
      `SELECT b.id AS bandId, d.id AS projectId
       FROM band b JOIN company c ON c.id = b.company_id JOIN contact k ON k.id = c.contact_id
       LEFT JOIN deal_memo d
         ON d.band_id = b.id AND d.status != 'cancelled' AND d.archived_at IS NULL
       WHERE lower(trim(k.email)) = @address
         OR EXISTS (SELECT 1 FROM contact_email e
                    WHERE e.contact_id = k.id AND lower(trim(e.email)) = @address)`
    )
    .all({ address }) as Array<{ bandId: number; projectId: number | null }>
  const known = (ids: Array<number | null>): number[] => [
    ...new Set(ids.filter((id): id is number => id !== null))
  ]
  const projects = known([...parties, ...customers].map((row) => row.projectId))
  return [
    ...known(parties.map((row) => row.companyId)).map((entityId) => ({
      entityType: 'company' as const,
      entityId
    })),
    ...known(customers.map((row) => row.bandId)).map((entityId) => ({
      entityType: 'band' as const,
      entityId
    })),
    ...(projects.length === 1 ? [{ entityType: 'event' as const, entityId: projects[0] }] : [])
  ]
}

/** What `mailOwners` reads of the people involved; a change means mail has to be linked again */
export function mailOwnerKeys(): string[] {
  return (
    getSqlite()
      .prepare(
        `SELECT lower(trim(email)) || '|' || coalesce(company_id, '') || '|' ||
           coalesce(project_id, '') AS key
         FROM build_party WHERE email != '' OR company_id IS NOT NULL`
      )
      .all() as Array<{ key: string }>
  ).map(({ key }) => key)
}

/** Every running project on one line: end, costs, to-dos. Built and nothing left to do: not here */
export function overview(today: string): ProjectSummary[] {
  const latest = (days: string[]): string | null =>
    days.length === 0 ? null : days.reduce((a, b) => (a > b ? a : b))
  return runningProjects().flatMap(({ id, name }) => {
    const { tasks, costs, notes } = projectData(id)
    const built = tasks.length > 0 && tasks.every((task) => task.actualEnd !== null)
    if (built && !notes.some(isOpenTodo)) return []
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
