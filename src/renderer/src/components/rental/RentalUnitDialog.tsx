import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { ChoiceButtons } from './BookingFields'
import { UNIT_COLORS, UNIT_COLOR_NAMES, autoUnitColor } from './unitColor'
import {
  AMENITY_LABELS,
  UNIT_COUNT_LABELS,
  UNIT_COUNTS,
  unitDetailsFormOf,
  unitDetailsOf,
  type RentalUnitStart,
  type UnitDetailsForm
} from './unitDetails'
import { EMPTY_UNIT_DETAILS, RentalAmenity } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: a Ferienwohnung or Zimmer on one screen - name, kind,
 * size, who fits, rooms, beds, equipment, arrival and departure times, address. For a new unit
 * and to change one; the price list stays on the unit's page.
 */
export function RentalUnitDialog({
  start,
  onClose,
  onSaved
}: {
  /** null: closed */
  start: RentalUnitStart | null
  onClose: () => void
  onSaved?: (venueId: number) => void
}) {
  const utils = trpcReact.useUtils()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'venue' | 'festival'>('venue')
  const [address, setAddress] = useState({ street: '', zipCode: '', city: '' })
  const [form, setForm] = useState<UnitDetailsForm>(unitDetailsFormOf(EMPTY_UNIT_DETAILS))
  const [problem, setProblem] = useState<string | null>(null)
  const [shown, setShown] = useState<RentalUnitStart | null>(null)
  if (start !== shown) {
    setShown(start)
    if (start) {
      setName(start.name)
      setKind(start.kind)
      setAddress({ street: start.street, zipCode: start.zipCode, city: start.city })
      setForm(unitDetailsFormOf(start.details))
      setProblem(null)
    }
  }

  const done = (venueId: number): void => {
    void utils.rental.invalidate()
    void utils.venue.invalidate()
    toast.success(t('Unterkunft gespeichert'))
    onSaved?.(venueId)
    onClose()
  }
  const onError = (error: { message: string }): void =>
    void toast.error(t('Unterkunft konnte nicht gespeichert werden'), {
      description: error.message
    })
  const create = trpcReact.rental.createUnit.useMutation({
    onSuccess: (unit) => done(unit.id),
    onError
  })
  const update = trpcReact.rental.updateUnit.useMutation({
    onSuccess: () => start?.venueId && done(start.venueId),
    onError
  })

  const submit = (): void => {
    if (!name.trim()) return setProblem(t('Bitte einen Namen eintragen.'))
    const result = unitDetailsOf(form)
    if ('error' in result) return setProblem(result.error)
    setProblem(null)
    const unit = { name: name.trim(), kind, details: result.details, ...address }
    if (start?.venueId) update.mutate({ venueId: start.venueId, unit })
    else create.mutate(unit)
  }

  const set = <K extends keyof UnitDetailsForm>(key: K, value: UnitDetailsForm[K]) =>
    setForm({ ...form, [key]: value })
  const input = (key: keyof UnitDetailsForm, label: string, placeholder = '', numeric = true) => (
    <div className="space-y-1.5">
      <Label htmlFor={`unit-${key}`}>{label}</Label>
      <Input
        id={`unit-${key}`}
        inputMode={numeric ? 'numeric' : undefined}
        placeholder={placeholder}
        value={form[key] as string}
        onChange={(event) => set(key, event.target.value)}
      />
    </div>
  )
  const addressInput = (key: keyof typeof address, label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`unit-address-${key}`}>{label}</Label>
      <Input
        id={`unit-address-${key}`}
        value={address[key]}
        onChange={(event) => setAddress({ ...address, [key]: event.target.value })}
      />
    </div>
  )

  return (
    <Dialog open={start !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {start?.venueId ? t('Unterkunft bearbeiten') : t('Neue Unterkunft')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'Nur der Name ist Pflicht. Je mehr Sie angeben, desto besser warnt Bookingium, wenn eine Buchung nicht passt.'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <section className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="unit-name">{t('Name *')}</Label>
              <Input
                id="unit-name"
                value={name}
                autoFocus
                placeholder={t('z. B. Ferienwohnung Bergblick')}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <ChoiceButtons
              label={t('Art')}
              options={[
                { value: 'venue', label: t('Ferienwohnung') },
                { value: 'festival', label: t('Zimmer') }
              ]}
              value={kind}
              onChange={setKind}
            />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold" id="unit-color-label">
              {t('Farbe im Belegungsplan')}
            </h3>
            <div
              role="radiogroup"
              aria-labelledby="unit-color-label"
              className="flex flex-wrap gap-2"
            >
              {[null, ...UNIT_COLORS].map((color) => {
                const on = form.color === color
                const shown = color ?? autoUnitColor(start?.venueId)
                return (
                  <button
                    key={color ?? 'auto'}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set('color', color)}
                    className={cn(
                      'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                      on ? 'border-foreground ring-2 ring-foreground/20' : 'hover:bg-muted'
                    )}
                  >
                    <span
                      aria-hidden
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: shown }}
                    />
                    {color ? UNIT_COLOR_NAMES[color] : t('Automatisch')}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{t('Größe und Belegung')}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {input('sizeSqm', t('Größe (m²)'), t('z. B. 55'))}
              {UNIT_COUNTS.map((key) => (
                <div key={key}>{input(key, UNIT_COUNT_LABELS[key])}</div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{t('Ausstattung')}</h3>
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
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {input('floor', t('Etage'), t('z. B. Erdgeschoss'), false)}
            {input('checkInFrom', t('Anreise ab'), t('z. B. 16 Uhr'), false)}
            {input('checkOutUntil', t('Abreise bis'), t('z. B. 10 Uhr'), false)}
          </section>

          <section className="space-y-1.5">
            <Label htmlFor="unit-description">{t('Beschreibung für Gäste')}</Label>
            <Textarea
              id="unit-description"
              rows={3}
              value={form.description}
              placeholder={t('z. B. Helle Wohnung mit Bergblick, Schlafzimmer mit Doppelbett…')}
              onChange={(event) => set('description', event.target.value)}
            />
          </section>

          <section className="space-y-1.5">
            <Label htmlFor="unit-arrival-info">{t('Anreiseinfos')}</Label>
            <Textarea
              id="unit-arrival-info"
              rows={4}
              value={form.arrivalInfo}
              placeholder={t(
                'z. B. Anfahrt, Parkplatz, Schlüsselbox mit Code, WLAN-Name und Passwort, Hausregeln'
              )}
              onChange={(event) => set('arrivalInfo', event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t('Steht in der Mail mit den Anreiseinfos, die der Gast vor der Anreise bekommt.')}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{t('Adresse (optional)')}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_6rem_1fr]">
              {addressInput('street', t('Straße und Hausnummer'))}
              {addressInput('zipCode', t('PLZ'))}
              {addressInput('city', t('Ort'))}
            </div>
          </section>
        </div>

        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button size="lg" onClick={submit} disabled={create.isPending || update.isPending}>
            {t('Speichern')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
