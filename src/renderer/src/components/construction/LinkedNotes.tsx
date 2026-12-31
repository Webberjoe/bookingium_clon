import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Note } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { shortDay } from './labels'
import { DoneBox } from './Notes'

/** The notes about one Vorgang, cost line or place, in its window */
export function LinkedNotes({
  notes,
  onOpen,
  onAdd
}: {
  notes: Note[]
  onOpen: (note: Note) => void
  onAdd: () => void
}) {
  return (
    <section aria-label={t('Notizen')} className="border-t pt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{t('Notizen')}</h3>
        <Button type="button" size="sm" variant="ghost" className="gap-1.5" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" />
          {t('Neue Notiz')}
        </Button>
      </div>
      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('Noch keine Notiz dazu.')}</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {notes.map((note) => (
            <li key={note.id} className="grid grid-cols-[1.25rem_1fr_auto] gap-x-2 text-sm">
              <span className="pt-0.5">{note.todo && <DoneBox note={note} />}</span>
              <button
                type="button"
                className={cn(
                  'truncate rounded-sm text-left underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  note.doneAt !== null && 'text-muted-foreground line-through'
                )}
                onClick={() => onOpen(note)}
              >
                {note.title}
              </button>
              <span className="tabular-nums text-muted-foreground">
                {shortDay(note.dueDate ?? note.day)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
