import { Link } from '@tanstack/react-router'
import { AlertTriangle } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import { CHANNEL_LABELS, stayInputOf, stayLimitProblems, type StayFormValues } from './stayForm'
import { NightStrip } from './NightStrip'
import { nightsBetween, RentalChannel } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: departure, guests and channel of a booking, with the
 * nights and a warning when another booking of the same unit shares a night.
 */
export function StayFields({
  values,
  onChange,
  arrival,
  venueId,
  excludeId
}: {
  values: StayFormValues
  onChange: (values: StayFormValues) => void
  /** The booking's date (arrival), '' while not chosen */
  arrival: string
  venueId: number | null
  /** The booking itself, so it does not conflict with its own stored stay */
  excludeId?: number
}) {
  const set = <K extends keyof StayFormValues>(key: K, value: StayFormValues[K]) =>
    onChange({ ...values, [key]: value })
  const nights = arrival && values.departure ? nightsBetween(arrival, values.departure) : 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="stay-departure">{t('Abreise')}</Label>
          <Input
            id="stay-departure"
            type="date"
            min={arrival || undefined}
            value={values.departure}
            onChange={(event) => set('departure', event.target.value)}
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            {arrival
              ? nights > 0
                ? nights === 1
                  ? t('Anreise {{date}} · 1 Nacht', { date: formatShortDate(arrival) })
                  : t('Anreise {{date}} · {{count}} Nächte', {
                      date: formatShortDate(arrival),
                      count: nights
                    })
                : t('Anreise {{date}}', { date: formatShortDate(arrival) })
              : t('Erst das Datum der Anreise wählen.')}
          </p>
          {nights > 0 && <NightStrip arrival={arrival} departure={values.departure} />}
        </div>
        <div className="space-y-2">
          <Label htmlFor="stay-adults">{t('Erwachsene')}</Label>
          <Input
            id="stay-adults"
            inputMode="numeric"
            value={values.adults}
            onChange={(event) => set('adults', event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="stay-children">{t('Alter der Kinder')}</Label>
          <Input
            id="stay-children"
            placeholder={t('z. B. 4, 9')}
            value={values.children}
            onChange={(event) => set('children', event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="stay-pets">{t('Haustiere')}</Label>
          <Input
            id="stay-pets"
            inputMode="numeric"
            value={values.pets}
            onChange={(event) => set('pets', event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>{t('Kanal')}</Label>
          <Select
            value={values.channel}
            onValueChange={(value) => set('channel', RentalChannel.parse(value))}
          >
            <SelectTrigger aria-label={t('Kanal')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RentalChannel.options.map((channel) => (
                <SelectItem key={channel} value={channel}>
                  {CHANNEL_LABELS[channel]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="stay-ref">{t('Buchungsnummer')}</Label>
          <Input
            id="stay-ref"
            placeholder={t('Nummer im Kanal')}
            value={values.channelRef}
            onChange={(event) => set('channelRef', event.target.value)}
          />
        </div>
      </div>
      {venueId !== null && <LimitNotice venueId={venueId} values={values} arrival={arrival} />}
      {venueId !== null && arrival && nights > 0 && (
        <ConflictNotice
          venueId={venueId}
          arrival={arrival}
          departure={values.departure}
          excludeId={excludeId}
        />
      )}
    </div>
  )
}

/** Too many guests for the unit, or pets where none may come */
function LimitNotice({
  venueId,
  values,
  arrival
}: {
  venueId: number
  values: StayFormValues
  arrival: string
}) {
  const limits = trpcReact.rental.unitLimits.useQuery(venueId).data
  // Only once the guests are valid numbers; the form says what is wrong otherwise
  const result = stayInputOf({ ...values, departure: values.departure || '9999-12-31' }, arrival)
  if (!limits || 'error' in result) return null
  return <StayWarning problems={stayLimitProblems(result.stay, limits)} />
}

/** Amber notice with one line per problem; nothing without problems */
export function StayWarning({ problems }: { problems: string[] }) {
  if (problems.length === 0) return null
  return (
    <div
      role="alert"
      className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300"
    >
      {problems.map((problem) => (
        <p key={problem} className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {problem}
        </p>
      ))}
    </div>
  )
}

/** Bookings of the same unit that share a night with arrival..departure */
export function ConflictNotice({
  venueId,
  arrival,
  departure,
  excludeId
}: {
  venueId: number
  arrival: string
  departure: string
  excludeId?: number
}) {
  const conflicts = trpcReact.rental.findConflicts.useQuery({
    venueId,
    arrival,
    departure,
    excludeId
  }).data
  if (!conflicts || conflicts.length === 0) return null
  return (
    <div
      role="alert"
      className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm"
    >
      <p className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {t('Überschneidung mit einer anderen Buchung dieser Unterkunft')}
      </p>
      <ul className="space-y-0.5 pl-6">
        {conflicts.map((conflict) => (
          <li key={conflict.dealMemoId} className="tabular-nums">
            <Link
              to="/events/$eventId"
              params={{ eventId: String(conflict.dealMemoId) }}
              className="hover:underline"
            >
              {conflict.name}
            </Link>{' '}
            <span className="text-muted-foreground">
              {formatShortDate(conflict.arrival)} – {formatShortDate(conflict.departure)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
