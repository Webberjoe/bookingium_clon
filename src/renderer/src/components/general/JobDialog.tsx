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
import { EntityCombobox } from '@/components/ui/entity-combobox'
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { GuestCreateDialog } from '@/components/rental/GuestFields'
import { centsOf } from '@/components/rental/bookingForm'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatShortDate } from '@/lib/utils'
import { t } from '../../../../main/i18n/translate'

export type JobPrefill = { date?: string; customerId?: number | null; venueId?: number | null }

/**
 * Branchenprofil (clone), general edition: a new job on one screen - customer, what, when, where,
 * price, status - instead of the three-step wizard. Without a title the job is named after the
 * customer and the day.
 */
export function JobDialog({
  isOpen,
  onClose,
  onSuccess,
  prefill,
  description
}: {
  isOpen: boolean
  onClose: () => void
  onSuccess: (job: { id: number; name: string }) => void
  prefill?: JobPrefill
  description?: string
}) {
  const utils = trpcReact.useUtils()
  const [customerId, setCustomerId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [venueId, setVenueId] = useState<number | null>(null)
  const [price, setPrice] = useState('')
  const [status, setStatus] = useState<'confirmed' | 'pending'>('confirmed')
  const [notes, setNotes] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [newCustomer, setNewCustomer] = useState<string | null>(null)

  const [wasOpen, setWasOpen] = useState(false)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) {
      setCustomerId(prefill?.customerId ?? null)
      setTitle('')
      setDate(prefill?.date ?? '')
      setVenueId(prefill?.venueId ?? null)
      setPrice('')
      setStatus('confirmed')
      setNotes('')
      setProblem(null)
    }
  }

  const customers = trpcReact.rental.guests.useQuery(undefined, { enabled: isOpen })
  const venues = trpcReact.venue.getListItems.useQuery(undefined, { enabled: isOpen })
  const vatRate = trpcReact.rental.jobVatRate.useQuery(undefined, { enabled: isOpen }).data
  const create = trpcReact.dealMemo.create.useMutation({
    onSuccess: (job) => {
      void utils.dealMemo.invalidate()
      void utils.dashboard.invalidate()
      toast.success(t('Auftrag gespeichert'), { description: job.name })
      onSuccess({ id: job.id, name: job.name })
      onClose()
    },
    onError: (error) =>
      toast.error(t('Auftrag konnte nicht gespeichert werden'), { description: error.message })
  })

  const submit = (): void => {
    if (customerId === null) return setProblem(t('Bitte einen Kunden wählen oder neu anlegen.'))
    if (!date) return setProblem(t('Bitte das Datum eintragen.'))
    const cents = centsOf(price)
    if (cents === undefined) return setProblem(t('Preis bitte in Euro, z. B. 840 oder 840,50.'))
    setProblem(null)
    const customer = customers.data?.find((row) => row.id === customerId)?.name ?? ''
    create.mutate({
      name: title.trim() || `${customer} · ${formatShortDate(date)}`,
      date,
      bandId: customerId,
      venueId,
      status,
      notes: notes.trim(),
      deal: '',
      guaranteeAmount: cents === null ? null : cents / 100,
      guaranteeVatRate: cents === null ? null : (vatRate ?? null)
    })
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('Neuer Auftrag')}</DialogTitle>
            <DialogDescription>
              {description ?? t('Alles auf einer Seite. Nur Kunde und Datum sind Pflicht.')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <section className="space-y-2">
              <Label>{t('Kunde')}</Label>
              <EntityCombobox
                items={(customers.data ?? []).map((row) => ({
                  id: row.id,
                  label: row.city ? `${row.name} (${row.city})` : row.name
                }))}
                value={customerId}
                onChange={setCustomerId}
                placeholder={t('Kunden suchen…')}
                searchPlaceholder={t('Name eingeben…')}
                emptyText={t('Kein Kunde mit diesem Namen.')}
                onCreateNew={(query) => setNewCustomer(query)}
                createNewLabel={t('Neuen Kunden anlegen')}
                isLoading={customers.isLoading}
              />
              {customerId === null && (
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0"
                  onClick={() => setNewCustomer('')}
                >
                  {t('+ Neuen Kunden anlegen')}
                </Button>
              )}
            </section>

            <section className="space-y-1.5">
              <Label htmlFor="job-title">{t('Worum geht es? (optional)')}</Label>
              <Input
                id="job-title"
                value={title}
                placeholder={t('z. B. Bühnentechnik Stadtfest')}
                onChange={(event) => setTitle(event.target.value)}
              />
            </section>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="job-date">{t('Datum')}</Label>
                <Input
                  id="job-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('Einsatzort (optional)')}</Label>
                <EntityCombobox
                  items={(venues.data ?? []).map((venue) => ({ id: venue.id, label: venue.name }))}
                  value={venueId}
                  onChange={setVenueId}
                  placeholder={t('Einsatzort wählen…')}
                  isLoading={venues.isLoading}
                />
              </div>
            </section>

            <section className="space-y-1.5">
              <Label htmlFor="job-price">{t('Preis (optional)')}</Label>
              <div className="flex max-w-xs items-center gap-2">
                <Input
                  id="job-price"
                  inputMode="decimal"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
                <span className="whitespace-nowrap text-sm text-muted-foreground">
                  {t('€ netto')}
                </span>
              </div>
            </section>

            <section className="space-y-2">
              <Label>{t('Stand')}</Label>
              <ChoiceButtons
                label={t('Stand')}
                options={[
                  { value: 'confirmed', label: t('Zugesagt') },
                  { value: 'pending', label: t('Angefragt') }
                ]}
                value={status}
                onChange={setStatus}
              />
            </section>

            <section className="space-y-1.5">
              <Label htmlFor="job-notes">{t('Notiz (optional)')}</Label>
              <Textarea
                id="job-notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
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
            <Button size="lg" onClick={submit} disabled={create.isPending}>
              {create.isPending ? t('Wird gespeichert…') : t('Auftrag speichern')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GuestCreateDialog
        open={newCustomer !== null}
        prefillName={newCustomer ?? ''}
        onClose={() => setNewCustomer(null)}
        onCreated={(customer) => setCustomerId(customer.id)}
      />
    </>
  )
}
