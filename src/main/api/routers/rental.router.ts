import { initTRPC } from '@trpc/server'
import { z } from 'zod'
import { RentalStayInput } from '../../rental/stay'
import { conflictsOf, findConflicts, getStay, saveStay } from '../../rental/RentalStayService'

// Branchenprofil (clone): the stay of a booking in the rental edition (src/main/rental)

const t = initTRPC.create()
const Id = z.number().int().positive()

export const rentalRouter = t.router({
  /** The stay of a booking, null while none is stored */
  getStay: t.procedure.input(Id).query(({ input }) => getStay(input)),

  saveStay: t.procedure
    .input(z.object({ dealMemoId: Id, stay: RentalStayInput }))
    .mutation(({ input }) => saveStay(input.dealMemoId, input.stay)),

  /** Bookings of the same unit that share a night with a stored booking */
  conflictsOf: t.procedure.input(Id).query(({ input }) => conflictsOf(input)),

  /** Bookings of a unit that share a night with the given dates (before a booking exists) */
  findConflicts: t.procedure
    .input(
      z.object({
        venueId: Id,
        arrival: z.iso.date(),
        departure: z.iso.date(),
        excludeId: Id.optional()
      })
    )
    .query(({ input }) => findConflicts(input))
})
