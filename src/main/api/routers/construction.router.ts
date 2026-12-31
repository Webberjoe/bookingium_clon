import { initTRPC } from '@trpc/server'
import { z } from 'zod'
import {
  calendarItems,
  companyWork,
  deleteCost,
  deleteInvoice,
  deleteNote,
  deleteParty,
  deleteTask,
  listNotes,
  listParties,
  notesOfCustomer,
  openReceipts,
  overview,
  projectData,
  saveCost,
  saveInvoice,
  saveNote,
  saveParty,
  saveTask,
  setNoteDone,
  upcoming
} from '../../construction/ConstructionService'
import { importPlan, ImportPlanInput, previewPlan } from '../../construction/importPlan'
import {
  CostInput,
  InvoiceInput,
  NoteInput,
  PartyInput,
  TaskInput
} from '../../construction/project'
import { localIsoDate } from '../../utils/localDate'

// Branchenprofil (clone): people, schedule, costs and notes of a building project
// (src/main/construction)

const t = initTRPC.create()
const Id = z.number().int().positive()

export const constructionRouter = t.router({
  /** Everything of one project, so each part can show what is linked to it */
  project: t.procedure.input(Id).query(({ input }) => projectData(input)),
  overview: t.procedure.query(() => overview(localIsoDate())),
  /** What begins, ends or is due in the next two weeks */
  upcoming: t.procedure.query(() => upcoming(localIsoDate())),
  /** Schedule, milestones and to-dos for the calendar */
  calendar: t.procedure
    .input(z.object({ from: z.iso.date(), to: z.iso.date() }))
    .query(({ input }) => calendarItems(input.from, input.to, localIsoDate())),
  /** A company's projects, Belege and notes */
  companyWork: t.procedure.input(Id).query(({ input }) => companyWork(input)),
  notesOfCustomer: t.procedure.input(Id).query(({ input }) => notesOfCustomer(input)),
  /** The own company's organisation chart */
  organisation: t.procedure.query(() => listParties(null)),
  /** The notes of all projects */
  notes: t.procedure.query(() => listNotes()),

  saveParty: t.procedure.input(PartyInput).mutation(({ input }) => saveParty(input)),
  deleteParty: t.procedure.input(Id).mutation(({ input }) => deleteParty(input)),
  saveTask: t.procedure.input(TaskInput).mutation(({ input }) => saveTask(input)),
  deleteTask: t.procedure.input(Id).mutation(({ input }) => deleteTask(input)),
  /** What reading an MS Project plan would add and change */
  previewPlan: t.procedure
    .input(ImportPlanInput.pick({ projectId: true, tasks: true }))
    .mutation(({ input }) => previewPlan(input.projectId, input.tasks)),
  importPlan: t.procedure.input(ImportPlanInput).mutation(({ input }) => importPlan(input)),
  saveCost: t.procedure.input(CostInput).mutation(({ input }) => saveCost(input)),
  deleteCost: t.procedure.input(Id).mutation(({ input }) => deleteCost(input)),
  openReceipts: t.procedure.query(() => openReceipts()),
  saveInvoice: t.procedure.input(InvoiceInput).mutation(({ input }) => saveInvoice(input)),
  deleteInvoice: t.procedure.input(Id).mutation(({ input }) => deleteInvoice(input)),
  saveNote: t.procedure.input(NoteInput).mutation(({ input }) => saveNote(input)),
  setNoteDone: t.procedure
    .input(z.object({ id: Id, done: z.boolean() }))
    .mutation(({ input }) => setNoteDone(input.id, input.done)),
  deleteNote: t.procedure.input(Id).mutation(({ input }) => deleteNote(input))
})
