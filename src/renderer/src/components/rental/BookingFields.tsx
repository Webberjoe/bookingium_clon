import { Link } from '@tanstack/react-router'
import { Minus, Plus } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { ConflictNotice, StayWarning } from './StayNotices'
import { NightStrip } from './NightStrip'
import { CHANNEL_LABELS, stayLimitProblems } from './stayForm'
import { bookingInputOf, type BookingFormValues } from './bookingForm'
import { unitSummary } from './unitDetails'
import { useUnitColor } from './unitColor'
import { nightsBetween, RentalChannel } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

/** A count with - and + buttons, easier than typing for the few people of a stay */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 20,
  id
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  id: string
}) {
  return (
    <div className="space-y-1.5">
      <Label id={`${id}-label`}>{label}</Label>
      <div className="flex items-center gap-2" role="group" aria-labelledby={`${id}-label`}>
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label={t('{{label}}: weniger', { label })}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-8 text-center text-lg tabular-nums" aria-live="polite">
          {value}
        </span>
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label={t('{{label}}: mehr', { label })}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

/** Big toggle buttons: one choice, all options visible at once */
export function ChoiceButtons<T extends string | number>({
  options,
  value,
  onChange,
  label
}: {
  /** hint: a second, smaller line under the label */
  options: Array<{ value: T; label: string; hint?: string; color?: string }>
  value: T | null
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-md border px-3 py-2 text-left text-sm transition-colors',
            option.value === value
              ? 'border-primary bg-primary text-primary-foreground'
              : 'bg-background hover:bg-muted'
          )}
        >
          <span className="flex items-center gap-2">
            {option.color && (
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-background"
                style={{ backgroundColor: option.color }}
              />
            )}
            {option.label}
          </span>
          {option.hint && (
            <span
              className={cn(
                'block text-xs',
                option.value === value ? 'text-primary-foreground/80' : 'text-muted-foreground'
              )}
            >
              {option.hint}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/**
 * Branchenprofil (clone), rental edition: unit, arrival and departure, guests and channel of a
 * booking, with the nights, the unit's limits and the overlap with other bookings shown at once.
 */
export function BookingFields({
  values,
  onChange,
  excludeId
}: {
  values: BookingFormValues
  onChange: (values: BookingFormValues) => void
  /** The booking itself, so it does not overlap with its own stored stay */
  excludeId?: number
}) {
  const units = trpcReact.rental.units.useQuery()
  const colorOf = useUnitColor()
  const set = <K extends keyof BookingFormValues>(key: K, value: BookingFormValues[K]) =>
    onChange({ ...values, [key]: value })
  const nights =
    values.arrival && values.departure ? nightsBetween(values.arrival, values.departure) : 0
  const limits = trpcReact.rental.unitLimits.useQuery(values.venueId ?? 0, {
    enabled: values.venueId !== null
  }).data
  const result = bookingInputOf(values)

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <Label>{t('Unterkunft')}</Label>
        {units.data && units.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('Noch keine Unterkunft angelegt.')}{' '}
            <Link to="/clubs" className="text-primary underline">
              {t('Unterkunft anlegen')}
            </Link>
          </p>
        ) : (
          <ChoiceButtons
            label={t('Unterkunft')}
            options={(units.data ?? []).map((unit) => ({
              value: unit.id,
              label: unit.name,
              hint: unitSummary(unit.details) || undefined,
              color: colorOf(unit.id)
            }))}
            value={values.venueId}
            onChange={(id) => set('venueId', id)}
          />
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="booking-arrival">{t('Anreise')}</Label>
          <Input
            id="booking-arrival"
            type="date"
            value={values.arrival}
            onChange={(event) => {
              const arrival = event.target.value
              // A departure before the new arrival would be wrong: move it along
              onChange({
                ...values,
                arrival,
                departure: values.departure && values.departure > arrival ? values.departure : ''
              })
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="booking-departure">{t('Abreise')}</Label>
          <Input
            id="booking-departure"
            type="date"
            min={values.arrival || undefined}
            value={values.departure}
            onChange={(event) => set('departure', event.target.value)}
          />
        </div>
        {nights > 0 && (
          <div className="col-span-2 space-y-1">
            <p className="text-sm tabular-nums text-muted-foreground">
              {nights === 1 ? t('1 Nacht') : t('{{count}} Nächte', { count: nights })}
            </p>
            <NightStrip arrival={values.arrival} departure={values.departure} />
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap gap-6">
          <Stepper
            id="booking-adults"
            label={t('Erwachsene')}
            value={values.adults}
            onChange={(adults) => set('adults', adults)}
            max={50}
          />
          <Stepper
            id="booking-children"
            label={t('Kinder')}
            value={values.childAges.length}
            onChange={(count) =>
              set(
                'childAges',
                count > values.childAges.length
                  ? [...values.childAges, '']
                  : values.childAges.slice(0, count)
              )
            }
          />
          <Stepper
            id="booking-pets"
            label={t('Haustiere')}
            value={values.pets}
            onChange={(pets) => set('pets', pets)}
          />
        </div>
        {values.childAges.length > 0 && (
          <div className="space-y-1.5">
            <Label>{t('Alter der Kinder bei Anreise')}</Label>
            <div className="flex flex-wrap gap-2">
              {values.childAges.map((age, index) => (
                <Input
                  key={index}
                  aria-label={t('Alter von Kind {{number}}', { number: index + 1 })}
                  inputMode="numeric"
                  className="w-20"
                  placeholder={t('Alter')}
                  value={age}
                  onChange={(event) =>
                    set(
                      'childAges',
                      values.childAges.map((old, i) => (i === index ? event.target.value : old))
                    )
                  }
                />
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <Label>{t('Woher kommt die Buchung?')}</Label>
        <ChoiceButtons
          label={t('Woher kommt die Buchung?')}
          options={RentalChannel.options.map((channel) => ({
            value: channel,
            label: CHANNEL_LABELS[channel]
          }))}
          value={values.channel}
          onChange={(channel) => set('channel', channel)}
        />
        {values.channel !== 'direct' && (
          <div className="max-w-xs space-y-1.5 pt-1">
            <Label htmlFor="booking-ref">{t('Buchungsnummer (falls vorhanden)')}</Label>
            <Input
              id="booking-ref"
              value={values.channelRef}
              onChange={(event) => set('channelRef', event.target.value)}
            />
          </div>
        )}
      </section>

      {limits && 'stay' in result && (
        <StayWarning problems={stayLimitProblems(result.stay, limits, nights)} />
      )}
      {values.venueId !== null && values.arrival && nights > 0 && (
        <ConflictNotice
          venueId={values.venueId}
          arrival={values.arrival}
          departure={values.departure}
          excludeId={excludeId}
        />
      )}
    </div>
  )
}
