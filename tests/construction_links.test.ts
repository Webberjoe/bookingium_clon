// Branchenprofil (clone), construction edition: what a company, a customer, an e-mail address and
// a Beleg are linked to, what the calendar shows and which projects the start page lists.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import * as schema from '../src/main/db/schema'
import { setEdition } from '../src/main/edition/edition'
import { ensureConstructionTables } from '../src/main/construction/tables'
import { matchingReceipts, type NoteInput } from '../src/main/construction/project'
import {
  calendarItems,
  companyWork,
  mailOwners,
  notesOfCustomer,
  openReceipts,
  overview,
  projectData,
  saveCost,
  saveInvoice,
  saveNote,
  saveParty,
  saveTask
} from '../src/main/construction/ConstructionService'
import { EMPTY_GUEST, ensureRentalTables } from '../src/main/rental/stay'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { createJob } from '../src/main/rental/JobService'

setupTestDb()

const TODAY = '2041-05-10'
const MAIL = 'fenster@example.test'
let customer: number
let house: number
let hall: number
let windows: number
let windowCost: number

const note = (title: string, more: Partial<NoteInput>): number =>
  saveNote({
    id: null,
    projectId: null,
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
const party = (projectId: number, email: string): number =>
  saveParty({
    id: null,
    projectId,
    parentId: null,
    name: 'Fensterbau Test',
    role: 'Fenster',
    companyId: windows,
    phone: '',
    email
  })
const receipt = (reference: string, more: Partial<typeof schema.receipt.$inferInsert>): number =>
  getTestDb()
    .db.insert(schema.receipt)
    .values({
      category: 'incoming',
      file_name: 'beleg.pdf',
      file_path: 'beleg.pdf',
      file_size: 1,
      reference,
      amount_cents: 119_00,
      ...more
    } as never)
    .returning()
    .get().id

beforeAll(async () => {
  setEdition('construction')
  const { db, sqlite } = getTestDb()
  ensureRentalTables(sqlite)
  ensureConstructionTables(sqlite)
  customer = (await createGuest({ ...EMPTY_GUEST, name: 'Bauherr Test' })).id
  const project = async (name: string): Promise<number> =>
    (
      await createJob({
        name,
        date: '2041-04-01',
        endDate: '2041-12-31',
        startTime: '',
        endTime: '',
        customerId: customer,
        venueId: null,
        status: 'confirmed',
        notes: '',
        priceCents: null
      })
    ).id
  house = await project('Haus')
  hall = await project('Halle')
  windows = db.insert(schema.company).values({ name: 'Fensterbau Test' }).returning().get().id
  const partyId = party(house, MAIL)
  windowCost = saveCost({
    id: null,
    projectId: house,
    costGroup: 300,
    name: 'Fenster',
    phase: '',
    budgetCents: 500_00,
    contractCents: 400_00,
    changeCents: 0,
    billedCents: 0,
    settled: false,
    partyId
  })
})

describe('links between projects and contacts', () => {
  it('offers a Beleg to the cost line of its issuer until it is entered', () => {
    const byCompany = receipt('F-1', { supplier_company_id: windows })
    receipt('F-2', { supplier_name: 'fensterbau test ' })
    receipt('X-1', { supplier_name: 'Jemand Anderes' })
    const offered = (projectId: number): string[] =>
      matchingReceipts(openReceipts(), projectData(projectId))
        .map((match) => `${match.receipt.reference} ${match.cost.name}`)
        .sort()
    expect(offered(house)).toEqual(['F-1 Fenster', 'F-2 Fenster'])
    expect(offered(hall)).toEqual([])
    saveInvoice({
      id: null,
      costId: windowCost,
      day: TODAY,
      number: 'F-1',
      netCents: 100_00,
      receiptId: byCompany
    } as never)
    expect(offered(house)).toEqual(['F-2 Fenster'])
  })

  it("shows a company's projects, Belege and notes", () => {
    note('Direkt', { companyId: windows })
    note('Über das Projekt', { projectId: house, partyId: projectData(house).parties[0].id })
    note('Fremd', { projectId: hall })
    const work = companyWork(windows)
    expect(work.projects).toMatchObject([{ id: house, awardedCents: 400_00, billedCents: 100_00 }])
    expect(work.receipts.map((entry) => [entry.reference, entry.projectName]).sort()).toEqual([
      ['F-1', 'Haus'],
      ['F-2', null]
    ])
    expect(work.notes.map(({ title }) => title).sort()).toEqual(['Direkt', 'Über das Projekt'])
  })

  it("shows a customer's own notes and those of their projects", () => {
    note('Zahlt spät', { customerId: customer })
    expect(notesOfCustomer(customer).map(({ title }) => title)).toEqual(
      expect.arrayContaining(['Zahlt spät', 'Fremd', 'Über das Projekt'])
    )
    expect(notesOfCustomer(customer).map(({ title }) => title)).not.toContain('Direkt')
  })

  it('links mail to the project only while the address belongs to a single one', () => {
    expect(mailOwners(MAIL)).toEqual([
      { entityType: 'company', entityId: windows },
      { entityType: 'event', entityId: house }
    ])
    expect(mailOwners('fremd@example.test')).toEqual([])
    party(hall, MAIL)
    expect(mailOwners(MAIL)).toEqual([{ entityType: 'company', entityId: windows }])
  })
})

it('dates tasks and to-dos in the calendar, and drops a built project from the start page', () => {
  const work = {
    id: null,
    projectId: house,
    name: 'Fenster einbauen',
    phase: '',
    milestone: false,
    plannedStart: '2041-05-01',
    plannedEnd: '2041-05-08',
    actualStart: '2041-05-01',
    actualEnd: null,
    progress: 50,
    expectedStart: null,
    expectedEnd: null,
    predecessorIds: [],
    partyId: null
  }
  const id = saveTask(work)
  const todo = note('Abnahme', { projectId: house, todo: true, dueDate: '2041-05-12' })
  const shown = calendarItems('2041-05-05', '2041-05-20', TODAY)
  expect(shown.map(({ name, late }) => [name, late])).toEqual([
    ['Fenster einbauen', true],
    ['Abnahme', false]
  ])
  expect(calendarItems('2041-06-20', '2041-06-30', TODAY)).toEqual([])

  const running = (): number[] => overview(TODAY).map((project) => project.id)
  saveTask({ ...work, id, actualEnd: TODAY, progress: 100 })
  // Built, but there is still something to do
  expect(running()).toContain(house)
  getTestDb().sqlite.prepare('DELETE FROM build_note WHERE id = ?').run(todo)
  expect(running()).not.toContain(house)
  expect(running()).toContain(hall)
})
