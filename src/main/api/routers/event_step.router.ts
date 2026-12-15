import { initTRPC, TRPCError } from '@trpc/server'
import { container } from 'tsyringe'
import { z } from 'zod'
import { EventStepService } from '../../services/EventStepService'
import {
  AddTourPaperInput,
  ListEventStepsInput,
  SetTourPaperDoneInput,
  SetEventStepInput,
  SetManyEventStepsInput
} from '../schemas/event_step.schema'

const t = initTRPC.create()
const service = container.resolve(EventStepService)

/** Steps of a show ticked as done outside the program ("extern erledigt") */
export const eventStepRouter = t.router({
  list: t.procedure.input(ListEventStepsInput).query(({ input }) => service.list(input.eventId)),

  set: t.procedure.input(SetEventStepInput).mutation(({ input }) => {
    try {
      return service.set(input)
    } catch (error) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Schritt konnte nicht gespeichert werden'
      })
    }
  }),

  setMany: t.procedure.input(SetManyEventStepsInput).mutation(({ input }) => {
    try {
      return service.setMany(input)
    } catch (error) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Schritte konnten nicht gespeichert werden'
      })
    }
  }),

  /** Papers of a tour abroad (A1, visa, carnet, work permit …) */
  tourPapers: t.procedure
    .input(z.object({ tour: z.string() }))
    .query(({ input }) => service.tourPapers(input.tour)),

  addTourPaper: t.procedure
    .input(AddTourPaperInput)
    .mutation(({ input }) => service.addTourPaper(input)),

  setTourPaperDone: t.procedure.input(SetTourPaperDoneInput).mutation(({ input }) => {
    try {
      return service.setTourPaperDone(input)
    } catch (error) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: error instanceof Error ? error.message : 'Papier nicht gefunden'
      })
    }
  }),

  deleteTourPaper: t.procedure
    .input(z.number())
    .mutation(({ input }) => service.deleteTourPaper(input))
})
