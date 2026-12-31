import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BrickWall, Building2, CalendarRange, Coins, UserRound, Users } from 'lucide-react'
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { Input } from '@/components/ui/input'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { isOverdue, NoteKind, type Note } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { useAfterChange } from './useAfterChange'
import { BAD_TEXT, NOTE_KIND_LABELS, shortDay, type ProjectTab } from './labels'
import { groupNotes, type NoteView } from './noteGroups'

const ABOUT =
  'mt-1 inline-flex items-center gap-1.5 rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export type NoteLink = { tab: ProjectTab; note: Note }

/**
 * Branchenprofil (clone), construction edition: notes as a site diary reads - the day on the left,
 * what was written beside it - or arranged by what is to do or by project. What a note is about
 * is a link to it.
 */
export function Notes({
  notes,
  inProject = false,
  onOpen,
  onLink
}: {
  notes: Note[]
  /** On a project's page: no project names, no arranging by project */
  inProject?: boolean
  onOpen: (note: Note) => void
  onLink: (link: NoteLink) => void
}) {
  const [view, setView] = useState<NoteView>('day')
  const [kind, setKind] = useState<NoteKind | null>(null)
  const [search, setSearch] = useState('')
  const today = localIsoDate()
  const words = search.trim().toLowerCase()
  const shown = notes.filter(
    (note) =>
      (kind === null || note.kind === kind) &&
      [
        note.title,
        note.text,
        note.projectName,
        note.taskName,
        note.costName,
        note.partyName,
        note.companyName,
        note.customerName
      ]
        .join('\n')
        .toLowerCase()
        .includes(words)
  )
  const groups = groupNotes(shown, view, today)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ChoiceButtons<NoteView>
          label={t('Gliederung')}
          options={[
            { value: 'day', label: t('Nach Datum') },
            { value: 'todo', label: t('Zu erledigen') },
            ...(inProject ? [] : [{ value: 'project' as const, label: t('Nach Projekt') }])
          ]}
          value={view}
          onChange={setView}
        />
        <div className="ml-auto flex flex-wrap gap-3">
          <SearchableSelect
            aria-label={t('Art')}
            className="w-44"
            value={kind}
            onChange={setKind}
            options={NoteKind.options.map((value) => ({ value, label: NOTE_KIND_LABELS[value] }))}
            placeholder={t('Alle Arten')}
            noneLabel={t('Alle Arten')}
          />
          <Input
            type="search"
            className="w-56"
            aria-label={t('Notizen durchsuchen')}
            placeholder={t('Suchen…')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="py-8 text-[15px] text-muted-foreground">
          {view === 'todo' && !words && kind === null
            ? t('Nichts zu erledigen.')
            : t('Keine Notiz passt zur Auswahl.')}
        </p>
      ) : (
        <div className="divide-y border-t">
          {groups.map((group) => (
            <section
              key={group.key}
              aria-label={[group.title, group.hint].filter(Boolean).join(', ')}
              className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[11rem_1fr]"
            >
              <h3 className="md:pt-1">
                <span className={cn('block text-[15px] font-semibold', group.late && BAD_TEXT)}>
                  {group.title}
                </span>
                {group.hint && (
                  <span className="block text-sm font-normal text-muted-foreground">
                    {group.hint}
                  </span>
                )}
              </h3>
              <ul className="space-y-1">
                {group.notes.map((note) => (
                  <NoteEntry
                    key={note.id}
                    note={note}
                    today={today}
                    showDay={view !== 'day'}
                    showProject={!inProject && view !== 'project'}
                    onOpen={onOpen}
                    onLink={onLink}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function NoteEntry({
  note,
  today,
  showDay,
  showProject,
  onOpen,
  onLink
}: {
  note: Note
  today: string
  showDay: boolean
  showProject: boolean
  onOpen: (note: Note) => void
  onLink: (link: NoteLink) => void
}) {
  const links = [
    { tab: 'overview', icon: BrickWall, text: showProject ? note.projectName : null },
    { tab: 'schedule', icon: CalendarRange, text: note.taskName },
    { tab: 'costs', icon: Coins, text: note.costName },
    { tab: 'organisation', icon: Users, text: note.partyName }
  ] as const
  const done = note.doneAt !== null
  return (
    <li className="grid grid-cols-[1.25rem_1fr] gap-x-3 rounded-md px-2 py-2 hover:bg-muted/50">
      <span className="pt-0.5">{note.todo && <DoneBox note={note} />}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <button
            type="button"
            onClick={() => onOpen(note)}
            className={cn(
              'rounded-sm text-left text-[15px] font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              done && 'text-muted-foreground line-through'
            )}
          >
            {note.title}
          </button>
          {note.kind !== 'note' && note.title !== NOTE_KIND_LABELS[note.kind] && (
            <span className="text-sm text-muted-foreground">{NOTE_KIND_LABELS[note.kind]}</span>
          )}
          <span className="ml-auto text-sm tabular-nums text-muted-foreground">
            {note.todo && note.dueDate !== null ? (
              <span className={cn(isOverdue(note, today) && `font-medium ${BAD_TEXT}`)}>
                {t('bis {{date}}', { date: shortDay(note.dueDate) })}
              </span>
            ) : (
              showDay && shortDay(note.day)
            )}
          </span>
        </div>
        {note.text && (
          <p className="mt-0.5 max-w-[75ch] whitespace-pre-line text-sm leading-6">{note.text}</p>
        )}
        <div className="flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
          {links.map(
            ({ tab, icon: Icon, text }) =>
              text && (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onLink({ tab, note })}
                  className={ABOUT}
                >
                  <Icon aria-hidden className="h-3.5 w-3.5" />
                  {text}
                </button>
              )
          )}
          {note.companyId !== null && (
            <Link
              to="/companies/$companyId"
              params={{ companyId: String(note.companyId) }}
              className={ABOUT}
            >
              <Building2 aria-hidden className="h-3.5 w-3.5" />
              {note.companyName}
            </Link>
          )}
          {note.customerId !== null && (
            <Link to="/band/$bandId" params={{ bandId: String(note.customerId) }} className={ABOUT}>
              <UserRound aria-hidden className="h-3.5 w-3.5" />
              {note.customerName}
            </Link>
          )}
        </div>
      </div>
    </li>
  )
}

export function DoneBox({ note }: { note: Pick<Note, 'id' | 'title' | 'doneAt'> }) {
  const setDone = trpcReact.construction.setNoteDone.useMutation(useAfterChange())
  return (
    <input
      type="checkbox"
      className="h-4 w-4 cursor-pointer accent-primary"
      aria-label={t('„{{name}}“ erledigt', { name: note.title })}
      checked={note.doneAt !== null}
      disabled={setDone.isPending}
      onChange={(event) => setDone.mutate({ id: note.id, done: event.target.checked })}
    />
  )
}
