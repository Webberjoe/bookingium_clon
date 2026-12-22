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
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { MAX_REPEATS, repeatDates, type JobRhythm } from '../../../../main/rental/job'
import { t, uiLocale } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), general edition: the same job on other days - once, or in a rhythm up
 * to a day. Every day is listed before anything is stored, and one can be left out.
 */
export function RepeatJobDialog({
  job,
  onClose
}: {
  job: { id: number; name: string; date: string }
  onClose: () => void
}) {
  const utils = trpcReact.useUtils()
  const [rhythm, setRhythm] = useState<JobRhythm | 'once'>('week')
  const [until, setUntil] = useState('')
  const [left, setLeft] = useState<string[]>([])
  const repeat = trpcReact.rental.repeatJob.useMutation({
    onSuccess: ({ created, skipped }) => {
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      toast.success(
        created === 1
          ? t('1 Auftrag angelegt')
          : t('{{count}} Aufträge angelegt', { count: created }),
        skipped > 0 ? { description: t('{{count}} gab es schon.', { count: skipped }) } : undefined
      )
      onClose()
    },
    onError: (error) =>
      toast.error(t('Auftrag konnte nicht gespeichert werden'), { description: error.message })
  })
  const all =
    until === '' || until === job.date
      ? []
      : rhythm === 'once'
        ? [until]
        : repeatDates(job.date, rhythm, until)
  const days = all.filter((day) => !left.includes(day))

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('Auftrag wiederholen')}</DialogTitle>
          <DialogDescription>
            {t(
              'Kunde, Ort, Uhrzeit, Positionen und Preis werden übernommen. Jeder Termin wird ein eigener Auftrag.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <ChoiceButtons
            label={t('Rhythmus')}
            options={[
              { value: 'once', label: t('Einmal') },
              { value: 'week', label: t('Jede Woche') },
              { value: 'two_weeks', label: t('Alle 2 Wochen') },
              { value: 'four_weeks', label: t('Alle 4 Wochen') },
              { value: 'month', label: t('Jeden Monat') }
            ]}
            value={rhythm}
            onChange={setRhythm}
          />
          <div className="space-y-1.5">
            <Label htmlFor="repeat-until">{rhythm === 'once' ? t('Am') : t('Bis')}</Label>
            <Input
              id="repeat-until"
              type="date"
              className="max-w-44"
              value={until}
              onChange={(event) => setUntil(event.target.value)}
            />
          </div>
          {until !== '' && all.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t('Bis dahin gibt es keinen weiteren Termin.')}
            </p>
          )}
          {all.length > 0 && (
            <ul className="grid max-h-56 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto text-sm">
              {all.map((day) => (
                <li key={day}>
                  <label className="flex cursor-pointer items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={!left.includes(day)}
                      onChange={(event) =>
                        setLeft(
                          event.target.checked
                            ? left.filter((item) => item !== day)
                            : [...left, day]
                        )
                      }
                    />
                    {new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
                      weekday: 'short',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    })}
                  </label>
                </li>
              ))}
            </ul>
          )}
          {all.length === MAX_REPEATS && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              {t('Höchstens {{count}} Termine auf einmal.', { count: MAX_REPEATS })}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button
            disabled={days.length === 0 || repeat.isPending}
            onClick={() => repeat.mutate({ dealMemoId: job.id, dates: days })}
          >
            {days.length === 1
              ? t('1 Auftrag anlegen')
              : t('{{count}} Aufträge anlegen', { count: days.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
