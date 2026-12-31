import { useState } from 'react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { FileText, Plus } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageErrorState } from '@/components/load-states'
import { CostDashboard } from '@/components/construction/CostDashboard'
import { CostDialog } from '@/components/construction/CostDialog'
import type { Editing } from '@/components/construction/editing'
import {
  isProjectTab,
  PROJECT_TABS,
  euros,
  shortDay,
  TAB_LABELS,
  wholeEuros,
  type ProjectTab
} from '@/components/construction/labels'
import { InvoiceDialog } from '@/components/construction/InvoiceDialog'
import { LinkedEntries } from '@/components/construction/LinkedEntries'
import { LinkedNotes } from '@/components/construction/LinkedNotes'
import { NoteDialog } from '@/components/construction/NoteDialog'
import { Notes, type NoteLink } from '@/components/construction/Notes'
import { OrgChart, type Duty } from '@/components/construction/OrgChart'
import { PartyDialog } from '@/components/construction/PartyDialog'
import { PlanImport } from '@/components/construction/PlanImport'
import { Schedule } from '@/components/construction/Schedule'
import { TaskDialog } from '@/components/construction/TaskDialog'
import GeneralJobPage from '@/pages/general/GeneralJobPage'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import {
  costSums,
  forecastTasks,
  isOpenTodo,
  tasksOfCost,
  type Cost,
  type Party,
  type ProjectData,
  type Task
} from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'

/** What someone involved has to do with the project, out of its other parts */
function dutiesOf(data: ProjectData): (party: Party) => Duty[] {
  const forecasts = forecastTasks(data.tasks, localIsoDate())
  return (party) => {
    const tasks = data.tasks.filter((task) => task.partyId === party.id)
    const late = tasks.filter((task) => {
      const { state, delay } = forecasts.get(task.id)!
      return state !== 'done' && delay > 0
    }).length
    const { awardedCents } = costSums(data.costs.filter((cost) => cost.partyId === party.id))
    const todos = data.notes.filter((note) => note.partyId === party.id && isOpenTodo(note)).length
    return [
      ...(late > 0
        ? [
            {
              text:
                late === 1 ? t('1 Vorgang in Verzug') : t('{{late}} Vorgänge in Verzug', { late }),
              bad: true
            }
          ]
        : tasks.length > 0
          ? [
              {
                text:
                  tasks.length === 1
                    ? t('1 Vorgang')
                    : t('{{count}} Vorgänge', { count: tasks.length })
              }
            ]
          : []),
      ...(awardedCents > 0
        ? [{ text: t('{{amount}} beauftragt', { amount: wholeEuros(awardedCents) }) }]
        : []),
      ...(todos > 0
        ? [
            {
              text: todos === 1 ? t('1 Punkt offen') : t('{{count}} Punkte offen', { count: todos })
            }
          ]
        : [])
    ]
  }
}

const ADD: Record<Exclude<ProjectTab, 'overview'>, { label: string; editing: Editing }> = {
  schedule: { label: t('Vorgang'), editing: { type: 'task', entry: null } },
  costs: { label: t('Kostenposition'), editing: { type: 'cost', entry: null } },
  organisation: { label: t('Stelle'), editing: { type: 'party', entry: null } },
  notes: { label: t('Notiz'), editing: { type: 'note', entry: null } }
}

const EMPTY: Record<Exclude<ProjectTab, 'overview'>, string> = {
  schedule: t(
    'Noch kein Terminplan. Mit den ersten Vorgängen und ihren Soll-Terminen entsteht er von selbst, gegliedert nach Bauphasen. Einen fertigen Plan aus MS Project können Sie einlesen.'
  ),
  costs: t(
    'Noch keine Kosten. Tragen Sie je Gewerk das Budget ein; Aufträge, Nachträge und Rechnungen kommen dazu, sobald es sie gibt.'
  ),
  organisation: t(
    'Noch niemand eingetragen. Beginnen Sie mit dem Bauherrn, dann kommen Planung, Bauleitung und Gewerke darunter.'
  ),
  notes: t(
    'Noch keine Notizen. Baubesprechung, Mangel oder Bautagebuch: Jede Notiz lässt sich mit Vorgang, Kosten und Beteiligten verknüpfen.'
  )
}

/**
 * Branchenprofil (clone), construction edition: a building project. The first tab is the job page
 * of the general edition (customer, price, invoices, documents); the others are the schedule,
 * costs, people and notes, linked to each other.
 */
export default function ConstructionProjectPage() {
  const { eventId } = useParams({ strict: false }) as { eventId?: string }
  const { tab: wanted } = useSearch({ strict: false }) as { tab?: string }
  const id = Number(eventId)
  const tab: ProjectTab = isProjectTab(wanted) ? wanted : 'overview'
  const navigate = useNavigate()
  const [editing, setEditing] = useState<Editing | null>(null)
  const valid = Number.isInteger(id) && id > 0
  const job = trpcReact.dealMemo.getById.useQuery(id, { enabled: valid })
  const project = trpcReact.construction.project.useQuery(id, { enabled: valid })
  const data = project.data

  const show = (next: string): void =>
    void navigate({
      to: '/events/$eventId',
      params: { eventId: String(id) },
      search: { tab: isProjectTab(next) && next !== 'overview' ? next : undefined }
    })
  // No such project: the job page says so
  if (!valid || (!job.isLoading && !job.data)) return <GeneralJobPage />

  const close = (): void => setEditing(null)
  const followLink = ({ tab: target, note }: NoteLink): void => {
    show(target)
    const task = data?.tasks.find((entry) => entry.id === note.taskId)
    const cost = data?.costs.find((entry) => entry.id === note.costId)
    const party = data?.parties.find((entry) => entry.id === note.partyId)
    if (target === 'schedule' && task) setEditing({ type: 'task', entry: task })
    if (target === 'costs' && cost) setEditing({ type: 'cost', entry: cost })
    if (target === 'organisation' && party) setEditing({ type: 'party', entry: party })
  }
  const linked = (key: 'taskId' | 'costId' | 'partyId', entryId: number): React.ReactNode => (
    <LinkedNotes
      notes={(data?.notes ?? []).filter((note) => note[key] === entryId)}
      onOpen={(note) => setEditing({ type: 'note', entry: note })}
      onAdd={() => setEditing({ type: 'note', entry: null, preset: { [key]: entryId } })}
    />
  )
  // Schedule and costs of the same work, each in the other's window
  const costsOf = (task: Task): React.ReactNode => (
    <LinkedEntries
      title={t('Kosten dazu')}
      entries={(data?.costs ?? [])
        .filter((cost) => tasksOfCost(cost, data!.tasks).some((other) => other.id === task.id))
        .map((cost) => ({
          id: cost.id,
          name: cost.name,
          detail: wholeEuros(costSums([cost]).forecastCents),
          onOpen: () => setEditing({ type: 'cost', entry: cost })
        }))}
    />
  )
  const workOf = (cost: Cost): React.ReactNode => {
    const forecasts = forecastTasks(data!.tasks, localIsoDate())
    return (
      <>
        <LinkedEntries
          title={t('Rechnungen')}
          empty={t('Noch keine Rechnung einzeln eingetragen.')}
          add={{
            label: t('Rechnung eintragen'),
            onAdd: () => setEditing({ type: 'invoice', entry: null, costId: cost.id })
          }}
          entries={data!.invoices
            .filter((invoice) => invoice.costId === cost.id)
            .map((invoice) => ({
              id: invoice.id,
              name: `${shortDay(invoice.day)}  ${invoice.number || t('Rechnung')}`,
              detail: euros(invoice.netCents),
              onOpen: () => setEditing({ type: 'invoice', entry: invoice, costId: cost.id })
            }))}
        />
        <LinkedEntries
          title={t('Vorgänge dazu')}
          entries={tasksOfCost(cost, data!.tasks).map((task) => {
            const { start, end } = forecasts.get(task.id)!
            return {
              id: task.id,
              name: task.name,
              detail: `${shortDay(start)} – ${shortDay(end)}`,
              onOpen: () => setEditing({ type: 'task', entry: task })
            }
          })}
        />
      </>
    )
  }
  const invoiced =
    editing?.type === 'invoice' ? data?.costs.find((cost) => cost.id === editing.costId) : undefined
  const filled = (part: Exclude<ProjectTab, 'overview'>): boolean =>
    data !== undefined &&
    { schedule: data.tasks, costs: data.costs, organisation: data.parties, notes: data.notes }[part]
      .length > 0

  return (
    <Tabs value={tab} onValueChange={show} className="flex min-h-full w-full min-w-0 flex-col">
      <div className="sticky top-0 z-20 border-b bg-background px-6 py-3 lg:px-8">
        <TabsList aria-label={t('Bereiche des Projekts')}>
          {PROJECT_TABS.map((name) => (
            <TabsTrigger key={name} value={name}>
              {TAB_LABELS[name]}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      <TabsContent value="overview" className="mt-0">
        <GeneralJobPage />
      </TabsContent>
      {tab !== 'overview' && (
        <TabsContent value={tab} className="mx-auto mt-0 w-full max-w-[90rem] p-6 lg:p-8">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-semibold tracking-tight">{job.data?.name}</h1>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/events/$eventId/report/print"
                params={{ eventId: String(id) }}
                className={buttonVariants({ variant: 'ghost' })}
              >
                <FileText className="h-4 w-4" />
                {t('Projektbericht')}
              </Link>
              {tab === 'schedule' && <PlanImport projectId={id} />}
              <Button className="gap-1.5" onClick={() => setEditing(ADD[tab].editing)}>
                <Plus className="h-4 w-4" />
                {ADD[tab].label}
              </Button>
            </div>
          </header>
          {project.isError ? (
            <PageErrorState error={project.error} onRetry={() => void project.refetch()} />
          ) : (
            data &&
            (!filled(tab) ? (
              <p className="max-w-[60ch] text-[15px] leading-6 text-muted-foreground">
                {EMPTY[tab]}
              </p>
            ) : tab === 'schedule' ? (
              <Schedule data={data} onOpen={setEditing} />
            ) : tab === 'costs' ? (
              <CostDashboard data={data} onOpen={setEditing} />
            ) : tab === 'organisation' ? (
              <OrgChart
                parties={data.parties}
                duties={dutiesOf(data)}
                onOpen={(entry) => setEditing({ type: 'party', entry })}
                onAdd={(parentId) => setEditing({ type: 'party', entry: null, parentId })}
              />
            ) : (
              <Notes
                notes={data.notes}
                inProject
                onOpen={(entry) => setEditing({ type: 'note', entry })}
                onLink={followLink}
              />
            ))
          )}
        </TabsContent>
      )}

      {data && editing?.type === 'party' && (
        <PartyDialog
          key={editing.entry?.id ?? 'new'}
          projectId={id}
          parties={data.parties}
          party={editing.entry}
          parentId={editing.parentId}
          onClose={close}
        >
          {editing.entry && linked('partyId', editing.entry.id)}
        </PartyDialog>
      )}
      {data && editing?.type === 'task' && (
        <TaskDialog
          key={editing.entry?.id ?? 'new'}
          projectId={id}
          data={data}
          task={editing.entry}
          onClose={close}
        >
          {editing.entry && costsOf(editing.entry)}
          {editing.entry && linked('taskId', editing.entry.id)}
        </TaskDialog>
      )}
      {data && editing?.type === 'cost' && (
        <CostDialog
          key={editing.entry?.id ?? 'new'}
          projectId={id}
          parties={data.parties}
          phases={[...new Set(data.tasks.map((task) => task.phase))].filter(Boolean)}
          cost={editing.entry}
          onClose={close}
        >
          {editing.entry && workOf(editing.entry)}
          {editing.entry && linked('costId', editing.entry.id)}
        </CostDialog>
      )}
      {editing?.type === 'invoice' && invoiced && (
        <InvoiceDialog
          cost={invoiced}
          invoice={editing.entry}
          party={data?.parties.find((party) => party.id === invoiced.partyId)}
          receiptId={editing.receiptId}
          onClose={() => setEditing({ type: 'cost', entry: invoiced })}
        />
      )}
      {editing?.type === 'note' && (
        <NoteDialog projectId={id} note={editing.entry} preset={editing.preset} onClose={close} />
      )}
    </Tabs>
  )
}
