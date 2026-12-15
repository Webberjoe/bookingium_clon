// The forecast line of a show day: summary of the hours, the request, and when it is asked.
import 'reflect-metadata'
import { describe, expect, it } from 'vitest'
import { container } from 'tsyringe'
import { db } from '../src/main/db/index'
import { schema } from '../src/main/db/schema'
import { WeatherService } from '../src/main/services/WeatherService'
import { fetchShowWeather, summarize, weatherUrl } from '../src/main/weather/showWeather'
import { setupTestDb } from './helpers/setup'

setupTestDb()

const hour = (values: Record<string, unknown>) => ({
  temperature: 15,
  precipitation: 0,
  precipitation_probability: 10,
  wind_gust_speed: 20,
  icon: 'clear-day',
  ...values
})

describe('show weather', () => {
  it('sums up the day with its worst hour', () => {
    expect(
      summarize('2027-06-12', [
        hour({ temperature: 21.6, icon: 'partly-cloudy-day' }),
        hour({
          temperature: 13.2,
          precipitation: 1.25,
          precipitation_probability: 70,
          icon: 'rain'
        }),
        hour({ temperature: 12.4, precipitation: 0.5, wind_gust_speed: 55.4, icon: 'clear-night' })
      ])
    ).toEqual({
      date: '2027-06-12',
      icon: 'rain',
      tempMin: 12,
      tempMax: 22,
      rainChance: 70,
      rainMm: 1.8,
      gustMax: 55
    })
    expect(summarize('2027-06-12', [])).toBeNull()
    expect(
      summarize('2027-06-12', [
        hour({ precipitation_probability: null, wind_gust_speed: null, icon: null })
      ])
    ).toMatchObject({ icon: 'clear-day', rainChance: null, gustMax: null })
  })

  it('asks for the afternoon to midnight at the rounded place', async () => {
    const url = weatherUrl({ lat: 48.1351, lng: 11.582 }, '2027-06-12')
    expect(url).toBe(
      'https://api.brightsky.dev/weather?lat=48.14&lon=11.58&date=2027-06-12T12%3A00&last_date=2027-06-12T23%3A00&tz=Europe%2FBerlin'
    )
    const answer = (status: number, body: unknown) => async () =>
      new Response(JSON.stringify(body), { status })
    expect(await fetchShowWeather({ lat: 48, lng: 11 }, '2027-06-12', answer(404, {}))).toBeNull()
    await expect(
      fetchShowWeather({ lat: 48, lng: 11 }, '2027-06-12', answer(500, {}))
    ).rejects.toThrow('500')
    expect(
      await fetchShowWeather(
        { lat: 48, lng: 11 },
        '2027-06-12',
        answer(200, { weather: [hour({})] })
      )
    ).toMatchObject({ tempMax: 15 })
  })

  it('asks only for a show within nine days at a club the map can place', async () => {
    const company = db.insert(schema.company).values({ name: 'Wetter GbR' }).returning().get()
    const band = db
      .insert(schema.band)
      .values({ name: 'Wetterband', company_id: company.id })
      .returning()
      .get()
    const show = (zip: string, date: string) => {
      const address = db.insert(schema.address).values({ zip_code: zip }).returning().get()
      const venue = db
        .insert(schema.venue)
        .values({ name: `Open Air ${zip}`, address_id: address.id })
        .returning()
        .get()
      return db
        .insert(schema.deal_memo)
        .values({ name: 'Open Air', band_id: band.id, venue_id: venue.id, date })
        .returning()
        .get().id
    }
    const asked: string[] = []
    const fetchImpl = async (url: string) => {
      asked.push(url)
      return new Response(JSON.stringify({ weather: [hour({})] }))
    }
    const weather = (id: number) =>
      container.resolve(WeatherService).forEvent(id, '2027-06-05', fetchImpl)

    expect(await weather(show('80331', '2027-06-12'))).toMatchObject({ date: '2027-06-12' })
    expect(asked).toHaveLength(1)
    expect(await weather(show('80331', '2027-06-20'))).toBeNull()
    expect(await weather(show('80331', '2027-06-01'))).toBeNull()
    expect(await weather(show('', '2027-06-12'))).toBeNull()
    expect(asked).toHaveLength(1)
  })
})
