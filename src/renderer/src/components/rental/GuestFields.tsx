import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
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
import { EMPTY_GUEST, type RentalGuestInput } from '../../../../main/rental/stay'
import { currentEdition } from '../../../../main/edition/edition'
import { guestProblem } from './bookingForm'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: name, phone, e-mail and address of a guest - what a
 * host writes down on the phone, and what the invoice and the Meldeschein need.
 */
export function GuestFields({
  values,
  onChange,
  idPrefix = 'guest',
  autoFocus = false,
  registration = false
}: {
  values: RentalGuestInput
  onChange: (values: RentalGuestInput) => void
  idPrefix?: string
  autoFocus?: boolean
  /** Also date of birth, nationality, ID document and companions, for the Meldeschein */
  registration?: boolean
}) {
  const field = (key: keyof RentalGuestInput, label: string, placeholder = '', type = 'text') => (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-${key}`}>{label}</Label>
      <Input
        id={`${idPrefix}-${key}`}
        type={type}
        value={values[key]}
        placeholder={placeholder}
        autoFocus={autoFocus && key === 'name'}
        onChange={(event) => onChange({ ...values, [key]: event.target.value })}
      />
    </div>
  )
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        {field('name', t('Name *'), t('z. B. Familie Muster oder Anna Muster'))}
      </div>
      {field('phone', t('Telefon'), '', 'tel')}
      {field('email', t('E-Mail'), '', 'email')}
      <div className="sm:col-span-2">{field('street', t('Straße und Hausnummer'))}</div>
      <div className="grid grid-cols-[6rem_1fr] gap-3 sm:col-span-2">
        {field('zipCode', t('PLZ'))}
        {field('city', t('Ort'))}
      </div>
      {registration && currentEdition() === 'rental' && (
        <>
          {field('birthDate', t('Geburtsdatum'), '', 'date')}
          {field('nationality', t('Staatsangehörigkeit'), t('z. B. deutsch'))}
          <div className="sm:col-span-2">
            {field('idDocument', t('Ausweisnummer (in Österreich für ausländische Gäste)'))}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`${idPrefix}-companions`}>
              {t('Mitreisende (für den Meldeschein)')}
            </Label>
            <Textarea
              id={`${idPrefix}-companions`}
              rows={3}
              placeholder={t('Eine Person pro Zeile: Name, Geburtsdatum, Staatsangehörigkeit')}
              value={values.companions}
              onChange={(event) => onChange({ ...values, companions: event.target.value })}
            />
          </div>
        </>
      )}
    </div>
  )
}

/** A new guest in a small window; hands the created guest back */
export function GuestCreateDialog({
  open,
  prefillName = '',
  prefill,
  onClose,
  onCreated
}: {
  open: boolean
  prefillName?: string
  /** All fields, e.g. read from a booking confirmation; wins over prefillName */
  prefill?: RentalGuestInput
  onClose: () => void
  onCreated: (guest: { id: number; name: string }) => void
}) {
  const utils = trpcReact.useUtils()
  const [values, setValues] = useState<RentalGuestInput>(EMPTY_GUEST)
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setValues(prefill ?? { ...EMPTY_GUEST, name: prefillName })
  }
  const [problem, setProblem] = useState<string | null>(null)
  const create = trpcReact.rental.createGuest.useMutation({
    onSuccess: (guest) => {
      void utils.rental.guests.invalidate()
      void utils.band.invalidate()
      toast.success(t('Gast „{{name}}“ angelegt', { name: guest.name }))
      onCreated(guest)
      onClose()
    },
    onError: (error) =>
      toast.error(t('Gast konnte nicht angelegt werden'), { description: error.message })
  })
  const submit = (): void => {
    const found = guestProblem(values)
    setProblem(found)
    if (!found) create.mutate(values)
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('Neuer Gast')}</DialogTitle>
          <DialogDescription>
            {t('Nur der Name ist Pflicht. Adresse und Kontakt können Sie später ergänzen.')}
          </DialogDescription>
        </DialogHeader>
        <GuestFields values={values} onChange={setValues} idPrefix="new-guest" autoFocus />
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            {t('Gast anlegen')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
