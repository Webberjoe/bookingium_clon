import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageErrorState } from '@/components/load-states'
import { NoteDialog } from '@/components/construction/NoteDialog'
import { Notes } from '@/components/construction/Notes'
import { trpcReact } from '@/lib/trpc'
import type { Note } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'

/** Branchenprofil (clone), construction edition: the notes and to-dos of all projects */
export default function NotesPage() {
  const navigate = useNavigate()
  const notes = trpcReact.construction.notes.useQuery()
  const [open, setOpen] = useState<{ note: Note | null } | null>(null)
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t('Notizen')}</h1>
        <Button className="gap-1.5" onClick={() => setOpen({ note: null })}>
          <Plus className="h-4 w-4" />
          {t('Neue Notiz')}
        </Button>
      </header>
      {notes.isError ? (
        <PageErrorState error={notes.error} onRetry={() => void notes.refetch()} />
      ) : (
        notes.data &&
        (notes.data.length === 0 ? (
          <p className="max-w-[60ch] text-[15px] leading-6 text-muted-foreground">
            {t(
              'Noch keine Notizen. Hier stehen die Notizen aller Projekte, nach Tag, nach Fälligkeit oder nach Projekt.'
            )}
          </p>
        ) : (
          <Notes
            notes={notes.data}
            onOpen={(note) => setOpen({ note })}
            onLink={({ tab, note }) =>
              void navigate({
                to: '/events/$eventId',
                params: { eventId: String(note.projectId) },
                search: { tab: tab === 'overview' ? undefined : tab }
              })
            }
          />
        ))
      )}
      {open && <NoteDialog note={open.note} onClose={() => setOpen(null)} />}
    </div>
  )
}
