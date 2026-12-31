import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Note, NoteInput } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { NoteDialog } from './NoteDialog'
import { Notes } from './Notes'

/** The notes about a company or a customer, on its page; a new one is linked to it */
export function NotesAbout({
  notes,
  about
}: {
  notes: Note[]
  about: Partial<Pick<NoteInput, 'companyId' | 'customerId'>>
}) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<{ note: Note | null } | null>(null)
  return (
    <div className="space-y-4">
      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('Noch keine Notiz dazu.')}</p>
      ) : (
        <Notes
          notes={notes}
          onOpen={(note) => setOpen({ note })}
          onLink={({ tab, note }) =>
            void navigate({
              to: '/events/$eventId',
              params: { eventId: String(note.projectId) },
              search: { tab: tab === 'overview' ? undefined : tab }
            })
          }
        />
      )}
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={() => setOpen({ note: null })}
      >
        <Plus className="h-4 w-4" />
        {t('Neue Notiz')}
      </Button>
      {open && (
        <NoteDialog
          note={open.note}
          preset={open.note ? undefined : about}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}
