import { Clock } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { AMENITY_LABELS, UNIT_COUNT_LABELS, UNIT_COUNTS } from './unitDetails'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: what a unit is - size, who fits, rooms, equipment,
 * arrival and departure times, a description. Changed in the unit's window (RentalUnitDialog).
 */
export function UnitDetailsPanel({ venueId }: { venueId: number }) {
  const data = trpcReact.rental.getUnitDetails.useQuery(venueId).data
  if (!data) return null
  const facts: Array<[string, string]> = [
    ...(data.sizeSqm !== null
      ? [[t('Größe'), `${String(data.sizeSqm).replace('.', ',')} m²`] as [string, string]]
      : []),
    ...UNIT_COUNTS.flatMap((key) =>
      data[key] === null ? [] : [[UNIT_COUNT_LABELS[key], String(data[key])] as [string, string]]
    ),
    ...(data.floor ? [[t('Etage'), data.floor] as [string, string]] : [])
  ]
  const empty = facts.length === 0 && data.amenities.length === 0 && !data.description

  return (
    <div className="space-y-4">
      {empty && (
        <p className="max-w-md text-[15px] text-muted-foreground">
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
      {data.amenities.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t('Ausstattung')}>
          {data.amenities.map((amenity) => (
            <li key={amenity} className="rounded-full border bg-background px-3 py-1 text-sm">
              {AMENITY_LABELS[amenity]}
            </li>
          ))}
        </ul>
      )}
      {(data.checkInFrom || data.checkOutUntil) && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          {[
            data.checkInFrom && t('Anreise {{time}}', { time: data.checkInFrom }),
            data.checkOutUntil && t('Abreise {{time}}', { time: data.checkOutUntil })
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
      )}
      {data.description && <p className="whitespace-pre-line text-[15px]">{data.description}</p>}
    </div>
  )
}
