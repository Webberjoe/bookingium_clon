import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TabSection } from '@/components/detail/CompactParts'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatShortDate } from '@/lib/utils'
import { ConflictNotice, StayFields } from './StayFields'
import {
  CHANNEL_LABELS,
  guestsText,
  stayFormOf,
  stayInputOf,
  type StayFormValues
} from './stayForm'
import { nextDay } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: the stay on a booking's page - arrival (the booking's
 * date) to departure, guests and channel - with its own edit, apart from the page's edit mode.
 */
export function StayPanel({
  dealMemoId,
  arrival,
  venueId
}: {
  dealMemoId: number
  arrival: string
  venueId: number | null
}) {
  const utils = trpcReact.useUtils()
  const stay = trpcReact.rental.getStay.useQuery(dealMemoId)
  const [editing, setEditing] = useState<StayFormValues | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const save = trpcReact.rental.saveStay.useMutation({
    onSuccess: () => {
      void utils.rental.invalidate()
      setEditing(null)
      toast.success(t('Aufenthalt gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Aufenthalt konnte nicht gespeichert werden'), { description: error.message })
  })

  const submit = (): void => {
    if (!editing) return
    const result = stayInputOf(editing, arrival)
    if ('error' in result) {
      setProblem(result.error)
      return
    }
    setProblem(null)
    save.mutate({ dealMemoId, stay: result.stay })
  }

  const data = stay.data
  return (
    <TabSection title={t('Aufenthalt')} className="mb-8">
      {editing ? (
        <div className="space-y-4">
          <StayFields
            values={editing}
            onChange={setEditing}
            arrival={arrival}
            venueId={venueId}
            excludeId={dealMemoId}
          />
          {problem && <p className="text-sm text-destructive">{problem}</p>}
          <div className="flex gap-2">
            <Button size="sm" onClick={submit} disabled={save.isPending}>
              {t('Speichern')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(null)
                setProblem(null)
              }}
            >
              {t('Abbrechen')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">{t('Zeitraum')}</dt>
              <dd className="tabular-nums">
                {formatShortDate(arrival)} – {formatShortDate(data?.departure ?? nextDay(arrival))}
                <span className="text-muted-foreground">
                  {' · '}
                  {(data?.nights ?? 1) === 1
                    ? t('1 Nacht')
                    : t('{{count}} Nächte', { count: data?.nights ?? 1 })}
                </span>
              </dd>
              {data && (
                <>
                  <dt className="text-muted-foreground">{t('Gäste')}</dt>
                  <dd>{guestsText(data)}</dd>
                  <dt className="text-muted-foreground">{t('Kanal')}</dt>
                  <dd>
                    {CHANNEL_LABELS[data.channel]}
                    {data.channelRef && (
                      <span className="text-muted-foreground tabular-nums">
                        {' · '}
                        {data.channelRef}
                      </span>
                    )}
                  </dd>
                </>
              )}
            </dl>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={stay.isLoading}
              onClick={() => setEditing(stayFormOf(data ?? null))}
            >
              <Pencil className="h-3.5 w-3.5" />
              {data ? t('Bearbeiten') : t('Abreise und Gäste eintragen')}
            </Button>
          </div>
          {venueId !== null && (
            <ConflictNotice
              venueId={venueId}
              arrival={arrival}
              departure={data?.departure ?? nextDay(arrival)}
              excludeId={dealMemoId}
            />
          )}
        </div>
      )}
    </TabSection>
  )
}
