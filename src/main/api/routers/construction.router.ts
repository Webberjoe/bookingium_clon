import { initTRPC } from '@trpc/server'
import { z } from 'zod'
import {
  deleteCost,
  deleteNote,
  deleteParty,
  deleteTask,
  listNotes,
  listParties,
  overview,
  projectData,
  saveCost,
  saveNote,
  saveParty,
  saveTask,
  setNoteDone
} from '../../construction/ConstructionService'
import { CostInput, NoteInput, PartyInput, TaskInput } from '../../construction/project'
import { localIsoDate } from '../../utils/localDate'

// Branchenprofil (clone): people, schedule, costs and notes of a building project
// (src/main/construction)

const t = initTRPC.create()
const Id = z.number().int().positive()

export const constructionRouter = t.router({
  /** Everything of one project, so each part can show what is linked to it */
  project: t.procedure.input(Id).query(({ input }) => projectData(input)),
  overview: t.procedure.query(() => overview(localIsoDate())),
  /** The own company's organisation chart */
  organisation: t.procedure.query(() => listParties(null)),
  /** The notes of all projects */
  notes: t.procedure.query(() => listNotes()),

  saveParty: t.procedure.input(PartyInput).mutation(({ input }) => saveParty(input)),
  deleteParty: t.procedure.input(Id).mutation(({ input }) => deleteParty(input)),
  saveTask: t.procedure.input(TaskInput).mutation(({ input }) => saveTask(input)),
  deleteTask: t.procedure.input(Id).mutation(({ input }) => deleteTask(input)),
  saveCost: t.procedure.input(CostInput).mutation(({ input }) => saveCost(input)),
  deleteCost: t.procedure.input(Id).mutation(({ input }) => deleteCost(input)),
  saveNote: t.procedure.input(NoteInput).mutation(({ input }) => saveNote(input)),
  setNoteDone: t.procedure
    .input(z.object({ id: Id, done: z.boolean() }))
    .mutation(({ input }) => setNoteDone(input.id, input.done)),
  deleteNote: t.procedure.input(Id).mutation(({ input }) => deleteNote(input))
})
