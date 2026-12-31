import { useId, useState } from 'react'
import { Label } from '@/components/ui/label'
import { MultiSelect } from '@/components/ui/multi-select'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import { taskProblem, type ProjectData, type Task } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { Check, EntryDialog, TextField } from './EntryDialog'
import { useAfterChange } from './useAfterChange'
import { PHASES, TASK_PROBLEMS } from './labels'

/** Branchenprofil (clone), construction edition: one Vorgang or milestone, planned and actual */
export function TaskDialog({
  projectId,
  data,
  task,
  onClose,
  children
}: {
  projectId: number
  data: ProjectData
  task: Task | null
  onClose: () => void
  children?: React.ReactNode
}) {
  const [form, setForm] = useState({
    name: task?.name ?? '',
    phase: task?.phase ?? '',
    milestone: task?.milestone ?? false,
    plannedStart: task?.plannedStart ?? localIsoDate(),
    plannedEnd: task?.plannedEnd ?? '',
    actualStart: task?.actualStart ?? '',
    actualEnd: task?.actualEnd ?? '',
    expectedStart: task?.expectedStart ?? '',
    expectedEnd: task?.expectedEnd ?? '',
    progress: String(task?.progress ?? 0),
    predecessorIds: task?.predecessorIds ?? [],
    partyId: task?.partyId ?? null
  })
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()
  const after = useAfterChange(onClose)
  const save = trpcReact.construction.saveTask.useMutation(after)
  const remove = trpcReact.construction.deleteTask.useMutation(after)
  const set = (changes: Partial<typeof form>): void => setForm({ ...form, ...changes })
  const phases = [...new Set([...PHASES, ...data.tasks.map((other) => other.phase)])].filter(
    Boolean
  )

  const submit = (): void => {
    if (!form.name.trim()) return setProblem(t('Bitte eine Bezeichnung eintragen.'))
    const plannedEnd = form.milestone ? form.plannedStart : form.plannedEnd
    if (!form.plannedStart || !plannedEnd) {
      return setProblem(t('Bitte den geplanten Beginn und das geplante Ende eintragen.'))
    }
    const progress = form.actualEnd ? 100 : Number(form.progress || 0)
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
      return setProblem(t('Fortschritt bitte als ganze Zahl von 0 bis 100.'))
    }
    const actualEnd = form.actualEnd || null
    const input = {
      ...form,
      id: task?.id ?? null,
      projectId,
      plannedEnd,
      // A milestone is reached on one day
      actualStart: (form.milestone ? form.actualEnd : form.actualStart) || null,
      actualEnd,
      expectedStart: (!form.actualStart && form.expectedStart) || null,
      // A milestone is expected on one day, too
      expectedEnd: (form.milestone ? form.expectedStart : form.expectedEnd) || null,
      progress: form.milestone && !actualEnd ? 0 : progress
    }
    const wrong = taskProblem(input)
    if (wrong) return setProblem(TASK_PROBLEMS[wrong])
    setProblem(null)
    save.mutate(input)
  }
  const date = (
    key:
      | 'plannedStart'
      | 'plannedEnd'
      | 'expectedStart'
      | 'expectedEnd'
      | 'actualStart'
      | 'actualEnd',
    label: string,
    hint?: string
  ) => (
    <TextField
      label={label}
      hint={hint}
      type="date"
      value={form[key]}
      onChange={(day) => set({ [key]: day })}
    />
  )

  return (
    <EntryDialog
      title={task ? task.name : t('Neuer Vorgang')}
      description={t('Soll bleibt stehen, Ist und Prognose werden damit verglichen.')}
      problem={problem}
      saving={save.isPending || remove.isPending}
      onSave={submit}
      onClose={onClose}
      onDelete={task ? () => remove.mutate(task.id) : undefined}
      deleteQuestion={t('Vorgang „{{name}}“ löschen?', { name: task?.name ?? '' })}
    >
      <TextField
        label={t('Vorgang')}
        value={form.name}
        autoFocus
        placeholder={t('z. B. Fenster einbauen')}
        onChange={(name) => set({ name })}
      />
      <TextField
        label={t('Bauphase')}
        value={form.phase}
        suggestions={phases}
        placeholder={t('z. B. Rohbau')}
        onChange={(phase) => set({ phase })}
      />
      <Check
        label={t('Meilenstein, ein einzelner Termin')}
        checked={form.milestone}
        onChange={(milestone) => set({ milestone })}
      />
      {form.milestone ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {date('plannedStart', t('Soll'))}
          {date('actualEnd', t('Erreicht am'))}
          {!form.actualEnd &&
            date('expectedStart', t('Erwartet am'), t('Nur wenn es vom Soll abweicht'))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {date('plannedStart', t('Soll: Beginn'))}
            {date('plannedEnd', t('Soll: Ende'))}
            {date('actualStart', t('Ist: Beginn'))}
            {date('actualEnd', t('Ist: Ende'))}
            {!form.actualEnd && !form.actualStart && date('expectedStart', t('Erwartet: Beginn'))}
            {!form.actualEnd &&
              date(
                'expectedEnd',
                t('Erwartet: Ende'),
                t('Leer lassen, wenn es so lange dauert wie geplant')
              )}
          </div>
          {!form.actualEnd && (
            <TextField
              label={t('Fortschritt in %')}
              type="number"
              min={0}
              max={100}
              step={5}
              className="w-28 tabular-nums"
              value={form.progress}
              onChange={(progress) => set({ progress })}
            />
          )}
        </>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-before`}>{t('Beginnt nach')}</Label>
        <MultiSelect
          id={`${id}-before`}
          value={form.predecessorIds.map(String)}
          onChange={(ids) => set({ predecessorIds: ids.map(Number) })}
          options={data.tasks
            .filter((other) => other.id !== task?.id)
            .map((other) => ({ value: String(other.id), label: other.name }))}
          placeholder={t('Keinem anderen Vorgang')}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-party`}>{t('Zuständig')}</Label>
        <SearchableSelect
          id={`${id}-party`}
          value={form.partyId}
          onChange={(partyId) => set({ partyId })}
          options={data.parties.map((party) => ({
            value: party.id,
            label: party.name,
            hint: party.role
          }))}
          emptyText={t('Beteiligte legen Sie im Reiter „Organisation“ an.')}
          noneLabel={t('Niemand')}
        />
      </div>
      {children}
    </EntryDialog>
  )
}
