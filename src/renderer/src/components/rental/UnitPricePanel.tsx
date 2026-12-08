import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TabSection } from '@/components/detail/CompactParts'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatMoney } from '@/lib/invoiceLabels'
import { CHANNEL_LABELS } from './stayForm'
import { ChoiceButtons } from './BookingFields'
import {
  EMPTY_SEASON,
  unitFormOf,
  unitInputOf,
  type SeasonFormValues,
  type UnitFormValues
} from './unitForm'
import { formatShortDate } from '@/lib/utils'
import { RentalChannel, type RentalUnitInput } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')

/** Whether anything beyond the defaults is stored */
const hasPriceList = (unit: RentalUnitInput): boolean =>
  unit.pricePersonNightCents !== null ||
  unit.taxAdultNightCents !== null ||
  unit.channels.length > 0 ||
  unit.seasons.length > 0 ||
  unit.commissionPercent !== null ||
  unit.cleaningFeeCents !== null ||
  unit.minNights > 1 ||
  !unit.petsAllowed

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
  const field = (
    key: keyof Omit<
      UnitFormValues,
      'channels' | 'petsAllowed' | 'seasons' | 'priceMode' | 'registrationByManager'
    >,
    label: string,
    hint?: string
  ) =>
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
          <div className="space-y-2">
            <Label>{t('Preis gilt')}</Label>
            <ChoiceButtons
              label={t('Preis gilt')}
              options={[
                { value: 'person', label: t('pro Person und Nacht') },
                { value: 'unit', label: t('pro Nacht für die ganze Unterkunft') }
              ]}
              value={editing.priceMode}
              onChange={(priceMode) => setEditing({ ...editing, priceMode })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field(
              'pricePersonNight',
              editing.priceMode === 'unit'
                ? t('Preis pro Nacht (€, inkl. MwSt.)')
                : t('Preis pro Person und Nacht (€, inkl. MwSt.)'),
              t('z. B. 42,50')
            )}
            {field('weekendSurcharge', t('Aufschlag Freitag und Samstag (%)'), t('z. B. 10'))}
            {field('cleaningFee', t('Endreinigung pro Aufenthalt (€)'))}
            {field('minNights', t('Mindestaufenthalt (Nächte)'))}
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <Switch
                checked={editing.petsAllowed}
                onCheckedChange={(petsAllowed) => setEditing({ ...editing, petsAllowed })}
              />
              {t('Haustiere erlaubt')}
            </label>
            {editing.petsAllowed && field('petFee', t('Haustier pro Aufenthalt (€)'))}
            {field('taxAdultNight', t('Kurbeitrag Erwachsene pro Nacht (€)'))}
            {field('taxChildNight', t('Kurbeitrag Kinder pro Nacht (€)'))}
            {field('taxChildFromAge', t('Kurbeitrag für Kinder ab Alter'))}
            {field('paymentDaysBefore', t('Zahlung fällig, Tage vor Anreise'))}
            {field('commissionPercent', t('Provision Booking.com / Airbnb (%)'), t('z. B. 15'))}
          </div>
          <div className="space-y-2">
            <Label>
              {editing.priceMode === 'unit'
                ? t('Saisonpreise pro Nacht')
                : t('Saisonpreise pro Person und Nacht')}
            </Label>
            {editing.seasons.map((season, index) => {
              const setSeason = (patch: Partial<SeasonFormValues>) =>
                setEditing({
                  ...editing,
                  seasons: editing.seasons.map((row, at) =>
                    at === index ? { ...row, ...patch } : row
                  )
                })
              return (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    type="date"
                    aria-label={t('Saison {{n}} von', { n: index + 1 })}
                    className="w-40"
                    value={season.from}
                    onChange={(event) => setSeason({ from: event.target.value })}
                  />
                  <span className="text-muted-foreground">–</span>
                  <Input
                    type="date"
                    aria-label={t('Saison {{n}} bis', { n: index + 1 })}
                    className="w-40"
                    value={season.to}
                    onChange={(event) => setSeason({ to: event.target.value })}
                  />
                  <Input
                    inputMode="decimal"
                    aria-label={t('Saison {{n}} Preis (€)', { n: index + 1 })}
                    placeholder={t('Preis (€)')}
                    className="w-28"
                    value={season.price}
                    onChange={(event) => setSeason({ price: event.target.value })}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={t('Saison {{n}} entfernen', { n: index + 1 })}
                    onClick={() =>
                      setEditing({
                        ...editing,
                        seasons: editing.seasons.filter((_, at) => at !== index)
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )
            })}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() =>
                setEditing({ ...editing, seasons: [...editing.seasons, EMPTY_SEASON] })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              {t('Saison hinzufügen')}
            </Button>
            <p className="text-xs text-muted-foreground">
              {t('Nächte in einer Saison kosten deren Preis, alle anderen den Preis oben.')}
            </p>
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
          <label className="flex items-start gap-2 text-sm">
            <Switch
              checked={editing.registrationByManager}
              onCheckedChange={(registrationByManager) =>
                setEditing({ ...editing, registrationByManager })
              }
            />
            <span>
              {t('Meldeschein macht die Verwaltung')}
              <span className="block text-xs text-muted-foreground">
                {t('Dann erinnert Bookingium bei dieser Unterkunft nicht an den Meldeschein.')}
              </span>
            </span>
          </label>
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
          {data && !hasPriceList(data) && (
            <p className="max-w-md text-sm text-muted-foreground">
              {t(
                'Noch keine Preisliste. Bis dahin wird der Preis jeder Buchung von Hand eingetragen.'
              )}
            </p>
          )}
          {data && hasPriceList(data) && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
              {data.pricePersonNightCents !== null && (
                <>
                  <dt className="text-muted-foreground">
                    {data.priceMode === 'unit' ? t('Pro Nacht') : t('Pro Person und Nacht')}
                  </dt>
                  <dd className="tabular-nums">
                    {money(data.pricePersonNightCents)}
                    {data.weekendSurchargePercent > 0 && (
                      <span className="text-muted-foreground">
                        {' · '}
                        {t('Fr und Sa +{{percent}} %', {
                          percent: String(data.weekendSurchargePercent).replace('.', ',')
                        })}
                      </span>
                    )}
                  </dd>
                </>
              )}
              {data.cleaningFeeCents !== null && (
                <>
                  <dt className="text-muted-foreground">{t('Endreinigung')}</dt>
                  <dd className="tabular-nums">{money(data.cleaningFeeCents)}</dd>
                </>
              )}
              {data.minNights > 1 && (
                <>
                  <dt className="text-muted-foreground">{t('Mindestaufenthalt')}</dt>
                  <dd>{t('{{count}} Nächte', { count: data.minNights })}</dd>
                </>
              )}
              {data.seasons.length > 0 && (
                <>
                  <dt className="text-muted-foreground">{t('Saisonpreise')}</dt>
                  <dd className="space-y-0.5 tabular-nums">
                    {data.seasons.map((season) => (
                      <div key={season.from}>
                        {formatShortDate(season.from)} – {formatShortDate(season.to)}
                        <span className="text-muted-foreground"> · </span>
                        {money(season.pricePersonNightCents)}
                      </div>
                    ))}
                  </dd>
                </>
              )}
              <dt className="text-muted-foreground">{t('Haustier')}</dt>
              <dd className="tabular-nums">
                {!data.petsAllowed
                  ? t('nicht erlaubt')
                  : data.petFeeCents === null
                    ? t('erlaubt')
                    : t('{{amount}} pro Aufenthalt', { amount: money(data.petFeeCents) })}
              </dd>
              {data.taxAdultNightCents !== null && (
                <>
                  <dt className="text-muted-foreground">{t('Kurbeitrag pro Nacht')}</dt>
                  <dd className="tabular-nums">
                    {t('{{adult}} Erwachsene, {{child}} Kinder ab {{age}} Jahren', {
                      adult: money(data.taxAdultNightCents),
                      child: money(data.taxChildNightCents ?? 0),
                      age: data.taxChildFromAge
                    })}
                  </dd>
                </>
              )}
              {data.channels.length > 0 && (
                <>
                  <dt className="text-muted-foreground">{t('Angeboten auf')}</dt>
                  <dd>{data.channels.map((channel) => CHANNEL_LABELS[channel]).join(', ')}</dd>
                </>
              )}
              {data.registrationByManager && (
                <>
                  <dt className="text-muted-foreground">{t('Meldeschein')}</dt>
                  <dd>{t('macht die Verwaltung')}</dd>
                </>
              )}
              <dt className="text-muted-foreground">{t('Zahlung')}</dt>
              <dd>{t('{{days}} Tage vor Anreise', { days: data.paymentDaysBefore })}</dd>
              {data.commissionPercent !== null && (
                <>
                  <dt className="text-muted-foreground">{t('Provision')}</dt>
                  <dd className="tabular-nums">
                    {t('{{percent}} % bei Booking.com und Airbnb', {
                      percent: String(data.commissionPercent).replace('.', ',')
                    })}
                  </dd>
                </>
              )}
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
