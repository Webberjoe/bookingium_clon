import { initTRPC } from '@trpc/server'
import { z } from 'zod'
import { RentalStayInput, RentalUnitInput } from '../../rental/stay'
import {
  conflictsOf,
  findConflicts,
  getStay,
  getUnit,
  listDepartures,
  markStay,
  quoteOf,
  saveStay,
  saveUnit,
  unitLimits
} from '../../rental/RentalStayService'

// Branchenprofil (clone): the stay of a booking and the price list of a unit in the rental
// edition (src/main/rental)

const t = initTRPC.create()
const Id = z.number().int().positive()

export const rentalRouter = t.router({
  /** The stay of a booking, null while none is stored */
  getStay: t.procedure.input(Id).query(({ input }) => getStay(input)),

  saveStay: t.procedure
    .input(z.object({ dealMemoId: Id, stay: RentalStayInput }))
    .mutation(({ input }) => saveStay(input.dealMemoId, input.stay)),

  /** Meldeschein filled in / blocked in the other channels: the day, or null to clear it */
  markStay: t.procedure
    .input(
      z.object({
        dealMemoId: Id,
        what: z.enum(['registered', 'blocked']),
        day: z.iso.date().nullable()
      })
    )
    .mutation(({ input }) => markStay(input.dealMemoId, input.what, input.day)),

  /** The price of a booking's stay by its unit's price list */
  quote: t.procedure.input(Id).query(({ input }) => quoteOf(input)),

  /** Every stored departure, for the calendar and the booking list */
  departures: t.procedure.query(() => listDepartures()),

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
    .query(({ input }) => findConflicts(input)),

  /** The unit's size and whether pets may come, for the warnings of the stay form */
  unitLimits: t.procedure.input(Id).query(({ input }) => unitLimits(input)),

  /** The price list of a unit (defaults while none is stored) */
  getUnit: t.procedure.input(Id).query(({ input }) => getUnit(input)),

  saveUnit: t.procedure
    .input(z.object({ venueId: Id, unit: RentalUnitInput }))
    .mutation(({ input }) => saveUnit(input.venueId, input.unit))
})
