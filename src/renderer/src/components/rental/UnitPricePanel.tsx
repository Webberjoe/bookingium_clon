import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TabSection } from '@/components/detail/CompactParts'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatMoney } from '@/lib/invoiceLabels'
import { CHANNEL_LABELS } from './stayForm'
import { unitFormOf, unitInputOf, type UnitFormValues } from './unitForm'
import { RentalChannel } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

const money = (cents: number | null): string =>
  cents === null ? t('keiner') : formatMoney(cents / 100, 'EUR')

/**
 * Branchenprofil (clone), rental edition: a unit's price list on its page - price per person and
 * night, pets, Kurbeitrag, the channels it is sold on and when guests who pay the house pay.
 */
export function UnitPricePanel({ venueId }: { venueId: number }) {
  const utils = trpcReact.useUtils()
  const unit = trpcReact.rental.getUnit.useQuery(venueId)
  const [editing, setEditing] = useState<UnitFormValues | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const save = trpcReact.rental.saveUnit.useMutation({
    onSuccess: () => {
      void utils.rental.invalidate()
      setEditing(null)
      toast.success(t('Preise gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Preise konnten nicht gespeichert werden'), { description: error.message })
  })

  const submit = (): void => {
    if (!editing) return
    const result = unitInputOf(editing)
    if ('error' in result) {
      setProblem(result.error)
      return
    }
    setProblem(null)
    save.mutate({ venueId, unit: result.unit })
  }

  const data = unit.data
  const field = (key: keyof Omit<UnitFormValues, 'channels'>, label: string, hint?: string) =>
    editing && (
      <div className="space-y-2">
        <Label htmlFor={`unit-${key}`}>{label}</Label>
        <Input
          id={`unit-${key}`}
          inputMode="decimal"
          placeholder={hint}
          value={editing[key]}
          onChange={(event) => setEditing({ ...editing, [key]: event.target.value })}
        />
      </div>
    )

  return (
    <TabSection title={t('Preise und Kanäle')}>
      {editing ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {field(
              'pricePersonNight',
              t('Preis pro Person und Nacht (€, inkl. MwSt.)'),
              t('z. B. 42,50')
            )}
            {field('petFee', t('Haustier pro Aufenthalt (€)'))}
            {field('taxAdultNight', t('Kurbeitrag Erwachsene pro Nacht (€)'))}
            {field('taxChildNight', t('Kurbeitrag Kinder pro Nacht (€)'))}
            {field('taxChildFromAge', t('Kurbeitrag für Kinder ab Alter'))}
            {field('paymentDaysBefore', t('Zahlung fällig, Tage vor Anreise'))}
          </div>
          <div className="space-y-2">
            <Label>{t('Angeboten auf')}</Label>
            <ToggleGroup
              type="multiple"
              variant="outline"
              className="flex-wrap justify-start"
              value={editing.channels}
              onValueChange={(value) =>
                setEditing({ ...editing, channels: value.map((item) => RentalChannel.parse(item)) })
              }
            >
              {RentalChannel.options.map((channel) => (
                <ToggleGroupItem key={channel} value={channel} size="sm">
                  {CHANNEL_LABELS[channel]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          {data && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">{t('Pro Person und Nacht')}</dt>
              <dd className="tabular-nums">{money(data.pricePersonNightCents)}</dd>
              <dt className="text-muted-foreground">{t('Haustier')}</dt>
              <dd className="tabular-nums">{money(data.petFeeCents)}</dd>
              <dt className="text-muted-foreground">{t('Kurbeitrag')}</dt>
              <dd className="tabular-nums">
                {data.taxAdultNightCents === null
                  ? t('keiner')
                  : t('{{adult}} Erwachsene, {{child}} Kinder ab {{age}} Jahren, pro Nacht', {
                      adult: money(data.taxAdultNightCents),
                      child: money(data.taxChildNightCents ?? 0),
                      age: data.taxChildFromAge
                    })}
              </dd>
              <dt className="text-muted-foreground">{t('Angeboten auf')}</dt>
              <dd>
                {data.channels.length === 0
                  ? t('nicht eingetragen')
                  : data.channels.map((channel) => CHANNEL_LABELS[channel]).join(', ')}
              </dd>
              <dt className="text-muted-foreground">{t('Zahlung')}</dt>
              <dd>
                {t('{{days}} Tage vor Anreise (direkt, Website, Tourismusportal)', {
                  days: data.paymentDaysBefore
                })}
              </dd>
            </dl>
          )}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            disabled={!data}
            onClick={() => data && setEditing(unitFormOf(data))}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t('Bearbeiten')}
          </Button>
        </div>
      )}
    </TabSection>
  )
}
