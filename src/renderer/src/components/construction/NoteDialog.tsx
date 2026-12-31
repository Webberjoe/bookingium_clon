import { useId, useState } from 'react'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Textarea } from '@/components/ui/textarea'
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import { NoteKind, type Note, type NoteInput } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { Check, EntryDialog, TextField } from './EntryDialog'
import { useAfterChange } from './useAfterChange'
import { NOTE_KIND_LABELS } from './labels'

/**
 * Branchenprofil (clone), construction edition: a note with its day, project and what it is
 * about - a Vorgang, a cost line, someone involved. Any note can be a to-do as well.
 */
export function NoteDialog({
  projectId = null,
  note,
  preset,
  onClose
}: {
  /** The project a new note starts with; null on the page of all notes */
  projectId?: number | null
  note: Note | null
  preset?: Partial<
    Pick<NoteInput, 'taskId' | 'costId' | 'partyId' | 'companyId' | 'customerId' | 'todo'>
  >
  onClose: () => void
}) {
  const [form, setForm] = useState<NoteInput>({
    id: note?.id ?? null,
    projectId: note ? note.projectId : projectId,
    day: note?.day ?? localIsoDate(),
    kind: note?.kind ?? 'note',
    title: note?.title ?? '',
    text: note?.text ?? '',
    todo: note?.todo ?? false,
    dueDate: note?.dueDate ?? null,
    taskId: note?.taskId ?? null,
    costId: note?.costId ?? null,
    partyId: note?.partyId ?? null,
    companyId: note?.companyId ?? null,
    customerId: note?.customerId ?? null,
    ...preset
  })
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()
  const projects = trpcReact.construction.overview.useQuery()
  const linked = trpcReact.construction.project.useQuery(form.projectId ?? 0, {
    enabled: form.projectId !== null
  }).data
  const companies = trpcReact.company.getListItems.useQuery().data ?? []
  const customers = trpcReact.band.getListItems.useQuery().data ?? []
  const after = useAfterChange(onClose)
  const save = trpcReact.construction.saveNote.useMutation(after)
  const remove = trpcReact.construction.deleteNote.useMutation(after)
  const set = (changes: Partial<NoteInput>): void => setForm({ ...form, ...changes })

  const link = (
    key: 'taskId' | 'costId' | 'partyId' | 'companyId' | 'customerId',
    label: string,
    entries: ReadonlyArray<{ id: number; name: string }>
  ): React.ReactNode => (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <SearchableSelect
        id={`${id}-${key}`}
        value={form[key]}
        onChange={(value) => set({ [key]: value })}
        options={entries.map((entry) => ({ value: entry.id, label: entry.name }))}
        noneLabel={t('Keine')}
        placeholder={t('Keine')}
      />
    </div>
  )

  return (
    <EntryDialog
      title={note ? t('Notiz ändern') : t('Neue Notiz')}
      description={t('Eine Notiz erscheint überall dort, womit sie verknüpft ist.')}
      problem={problem}
      saving={save.isPending || remove.isPending}
      onSave={() => {
        if (!form.title.trim()) return setProblem(t('Bitte eine Überschrift eintragen.'))
        if (!form.day) return setProblem(t('Bitte das Datum eintragen.'))
        setProblem(null)
        save.mutate(form)
      }}
      onClose={onClose}
      onDelete={note ? () => remove.mutate(note.id) : undefined}
      deleteQuestion={t('Notiz „{{name}}“ löschen?', { name: note?.title ?? '' })}
    >
      <ChoiceButtons
        label={t('Art')}
        options={NoteKind.options.map((kind) => ({ value: kind, label: NOTE_KIND_LABELS[kind] }))}
        value={form.kind}
        onChange={(kind) => set({ kind })}
      />
      <TextField
        label={t('Überschrift')}
        value={form.title}
        autoFocus
        onChange={(title) => set({ title })}
      />
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-text`}>{t('Text')}</Label>
        <Textarea
          id={`${id}-text`}
          rows={4}
          value={form.text}
          onChange={(event) => set({ text: event.target.value })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={t('Datum')}
          type="date"
          value={form.day}
          onChange={(day) => set({ day })}
        />
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-project`}>{t('Projekt')}</Label>
          <SearchableSelect
            id={`${id}-project`}
            value={form.projectId}
            // What is linked belongs to the project before
            onChange={(value) =>
              set({
                projectId: value,
                taskId: null,
                costId: null,
                partyId: null,
                // A project brings its Auftraggeber along
                customerId: value === null ? form.customerId : null
              })
            }
            options={(projects.data ?? []).map((project) => ({
              value: project.id,
              label: project.name
            }))}
            noneLabel={t('Kein Projekt')}
            placeholder={t('Kein Projekt')}
          />
        </div>
      </div>
      <div className="flex min-h-9 flex-wrap items-center gap-x-6 gap-y-3">
        <Check
          label={t('Ist zu erledigen')}
          checked={form.todo}
          onChange={(todo) => set({ todo })}
        />
        {form.todo && (
          <label className="flex items-center gap-2 text-sm">
            {t('bis')}
            <input
              type="date"
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={form.dueDate ?? ''}
              onChange={(event) => set({ dueDate: event.target.value || null })}
            />
          </label>
        )}
      </div>
      {linked && (
        <div className="grid gap-4 sm:grid-cols-3">
          {link('taskId', t('Vorgang'), linked.tasks)}
          {link('costId', t('Kostenposition'), linked.costs)}
          {link('partyId', t('Beteiligte'), linked.parties)}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Someone involved stands for their company already */}
        {form.partyId === null && link('companyId', t('Firma'), companies)}
        {form.projectId === null && link('customerId', t('Auftraggeber'), customers)}
      </div>
    </EntryDialog>
  )
}
