import { injectable } from 'tsyringe'
import { eq } from 'drizzle-orm'
import { db } from '../db'
import { schema } from '../db/schema'
import { locate } from '../map/markers'
import { fetchShowWeather, WEATHER_DAYS, type ShowWeather } from '../weather/showWeather'
import { localIsoDate } from '../utils/localDate'

const addDays = (iso: string, days: number): string => {
  const [year, month, day] = iso.split('-').map(Number)
  return localIsoDate(new Date(year, month - 1, day + days))
}

/** The forecast for a show: only within the forecast range and for a club the map can place */
@injectable()
export class WeatherService {
  async forEvent(
    eventId: number,
    today: string = localIsoDate(),
    fetchImpl?: (url: string) => Promise<Response>
  ): Promise<ShowWeather | null> {
    const row = db
      .select({
        date: schema.deal_memo.date,
        street: schema.address.street,
        street_number: schema.address.street_number,
        zip_code: schema.address.zip_code,
        city: schema.address.city,
        country: schema.address.country,
        country_code: schema.address.country_code
      })
      .from(schema.deal_memo)
      .innerJoin(schema.venue, eq(schema.deal_memo.venue_id, schema.venue.id))
      .innerJoin(schema.address, eq(schema.venue.address_id, schema.address.id))
      .where(eq(schema.deal_memo.id, eventId))
      .get()
    if (!row?.date || row.date < today || row.date > addDays(today, WEATHER_DAYS)) return null
    const at = locate(row)
    return at ? fetchShowWeather(at, row.date, fetchImpl) : null
  }
}
