import {
  Cloud,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  Wind
} from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import type { WeatherIcon } from '../../../../main/weather/showWeather'
import { t, uiLocale } from '../../../../main/i18n/translate'

const ICONS: Record<WeatherIcon, typeof Sun> = {
  thunderstorm: CloudLightning,
  hail: CloudHail,
  snow: CloudSnow,
  sleet: CloudSnow,
  rain: CloudRain,
  wind: Wind,
  fog: CloudFog,
  cloudy: Cloud,
  'partly-cloudy-day': CloudSun,
  'clear-day': Sun
}

/**
 * The forecast for the show day (12–23 h), shown from about nine days before; nothing without
 * a forecast or a club the map can place. Data: Deutscher Wetterdienst via Bright Sky.
 */
export function ShowWeatherLine({ eventId }: { eventId: number }) {
  const weather = trpcReact.weather.forEvent.useQuery(eventId, {
    staleTime: 60 * 60 * 1000,
    retry: false
  })
  const day = weather.data
  if (!day) return null
  const Icon = ICONS[day.icon]
  const parts = [
    t('{{min}}–{{max}} °C', { min: day.tempMin, max: day.tempMax }),
    day.rainChance !== null && t('Regen {{chance}} %', { chance: day.rainChance }),
    day.rainMm > 0 && t('{{mm}} mm', { mm: day.rainMm.toLocaleString(uiLocale()) }),
    day.gustMax !== null && day.gustMax >= 40 && t('Böen bis {{gust}} km/h', { gust: day.gustMax })
  ].filter(Boolean)
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm" aria-label={t('Wetter am Showtag')}>
      <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
      <span className="text-muted-foreground">
        {t('Wetter am {{date}}', { date: formatShortDate(day.date) })}
      </span>
      <span>{parts.join(' · ')}</span>
      <span className="text-xs text-muted-foreground">{t('Daten: Deutscher Wetterdienst')}</span>
    </p>
  )
}
