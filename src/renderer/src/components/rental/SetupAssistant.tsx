import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { EDITION_OPTIONS } from '@/components/settings/editionOptions'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { ChoiceButtons } from './BookingFields'
import { GuestFields } from './GuestFields'
import { centsOf } from './bookingForm'
import { CHANNEL_LABELS } from './stayForm'
import { currentEdition, type EditionId } from '../../../../main/edition/edition'
import {
  COMMISSION_CHANNELS,
  EMPTY_GUEST,
  RentalChannel,
  type RentalGuestInput
} from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

const DONE_KEY = 'rental-setup-done'

type UnitDraft = { name: string; kind: 'venue' | 'festival'; maxGuests: string; price: string }
const EMPTY_UNIT: UnitDraft = { name: '', kind: 'venue', maxGuests: '', price: '' }

/**
 * Branchenprofil (clone): the first start. On an empty computer it asks for the industry; in the
 * rental edition it then asks for the host's own data, the units with their price and the
 * channels - three short pages, each one can be skipped. Never shown once data exists.
 */
export function SetupAssistant() {
  const state = trpcReact.rental.setupState.useQuery(undefined, { staleTime: Infinity }).data
  const [closed, setClosed] = useState(() => localStorage.getItem(DONE_KEY) === '1')
  if (!state || closed) return null
  const empty = state.units === 0 && state.bookings === 0 && !state.hasHost
  if (!window.api.isEditionStored() && empty) return <ChooseEdition />
  // The general edition only asks for the own data, the rental one for the house as well
  const general = currentEdition() === 'general' && !state.hasHost
  if (general || (currentEdition() === 'rental' && state.units === 0)) {
    return (
      <RentalSetup
        hasHost={state.hasHost}
        hostOnly={general}
        onDone={() => {
          localStorage.setItem(DONE_KEY, '1')
          setClosed(true)
        }}
      />
    )
  }
  return null
}

function ChooseEdition() {
  const [choice, setChoice] = useState<EditionId>('rental')
  const [saving, setSaving] = useState(false)
  return (
    <Dialog open>
      <DialogContent className="sm:max-w-xl" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t('Willkommen bei Bookingium')}</DialogTitle>
          <DialogDescription>
            {t(
              'Wofür möchten Sie das Programm nutzen? Das lässt sich später in den Einstellungen ändern.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2" role="radiogroup" aria-label={t('Branche')}>
          {EDITION_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={choice === option.id}
              onClick={() => setChoice(option.id)}
              className={cn(
                'w-full rounded-lg border p-4 text-left transition-colors',
                choice === option.id
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'hover:bg-muted'
              )}
            >
              <span className="block font-medium">{option.label}</span>
              <span className="block text-sm text-muted-foreground">{option.description}</span>
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button
            size="lg"
            disabled={saving}
            onClick={() => {
              setSaving(true)
              // Reloads the window in the chosen edition
              window.api.setEdition(choice).catch((error: unknown) => {
                setSaving(false)
                toast.error(t('Die Branche konnte nicht gespeichert werden.'), {
                  description: error instanceof Error ? error.message : String(error)
                })
              })
            }}
          >
            {t('Weiter')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RentalSetup({
  hasHost,
  hostOnly,
  onDone
}: {
  hasHost: boolean
  hostOnly: boolean
  onDone: () => void
}) {
  const utils = trpcReact.useUtils()
  const pages: ReadonlyArray<'host' | 'units' | 'channels'> = hostOnly
    ? ['host']
    : hasHost
      ? ['units', 'channels']
      : ['host', 'units', 'channels']
  const [page, setPage] = useState(0)
  const [host, setHost] = useState<RentalGuestInput>(EMPTY_GUEST)
  const [units, setUnits] = useState<UnitDraft[]>([{ ...EMPTY_UNIT }])
  const [channels, setChannels] = useState<RentalChannel[]>(['direct'])
  const [commission, setCommission] = useState('15')
  const [problem, setProblem] = useState<string | null>(null)
  const save = trpcReact.rental.setup.useMutation({
    onSuccess: () => {
      void utils.invalidate()
      toast.success(t('Fertig eingerichtet'))
      onDone()
    },
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  const current = pages[page]

  const finish = (): void => {
    const drafts = units.filter((unit) => unit.name.trim())
    const parsed = drafts.map((unit) => ({
      name: unit.name.trim(),
      kind: unit.kind,
      maxGuests: unit.maxGuests.trim() ? Number(unit.maxGuests) : null,
      pricePersonNightCents: centsOf(unit.price)
    }))
    const bad = parsed.find(
      (unit) =>
        unit.pricePersonNightCents === undefined ||
        (unit.maxGuests !== null && (!Number.isInteger(unit.maxGuests) || unit.maxGuests < 1))
    )
    if (bad) {
      setProblem(
        t('Bei „{{name}}“ bitte Gäste als Zahl und den Preis in Euro eintragen.', {
          name: bad.name
        })
      )
      setPage(pages.indexOf('units'))
      return
    }
    const percent = Number(commission.replace(',', '.'))
    save.mutate({
      host: !hasHost && host.name.trim() ? host : null,
      units: parsed.map((unit) => ({
        ...unit,
        pricePersonNightCents: unit.pricePersonNightCents ?? null
      })),
      channels,
      commissionPercent:
        channels.some((channel) => COMMISSION_CHANNELS.includes(channel)) &&
        Number.isFinite(percent) &&
        percent >= 0 &&
        percent <= 50
          ? percent
          : null
    })
  }

  return (
    <Dialog open>
      <DialogContent
        className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t('Schritt {{step}} von {{count}}', { step: page + 1, count: pages.length })}
          </p>
          <DialogTitle>
            {current === 'host'
              ? t('Ihre Daten für die Rechnungen')
              : current === 'units'
                ? t('Ihre Ferienwohnungen und Zimmer')
                : t('Wo werden Sie gebucht?')}
          </DialogTitle>
          <DialogDescription>
            {current === 'host'
              ? t(
                  'Name und Adresse stehen später auf jeder Rechnung. Bank und Steuernummer folgen in den Einstellungen.'
                )
              : current === 'units'
                ? t(
                    'Mit dem Preis pro Person und Nacht rechnet Bookingium jeden Aufenthalt selbst aus. Saisonpreise und Kurbeitrag kommen später dazu.'
                  )
                : t(
                    'Bei Buchungen über mehrere Kanäle erinnert Bookingium daran, die Nächte überall zu sperren.'
                  )}
          </DialogDescription>
        </DialogHeader>

        {current === 'host' && (
          <GuestFields values={host} onChange={setHost} idPrefix="setup-host" autoFocus />
        )}

        {current === 'units' && (
          <div className="space-y-4">
            {units.map((unit, index) => {
              const set = (patch: Partial<UnitDraft>): void =>
                setUnits(units.map((old, i) => (i === index ? { ...old, ...patch } : old)))
              return (
                <div key={index} className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-end gap-3">
                    <div className="flex-1 space-y-1.5">
                      <Label htmlFor={`setup-unit-${index}`}>{t('Name')}</Label>
                      <Input
                        id={`setup-unit-${index}`}
                        value={unit.name}
                        autoFocus={index === units.length - 1}
                        placeholder={t('z. B. Ferienwohnung Bergblick')}
                        onChange={(event) => set({ name: event.target.value })}
                      />
                    </div>
                    {units.length > 1 && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('Unterkunft entfernen')}
                        onClick={() => setUnits(units.filter((_, i) => i !== index))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <ChoiceButtons
                    label={t('Art')}
                    options={[
                      { value: 'venue', label: t('Ferienwohnung') },
                      { value: 'festival', label: t('Zimmer') }
                    ]}
                    value={unit.kind}
                    onChange={(kind) => set({ kind })}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`setup-guests-${index}`}>{t('Höchstens Gäste')}</Label>
                      <Input
                        id={`setup-guests-${index}`}
                        inputMode="numeric"
                        value={unit.maxGuests}
                        onChange={(event) => set({ maxGuests: event.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`setup-price-${index}`}>
                        {t('Preis pro Person und Nacht (€)')}
                      </Label>
                      <Input
                        id={`setup-price-${index}`}
                        inputMode="decimal"
                        value={unit.price}
                        onChange={(event) => set({ price: event.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => setUnits([...units, { ...EMPTY_UNIT }])}
            >
              <Plus className="h-4 w-4" />
              {t('Weitere Unterkunft')}
            </Button>
          </div>
        )}

        {current === 'channels' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {RentalChannel.options.map((channel) => (
                <label
                  key={channel}
                  className="flex items-center gap-3 rounded-md border px-3 py-2.5"
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-primary"
                    checked={channels.includes(channel)}
                    onChange={(event) =>
                      setChannels(
                        event.target.checked
                          ? [...channels, channel]
                          : channels.filter((item) => item !== channel)
                      )
                    }
                  />
                  {CHANNEL_LABELS[channel]}
                </label>
              ))}
            </div>
            {channels.some((channel) => COMMISSION_CHANNELS.includes(channel)) && (
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="setup-commission">{t('Provision Booking.com / Airbnb (%)')}</Label>
                <Input
                  id="setup-commission"
                  inputMode="decimal"
                  value={commission}
                  onChange={(event) => setCommission(event.target.value)}
                />
              </div>
            )}
          </div>
        )}

        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button variant="ghost" onClick={onDone}>
            {t('Später einrichten')}
          </Button>
          <div className="flex gap-2">
            {page > 0 && (
              <Button variant="outline" onClick={() => setPage(page - 1)}>
                {t('Zurück')}
              </Button>
            )}
            {page < pages.length - 1 ? (
              <Button size="lg" onClick={() => setPage(page + 1)}>
                {t('Weiter')}
              </Button>
            ) : (
              <Button size="lg" onClick={finish} disabled={save.isPending}>
                {t('Fertig')}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
