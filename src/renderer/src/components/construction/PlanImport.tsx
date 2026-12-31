import { useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import type { ImportPlanResult } from '../../../../main/construction/importPlan'
import type { PlanProblem, PlanTask } from '../../../../main/construction/projectPlan'
import { addDaysIso } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'
import { Check, EntryDialog } from './EntryDialog'
import { fullDay, shortDay } from './labels'
import { scheduleScale } from './scheduleScale'
import { useAfterChange } from './useAfterChange'

const PROBLEMS: Record<PlanProblem, string> = {
  not_project: t('Das ist kein Plan aus MS Project. Passend sind .mpp und die XML-Datei daraus.'),
  old_version: t(
    'Die Datei stammt aus einer Version vor Project 2010. Bitte in Project als XML speichern und diese Datei einlesen.'
  ),
  password: t('Die Datei hat ein Kennwort. Bitte in Project ohne Kennwort speichern.'),
  damaged: t('Die Datei ist beschädigt oder unvollständig.'),
  empty: t('In der Datei steht kein Vorgang mit Terminen.')
}

type Plan = { file: string; tasks: PlanTask[]; changes: ImportPlanResult }

/** Branchenprofil (clone), construction edition: pick an MS Project plan, look at it, take it over */
export function PlanImport({ projectId }: { projectId: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [reading, setReading] = useState(false)
  const preview = trpcReact.construction.previewPlan.useMutation()

  const pick = async (file: File): Promise<void> => {
    setReading(true)
    try {
      // The reader is only loaded when somebody has a plan
      const { PlanError, readPlan } = await import('../../../../main/construction/projectPlan')
      const bytes = new Uint8Array(await file.arrayBuffer())
      let tasks: PlanTask[]
      try {
        tasks = readPlan(bytes)
      } catch (error) {
        toast.error(t('„{{file}}“ lässt sich nicht einlesen', { file: file.name }), {
          description: PROBLEMS[error instanceof PlanError ? error.problem : 'damaged']
        })
        return
      }
      setPlan({
        file: file.name,
        tasks,
        changes: await preview.mutateAsync({ projectId, tasks })
      })
    } catch (error) {
      toast.error(t('„{{file}}“ lässt sich nicht einlesen', { file: file.name }), {
        description: error instanceof Error ? error.message : undefined
      })
    } finally {
      setReading(false)
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".mpp,.xml"
        hidden
        data-testid="plan-file"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // The same file again, saved anew in Project, counts as a change
          event.target.value = ''
          if (file) void pick(file)
        }}
      />
      <Button
        variant="outline"
        className="gap-1.5"
        disabled={reading}
        onClick={() => input.current?.click()}
      >
        <FileUp className="h-4 w-4" />
        {reading ? t('Wird gelesen…') : t('MS Project einlesen')}
      </Button>
      {plan && <PlanDialog projectId={projectId} plan={plan} onClose={() => setPlan(null)} />}
    </>
  )
}

const earliest = (days: string[]): string => days.reduce((a, b) => (a < b ? a : b))
const latest = (days: string[]): string => days.reduce((a, b) => (a > b ? a : b))

function PlanDialog({
  projectId,
  plan,
  onClose
}: {
  projectId: number
  plan: Plan
  onClose: () => void
}) {
  const { tasks, changes } = plan
  const [dates, setDates] = useState<'keep' | 'replace'>('keep')
  const [addPeople, setAddPeople] = useState(true)
  const after = useAfterChange(onClose)
  const save = trpcReact.construction.importPlan.useMutation({
    ...after,
    onSuccess: ({ added, updated }) => {
      after.onSuccess()
      toast.success(t('Plan übernommen'), {
        description: t('{{added}} neu, {{updated}} aktualisiert', { added, updated })
      })
    }
  })
  const phases = [...new Set(tasks.map((task) => task.phase))].map((name) => {
    const own = tasks.filter((task) => task.phase === name)
    return {
      name,
      count: own.length,
      start: earliest(own.map((task) => task.start)),
      end: latest(own.map((task) => task.end))
    }
  })
  const start = earliest(phases.map((phase) => phase.start))
  const end = latest(phases.map((phase) => phase.end))
  const scale = scheduleScale([start, end])
  const facts = [
    changes.updated > 0
      ? t('{{added}} neue Vorgänge, {{updated}} werden aktualisiert.', {
          added: changes.added,
          updated: changes.updated
        })
      : null,
    changes.missing > 0
      ? t(
          '{{count}} früher eingelesene Vorgänge stehen nicht mehr im Plan. Sie bleiben hier, bis Sie sie löschen.',
          { count: changes.missing }
        )
      : null,
    tasks.some((task) => task.baseline !== null)
      ? t('Der Basisplan der Datei wird zum Soll, abweichende Termine zur Prognose.')
      : null,
    t('Kosten, Notizen und Kalender der Datei werden nicht übernommen.')
  ].filter((fact) => fact !== null)

  return (
    <EntryDialog
      title={t('Plan aus MS Project')}
      description={plan.file}
      problem={null}
      saving={save.isPending}
      saveLabel={t('Übernehmen')}
      onSave={() => save.mutate({ projectId, tasks, keepPlanned: dates === 'keep', addPeople })}
      onClose={onClose}
    >
      <p className="text-[15px]">
        {tasks.length === 1 ? t('1 Vorgang') : t('{{count}} Vorgänge', { count: tasks.length })},{' '}
        <span className="tabular-nums">
          {fullDay(start)} – {fullDay(end)}
        </span>
      </p>
      <ul className="max-h-64 space-y-2 overflow-y-auto pr-1" aria-label={t('Bauphasen im Plan')}>
        {phases.map((phase) => (
          <li
            key={phase.name}
            className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm"
            title={`${shortDay(phase.start)} – ${shortDay(phase.end)}`}
          >
            <span className="truncate">{phase.name || t('Ohne Bauphase')}</span>
            <span className="relative h-2">
              <span
                className="absolute inset-y-0 min-w-1 rounded-sm bg-foreground/25"
                style={{
                  left: `${scale.at(phase.start)}%`,
                  width: `${scale.at(addDaysIso(phase.end, 1)) - scale.at(phase.start)}%`
                }}
              />
            </span>
            <span className="text-right tabular-nums text-muted-foreground">{phase.count}</span>
          </li>
        ))}
      </ul>
      {changes.updated > 0 && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{t('Geänderte Termine')}</p>
          <ChoiceButtons
            label={t('Geänderte Termine')}
            options={[
              { value: 'keep', label: t('Als Prognose, Soll bleibt') },
              { value: 'replace', label: t('Als neues Soll') }
            ]}
            value={dates}
            onChange={setDates}
          />
        </div>
      )}
      {changes.people > 0 && (
        <Check
          label={
            changes.people === 1
              ? t('1 Zuständigen aus dem Plan als Beteiligten anlegen')
              : t('{{count}} Zuständige aus dem Plan als Beteiligte anlegen', {
                  count: changes.people
                })
          }
          checked={addPeople}
          onChange={setAddPeople}
        />
      )}
      <ul className="space-y-1 text-sm text-muted-foreground">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </EntryDialog>
  )
}
