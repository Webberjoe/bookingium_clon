import { useState } from 'react'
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
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { t } from '../../../../main/i18n/translate'
import { EMPTY_BLOCK, type BlockForm } from './blockForm'
import { ChoiceButtons } from './BookingFields'
import { useUnitColor } from './unitColor'

/** Branchenprofil (clone), rental edition: a unit's blocked period - new, changed or removed */
export function BlockDialog({ start, onClose }: { start: BlockForm | null; onClose: () => void }) {
  const utils = trpcReact.useUtils()
  const colorOf = useUnitColor()
  const units = trpcReact.rental.units.useQuery().data ?? []
  const [form, setForm] = useState<BlockForm>(EMPTY_BLOCK)
  const [opened, setOpened] = useState<BlockForm | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  if (start !== opened) {
    setOpened(start)
    setProblem(null)
    if (start) setForm(start)
  }
  const done = (message: string) => ({
    onSuccess: () => {
      void utils.rental.invalidate()
      toast.success(message)
      onClose()
    },
    onError: (error: { message: string }) => setProblem(error.message)
  })
  const save = trpcReact.rental.saveBlock.useMutation(done(t('Sperrzeit gespeichert')))
  const remove = trpcReact.rental.deleteBlock.useMutation(done(t('Sperrzeit entfernt')))

  const submit = (): void => {
    if (form.venueId === null) return setProblem(t('Bitte eine Unterkunft wählen.'))
    if (!form.from || !form.until) return setProblem(t('Bitte beide Tage eintragen.'))
    if (form.until <= form.from) {
      return setProblem(t('Die Unterkunft muss nach der ersten gesperrten Nacht wieder frei sein.'))
    }
    save.mutate({ ...form, venueId: form.venueId })
  }

  return (
    <Dialog open={start !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? t('Sperrzeit ändern') : t('Sperrzeit eintragen')}</DialogTitle>
          <DialogDescription>
            {t('In dieser Zeit wird nicht vermietet, z. B. Eigennutzung oder Renovierung.')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <ChoiceButtons
            label={t('Unterkunft')}
            options={units.map((unit) => ({
              value: unit.id,
              label: unit.name,
              color: colorOf(unit.id)
            }))}
            value={form.venueId}
            onChange={(venueId) => setForm({ ...form, venueId })}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="block-from">{t('Gesperrt ab')}</Label>
              <Input
                id="block-from"
                type="date"
                value={form.from}
                onChange={(event) => setForm({ ...form, from: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="block-until">{t('Wieder frei ab')}</Label>
              <Input
                id="block-until"
                type="date"
                min={form.from || undefined}
                value={form.until}
                onChange={(event) => setForm({ ...form, until: event.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="block-reason">{t('Grund (optional)')}</Label>
            <Input
              id="block-reason"
              value={form.reason}
              maxLength={200}
              placeholder={t('z. B. Renovierung')}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
            />
          </div>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
        </div>
        <DialogFooter>
          {form.id !== undefined && (
            <Button
              variant="ghost"
              className="mr-auto text-destructive"
              disabled={remove.isPending}
              onClick={() => form.id !== undefined && remove.mutate(form.id)}
            >
              {t('Sperrzeit entfernen')}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button onClick={submit} disabled={save.isPending}>
            {t('Speichern')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
