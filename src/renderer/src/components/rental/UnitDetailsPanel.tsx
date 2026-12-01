import { useState } from 'react'
import { Clock, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TabSection } from '@/components/detail/CompactParts'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import {
  AMENITY_LABELS,
  UNIT_COUNT_LABELS,
  UNIT_COUNTS,
  unitDetailsFormOf,
  unitDetailsOf,
  type UnitDetailsForm
} from './unitDetails'
import { RentalAmenity } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: what a unit is - size, who fits, rooms, equipment,
 * arrival and departure times, a description. The limits warn when a booking does not fit.
 */
export function UnitDetailsPanel({ venueId }: { venueId: number }) {
  const utils = trpcReact.useUtils()
  const details = trpcReact.rental.getUnitDetails.useQuery(venueId)
  const [form, setForm] = useState<UnitDetailsForm | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const save = trpcReact.rental.saveUnitDetails.useMutation({
    onSuccess: () => {
      void utils.rental.invalidate()
      void utils.venue.invalidate()
      setForm(null)
      toast.success(t('Beschreibung gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Beschreibung konnte nicht gespeichert werden'), {
        description: error.message
      })
  })

  if (form) {
    const set = <K extends keyof UnitDetailsForm>(key: K, value: UnitDetailsForm[K]) =>
      setForm({ ...form, [key]: value })
    const input = (key: keyof UnitDetailsForm, label: string, placeholder = '', numeric = true) => (
      <div className="space-y-1.5">
        <Label htmlFor={`unit-detail-${key}`}>{label}</Label>
        <Input
          id={`unit-detail-${key}`}
          inputMode={numeric ? 'numeric' : undefined}
          placeholder={placeholder}
          value={form[key] as string}
          onChange={(event) => set(key, event.target.value)}
        />
      </div>
    )
    return (
      <TabSection title={t('Beschreibung')}>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {input('sizeSqm', t('Größe (m²)'), t('z. B. 55'))}
            {UNIT_COUNTS.map((key) => (
              <div key={key}>{input(key, UNIT_COUNT_LABELS[key])}</div>
            ))}
            {input('floor', t('Etage'), t('z. B. Erdgeschoss'), false)}
            {input('checkInFrom', t('Anreise ab'), t('z. B. 16 Uhr'), false)}
            {input('checkOutUntil', t('Abreise bis'), t('z. B. 10 Uhr'), false)}
          </div>
          <div className="space-y-2">
            <Label>{t('Ausstattung')}</Label>
            <div className="flex flex-wrap gap-2">
              {RentalAmenity.options.map((amenity) => {
                const on = form.amenities.includes(amenity)
                return (
                  <button
                    key={amenity}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        'amenities',
                        on
                          ? form.amenities.filter((item) => item !== amenity)
                          : [...form.amenities, amenity]
                      )
                    }
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-sm transition-colors',
                      on
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-background hover:bg-muted'
                    )}
                  >
                    {AMENITY_LABELS[amenity]}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="unit-detail-description">{t('Beschreibung für Gäste')}</Label>
            <Textarea
              id="unit-detail-description"
              rows={4}
              value={form.description}
              placeholder={t('z. B. Helle Wohnung mit Bergblick, Schlafzimmer mit Doppelbett…')}
              onChange={(event) => set('description', event.target.value)}
            />
          </div>
          {problem && <p className="text-sm text-destructive">{problem}</p>}
          <div className="flex gap-2">
            <Button
              disabled={save.isPending}
              onClick={() => {
                const result = unitDetailsOf(form)
                if ('error' in result) return setProblem(result.error)
                setProblem(null)
                save.mutate({ venueId, details: result.details })
              }}
            >
              {t('Speichern')}
            </Button>
            <Button variant="ghost" onClick={() => setForm(null)}>
              {t('Abbrechen')}
            </Button>
          </div>
        </div>
      </TabSection>
    )
  }

  const data = details.data
  const facts: Array<[string, string]> = data
    ? [
        ...(data.sizeSqm !== null
          ? [[t('Größe'), `${String(data.sizeSqm).replace('.', ',')} m²`] as [string, string]]
          : []),
        ...UNIT_COUNTS.flatMap((key) =>
          data[key] === null
            ? []
            : [[UNIT_COUNT_LABELS[key], String(data[key])] as [string, string]]
        ),
        ...(data.floor ? [[t('Etage'), data.floor] as [string, string]] : [])
      ]
    : []
  const empty = data && facts.length === 0 && data.amenities.length === 0 && !data.description

  return (
    <TabSection title={t('Beschreibung')}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-4">
          {empty && (
            <p className="max-w-md text-sm text-muted-foreground">
              {t(
                'Noch keine Beschreibung. Mit Größe, Zimmern und wie viele Gäste Platz haben warnt Bookingium, wenn eine Buchung nicht passt.'
              )}
            </p>
          )}
          {facts.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {facts.map(([label, value]) => (
                <div key={label} className="rounded-lg border bg-muted/30 px-3 py-2">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {data && data.amenities.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={t('Ausstattung')}>
              {data.amenities.map((amenity) => (
                <li key={amenity} className="rounded-full border bg-background px-3 py-1 text-sm">
                  {AMENITY_LABELS[amenity]}
                </li>
              ))}
            </ul>
          )}
          {data && (data.checkInFrom || data.checkOutUntil) && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              {[
                data.checkInFrom && t('Anreise {{time}}', { time: data.checkInFrom }),
                data.checkOutUntil && t('Abreise {{time}}', { time: data.checkOutUntil })
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          {data?.description && <p className="whitespace-pre-line text-sm">{data.description}</p>}
        </div>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={!data}
          onClick={() => data && setForm(unitDetailsFormOf(data))}
        >
          <Pencil className="h-3.5 w-3.5" />
          {t('Bearbeiten')}
        </Button>
      </div>
    </TabSection>
  )
}
