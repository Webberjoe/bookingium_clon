// The weather forecast for a show day, from Bright Sky (https://brightsky.dev): the Deutscher
// Wetterdienst's open MOSMIX forecast, free for any use. What is sent: the club's postcode
// coordinates and the date, nothing else. No Electron; fetch is passed in for tests.
import type { Coordinates } from '../map/postcodeLookup'

/** MOSMIX reaches about ten days ahead; further out there is no forecast */
export const WEATHER_DAYS = 9

/** Bright Sky's icons, worst first: the day's summary shows the worst hour */
const ICONS = [
  'thunderstorm',
  'hail',
  'snow',
  'sleet',
  'rain',
  'wind',
  'fog',
  'cloudy',
  'partly-cloudy-day',
  'clear-day'
] as const
export type WeatherIcon = (typeof ICONS)[number]

export type ShowWeather = {
  date: string
  icon: WeatherIcon
  tempMin: number
  tempMax: number
  /** highest chance of rain in an hour, in percent; null when the forecast has none */
  rainChance: number | null
  /** rain in millimetres over the hours */
  rainMm: number
  /** strongest gust in km/h; null when the forecast has none */
  gustMax: number | null
}

type Hour = {
  temperature: number | null
  precipitation: number | null
  precipitation_probability: number | null
  wind_gust_speed: number | null
  icon: string | null
}

/** The hours of the show day the summary covers: afternoon to midnight */
export function weatherUrl(at: Coordinates, date: string): string {
  const query = new URLSearchParams({
    lat: at.lat.toFixed(2),
    lon: at.lng.toFixed(2),
    date: `${date}T12:00`,
    last_date: `${date}T23:00`,
    tz: 'Europe/Berlin'
  })
  return `https://api.brightsky.dev/weather?${query}`
}

const dayIcon = (icon: string | null): WeatherIcon | null => {
  const day = (icon ?? '').replace('-night', '-day')
  return (ICONS as readonly string[]).includes(day) ? (day as WeatherIcon) : null
}

const values = (hours: Hour[], pick: (hour: Hour) => number | null): number[] =>
  hours.map(pick).filter((value): value is number => typeof value === 'number')

/** One line for the day; null when the forecast has no temperatures */
export function summarize(date: string, hours: Hour[]): ShowWeather | null {
  const temperatures = values(hours, (hour) => hour.temperature)
  if (temperatures.length === 0) return null
  const chances = values(hours, (hour) => hour.precipitation_probability)
  const gusts = values(hours, (hour) => hour.wind_gust_speed)
  const icons = hours.map((hour) => dayIcon(hour.icon)).filter((icon) => icon !== null)
  const worst = Math.min(...icons.map((icon) => ICONS.indexOf(icon)), ICONS.length - 1)
  return {
    date,
    icon: ICONS[worst],
    tempMin: Math.round(Math.min(...temperatures)),
    tempMax: Math.round(Math.max(...temperatures)),
    rainChance: chances.length ? Math.max(...chances) : null,
    rainMm:
      Math.round(values(hours, (hour) => hour.precipitation).reduce((a, b) => a + b, 0) * 10) / 10,
    gustMax: gusts.length ? Math.round(Math.max(...gusts)) : null
  }
}

/** The forecast for the show day; null when the service has none for that place and day */
export async function fetchShowWeather(
  at: Coordinates,
  date: string,
  fetchImpl: (url: string) => Promise<Response> = (url) => fetch(url)
): Promise<ShowWeather | null> {
  const response = await fetchImpl(weatherUrl(at, date))
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Wetterdienst antwortet mit ${response.status}`)
  const body = (await response.json()) as { weather?: Hour[] }
  return summarize(date, body.weather ?? [])
}
