// Branchenprofil (clone), construction edition: the notes arranged by day, by what is to do or by
// project. Pure.
import { isOverdue, type Note } from '../../../../main/construction/project'
import { addDaysIso } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'
import { dayAndMonth, weekday } from './labels'

export type NoteView = 'day' | 'todo' | 'project'
export type NoteGroup = { key: string; title: string; hint?: string; late?: boolean; notes: Note[] }

export function groupNotes(notes: readonly Note[], view: NoteView, today: string): NoteGroup[] {
  if (view === 'todo') return todoGroups(notes, today)
  const groups = new Map<string, NoteGroup>()
  for (const note of notes) {
    const key = view === 'day' ? note.day : String(note.projectId)
    const group = groups.get(key) ?? {
      key,
      notes: [],
      ...(view === 'day'
        ? {
            title: note.day === today ? t('Heute') : weekday(note.day),
            hint:
              note.day.slice(0, 4) === today.slice(0, 4)
                ? dayAndMonth(note.day)
                : `${dayAndMonth(note.day)} ${note.day.slice(0, 4)}`
          }
        : { title: note.projectName ?? t('Kein Projekt') })
    }
    group.notes.push(note)
    groups.set(key, group)
  }
  // Notes come newest first; projects by name, notes without one last
  return view === 'day'
    ? [...groups.values()]
    : [...groups.values()].sort(
        (a, b) =>
          Number(a.key === 'null') - Number(b.key === 'null') || a.title.localeCompare(b.title)
      )
}

function todoGroups(notes: readonly Note[], today: string): NoteGroup[] {
  const todos = notes
    .filter((note) => note.todo)
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
  const open = todos.filter((note) => note.doneAt === null)
  const week = addDaysIso(today, 7)
  const due = (from: string, to: string) => (note: Note) =>
    note.dueDate !== null && note.dueDate >= from && note.dueDate <= to
  return [
    {
      key: 'late',
      title: t('Überfällig'),
      late: true,
      notes: open.filter((note) => isOverdue(note, today))
    },
    { key: 'today', title: t('Heute'), notes: open.filter(due(today, today)) },
    {
      key: 'week',
      title: t('Nächste 7 Tage'),
      notes: open.filter(due(addDaysIso(today, 1), week))
    },
    { key: 'later', title: t('Später'), notes: open.filter(due(addDaysIso(week, 1), '9999')) },
    { key: 'open', title: t('Ohne Termin'), notes: open.filter((note) => note.dueDate === null) },
    {
      key: 'done',
      title: t('Erledigt'),
      notes: todos
        .filter((note) => note.doneAt !== null)
        .sort((a, b) => b.doneAt!.localeCompare(a.doneAt!))
    }
  ].filter((group) => group.notes.length > 0)
}
