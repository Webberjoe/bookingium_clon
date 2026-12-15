import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { cn, formatShortDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { TourPaperKind, type TourPaperDto } from '../../../../main/api/schemas/event_step.schema'
import { TOUR_PAPER_LABELS } from './tourPaperLabels'
import { t } from '../../../../main/i18n/translate'
import { localIsoDate } from '../../../../main/utils/localDate'

/**
 * Papers a tour abroad needs (A1, visa, carnet, work permit …). Once all are ticked, the tour's
 * shows abroad have no open "Auslandspapiere" point, so nobody ticks them show by show.
 */
export function TourPapers({ tour }: { tour: string }) {
  const utils = trpcReact.useUtils()
  const papers = trpcReact.eventStep.tourPapers.useQuery({ tour })
  const [kind, setKind] = useState<TourPaperKind>('a1')
  const [note, setNote] = useState('')
  const [dueDate, setDueDate] = useState('')

  const saved = (next: TourPaperDto[]) => {
    utils.eventStep.tourPapers.setData({ tour }, next)
    void utils.dashboard.openItems.invalidate()
  }
  const failed = (error: { message: string }) =>
    toast.error(t('Papier konnte nicht gespeichert werden'), { description: error.message })
  const add = trpcReact.eventStep.addTourPaper.useMutation({
    onSuccess: (next) => {
      saved(next)
      setNote('')
      setDueDate('')
    },
    onError: failed
  })
  const setDone = trpcReact.eventStep.setTourPaperDone.useMutation({
    onSuccess: saved,
    onError: failed
  })
  const remove = trpcReact.eventStep.deleteTourPaper.useMutation({
    onSuccess: saved,
    onError: failed
  })

  const list = papers.data ?? []
  const today = localIsoDate()
  const open = list.filter((paper) => !paper.doneAt).length

  return (
    <section className="mt-6 space-y-3 rounded-lg border p-4" aria-label={t('Auslandspapiere')}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="font-semibold">{t('Auslandspapiere')}</h3>
        <p className="text-sm text-muted-foreground">
          {list.length === 0
            ? t(
                'Für Shows im Ausland: A1, Visum, Carnet, Arbeitserlaubnis. Sind alle erledigt, entfällt der offene Punkt bei jeder Show der Tour.'
              )
            : open === 0
              ? t('Alle erledigt.')
              : t('{{open}} von {{total}} offen', { open, total: list.length })}
        </p>
      </div>

      {list.length > 0 && (
        <ul className="divide-y rounded border">
          {list.map((paper) => (
            <li key={paper.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={paper.doneAt !== null}
                disabled={setDone.isPending}
                aria-label={t('{{label}} erledigt', { label: TOUR_PAPER_LABELS[paper.kind] })}
                onChange={(event) => setDone.mutate({ id: paper.id, done: event.target.checked })}
              />
              <span
                className={cn('font-medium', paper.doneAt && 'text-muted-foreground line-through')}
              >
                {TOUR_PAPER_LABELS[paper.kind]}
              </span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{paper.note}</span>
              {paper.dueDate && (
                <span
                  className={cn(
                    'whitespace-nowrap text-xs',
                    !paper.doneAt && paper.dueDate < today
                      ? 'text-destructive'
                      : 'text-muted-foreground'
                  )}
                >
                  {t('bis {{date}}', { date: formatShortDate(paper.dueDate) })}
                </span>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="hover:text-destructive"
                aria-label={t('{{label}} entfernen', { label: TOUR_PAPER_LABELS[paper.kind] })}
                disabled={remove.isPending}
                onClick={() => remove.mutate(paper.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate({ tour, kind, note, dueDate: dueDate || null })
        }}
      >
        <Select value={kind} onValueChange={(value) => setKind(value as TourPaperKind)}>
          <SelectTrigger className="w-48" aria-label={t('Art des Papiers')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TourPaperKind.options.map((option) => (
              <SelectItem key={option} value={option}>
                {TOUR_PAPER_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="w-64"
          placeholder={t('Wofür, z. B. „Schweiz, alle Musiker“')}
          aria-label={t('Notiz')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <Input
          type="date"
          className="w-40"
          aria-label={t('Fällig bis')}
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
        <Button type="submit" size="sm" variant="outline" disabled={add.isPending}>
          <Plus className="h-4 w-4" />
          {t('Hinzufügen')}
        </Button>
      </form>
    </section>
  )
}
