import { initTRPC, TRPCError } from '@trpc/server'
import { container } from 'tsyringe'
import { z } from 'zod'
import { WeatherService } from '../../services/WeatherService'

const t = initTRPC.create()
const service = container.resolve(WeatherService)

/** The weather forecast of a show day (Deutscher Wetterdienst via Bright Sky) */
export const weatherRouter = t.router({
  forEvent: t.procedure.input(z.number()).query(async ({ input }) => {
    try {
      return await service.forEvent(input)
    } catch (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: error instanceof Error ? error.message : 'Wetter nicht erreichbar'
      })
    }
  })
})
