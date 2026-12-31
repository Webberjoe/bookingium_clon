import { useState } from 'react'
import { StickyNote, TriangleAlert } from 'lucide-react'
import { ChoiceButtons } from '@/components/rental/BookingFields'
import { localIsoDate } from '@/lib/followUps'
import { cn } from '@/lib/utils'
import {
  forecastTasks,
  phasesOf,
  type ProjectData,
  type Task,
  type TaskForecast
} from '../../../../main/construction/project'
import { addDaysIso } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'
import type { OpenEntry } from './editing'
import { BAD_TEXT, CERTAIN, delayText, EXPECTED, fullDay, shortDay } from './labels'
import { progressLine, scheduleScale, type Scale } from './scheduleScale'

type Row = {
  key: string
  name: string
  detail?: string
  notes?: number
  milestone: boolean
  plannedStart: string
  plannedEnd: string
  forecast: Pick<TaskForecast, 'start' | 'end' | 'delay' | 'state' | 'reached'>
  progress: number
  task?: Task
}

const ROW = 52
const HEAD = 40
/** Name, timeline, Soll, Ist / Prognose, Abweichung; in a narrow window without the dates */
const COLUMNS =
  'grid grid-cols-[12rem_minmax(16rem,1fr)_8rem] @5xl:grid-cols-[17rem_minmax(20rem,1fr)_9.5rem_9.5rem_8rem]'
const WIDE_ONLY = 'hidden @5xl:block'

/** January is named by its year: that fits where the month's name does */
const monthName = (day: string, january: boolean): string =>
  january
    ? day.slice(0, 4)
    : new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), { month: 'short' })

/**
 * Branchenprofil (clone), construction edition: the Bauzeitenplan. Every row has its plan (grey)
 * above what happened and what is expected (blue). The Fortschrittslinie runs down today and
 * swings left where the work is behind its plan, right where it is ahead - the way a
 * Bauleitung marks a schedule by hand.
 */
export function Schedule({ data, onOpen }: { data: ProjectData; onOpen: OpenEntry }) {
  const [view, setView] = useState<'tasks' | 'phases'>('tasks')
  const today = localIsoDate()
  const { tasks } = data
  const forecasts = forecastTasks(tasks, today)
  const phases = phasesOf(tasks, forecasts, today)
  const parties = new Map(data.parties.map((party) => [party.id, party.name]))
  const scale = scheduleScale([
    today,
    ...tasks.flatMap((task) => {
      const { start, end } = forecasts.get(task.id)!
      return [task.plannedStart, task.plannedEnd, start, end]
    })
  ])

  const taskRow = (task: Task): Row => ({
    key: `task-${task.id}`,
    name: task.name,
    detail: task.partyId === null ? undefined : parties.get(task.partyId),
    notes: data.notes.filter((note) => note.taskId === task.id).length,
    milestone: task.milestone,
    plannedStart: task.plannedStart,
    plannedEnd: task.plannedEnd,
    forecast: forecasts.get(task.id)!,
    progress: task.progress,
    task
  })
  // A phase's name as a heading of its own height; the project view has one row per phase
  const rows: Array<Row | string> =
    view === 'phases'
      ? phases.map((phase) => ({
          key: `phase-${phase.name}`,
          name: phase.name || t('Ohne Bauphase'),
          detail:
            phase.tasks.length === 1
              ? t('1 Vorgang')
              : t('{{count}} Vorgänge', { count: phase.tasks.length }),
          milestone: phase.tasks.every((task) => task.milestone) && phase.tasks.length === 1,
          plannedStart: phase.plannedStart,
          plannedEnd: phase.plannedEnd,
          forecast: phase,
          progress: phase.progress
        }))
      : phases.flatMap((phase) => [phase.name || t('Ohne Bauphase'), ...phase.tasks.map(taskRow)])

  const line = progressLine(
    scale.at(today),
    rows.map((row) =>
      typeof row === 'string'
        ? { height: HEAD, reached: null }
        : { height: ROW, reached: scale.at(row.forecast.reached) }
    )
  )
  const height = line[line.length - 1][1]
  const last = phases.reduce((a, b) => (b.end > a.end ? b : a))
  const plannedEnd = phases.reduce((day, b) => (b.plannedEnd > day ? b.plannedEnd : day), '')
  const delay = forecastDelay(plannedEnd, last.end)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[15px] text-muted-foreground">
            {t('Voraussichtliche Fertigstellung')}
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-4xl font-medium tracking-tight tabular-nums">
              {fullDay(last.end)}
            </span>
            <span className="text-[15px]">
              <Delay days={delay} />{' '}
              <span className="text-muted-foreground">
                {t('(Soll {{date}})', { date: fullDay(plannedEnd) })}
              </span>
            </span>
          </p>
        </div>
        <ChoiceButtons
          label={t('Darstellung')}
          options={[
            { value: 'tasks', label: t('Alle Vorgänge') },
            { value: 'phases', label: t('Rahmenterminplan') }
          ]}
          value={view}
          onChange={setView}
        />
      </div>

      <div className="@container overflow-x-auto">
        <div className="min-w-[42rem]">
          <div className={cn(COLUMNS, 'border-b text-sm text-muted-foreground')}>
            <span className="py-2">{view === 'tasks' ? t('Vorgang') : t('Bauphase')}</span>
            <span className="relative h-9">
              {scale.months.map(({ day, at, january }) => (
                <span
                  key={day}
                  className={cn(
                    'absolute top-2 whitespace-nowrap pl-1',
                    january && 'font-medium text-foreground'
                  )}
                  style={{ left: `${at}%` }}
                >
                  {monthName(day, january)}
                </span>
              ))}
            </span>
            <span className={cn(WIDE_ONLY, 'py-2 pl-6')}>{t('Soll')}</span>
            <span className={cn(WIDE_ONLY, 'py-2 pl-2')}>{t('Ist / Prognose')}</span>
            <span className="py-2 text-right">{t('Abweichung')}</span>
          </div>

          <div className="relative">
            {/* The timeline's column across all rows: months behind, progress line on top */}
            <div aria-hidden className={cn(COLUMNS, 'pointer-events-none absolute inset-0')}>
              <div className="relative col-start-2">
                {scale.months.map(({ day, at }) => (
                  <span
                    key={day}
                    className="absolute inset-y-0 w-px bg-border"
                    style={{ left: `${at}%` }}
                  />
                ))}
              </div>
            </div>
            <ul className="relative">
              {rows.map((row) =>
                typeof row === 'string' ? (
                  <li
                    key={`head-${row}`}
                    className="flex items-end pb-1.5 text-sm font-semibold"
                    style={{ height: HEAD }}
                  >
                    {row}
                  </li>
                ) : (
                  <li key={row.key} style={{ height: ROW }}>
                    <ScheduleRow row={row} scale={scale} today={today} onOpen={onOpen} />
                  </li>
                )
              )}
            </ul>
            <div aria-hidden className={cn(COLUMNS, 'pointer-events-none absolute inset-0')}>
              <div className="relative col-start-2" data-testid="progress-line">
                <svg
                  className="absolute inset-0 h-full w-full overflow-visible"
                  viewBox={`0 0 100 ${height}`}
                  preserveAspectRatio="none"
                >
                  <polyline
                    points={line.map((point) => point.join(',')).join(' ')}
                    fill="none"
                    className="stroke-foreground"
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span
                  className="absolute top-full mt-1 -translate-x-1/2 whitespace-nowrap text-xs font-medium"
                  style={{ left: `${scale.at(today)}%` }}
                >
                  {t('Stichtag {{date}}', { date: shortDay(today) })}
                </span>
              </div>
            </div>
          </div>
          <Legend />
        </div>
      </div>
    </div>
  )
}

const forecastDelay = (planned: string, end: string): number =>
  Math.round((Date.parse(end) - Date.parse(planned)) / 86_400_000)

/** Red only while something can still be done about it: not for what is over */
export function Delay({ days, over = false }: { days: number; over?: boolean }) {
  if (days <= 0 || over) {
    return <span className="text-muted-foreground">{delayText(days)}</span>
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-medium', BAD_TEXT)}>
      <TriangleAlert aria-hidden className="h-4 w-4 shrink-0" />
      {delayText(days)}
    </span>
  )
}

const range = (from: string, to: string): string =>
  from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`

function ScheduleRow({
  row,
  scale,
  today,
  onOpen
}: {
  row: Row
  scale: Scale
  today: string
  onOpen: OpenEntry
}) {
  const { forecast, task } = row
  const content = (
    <>
      <span className="min-w-0 pr-4">
        <span className="block truncate text-[15px] leading-5">{row.name}</span>
        <span className="flex h-4 items-center gap-3 text-[13px] leading-4 text-muted-foreground">
          <span className="truncate">{row.detail}</span>
          {!!row.notes && (
            <span
              className="inline-flex shrink-0 items-center gap-1"
              title={row.notes === 1 ? t('1 Notiz') : t('{{count}} Notizen', { count: row.notes })}
            >
              <StickyNote aria-hidden className="h-3.5 w-3.5" />
              {row.notes}
            </span>
          )}
        </span>
      </span>
      <span
        className="relative h-full"
        title={[
          `${t('Soll')}: ${range(row.plannedStart, row.plannedEnd)}`,
          `${t('Ist / Prognose')}: ${range(forecast.start, forecast.end)}`,
          ...(row.milestone ? [] : [t('{{percent}} % erledigt', { percent: row.progress })])
        ].join('\n')}
      >
        {row.milestone ? (
          <Milestone row={row} scale={scale} />
        ) : (
          <Bars row={row} scale={scale} today={today} />
        )}
      </span>
      <span className={cn(WIDE_ONLY, 'pl-6 text-[13px] tabular-nums text-muted-foreground')}>
        {range(row.plannedStart, row.plannedEnd)}
      </span>
      <span
        className={cn(
          WIDE_ONLY,
          'pl-2 text-[13px] tabular-nums',
          forecast.state === 'planned' && 'text-muted-foreground'
        )}
      >
        {range(forecast.start, forecast.end)}
      </span>
      <span className="flex justify-end text-right text-[13px] tabular-nums">
        <Delay days={forecast.delay} over={forecast.state === 'done'} />
      </span>
    </>
  )
  const style = cn(COLUMNS, 'h-full w-full items-center text-left')
  if (!task) return <div className={style}>{content}</div>
  return (
    <button
      type="button"
      onClick={() => onOpen({ type: 'task', entry: task })}
      className={cn(
        style,
        'rounded-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      )}
    >
      {content}
    </button>
  )
}

function Bars({ row, scale, today }: { row: Row; scale: Scale; today: string }) {
  const { forecast } = row
  const place = (from: string, to: string): React.CSSProperties => ({
    left: `${scale.at(from)}%`,
    width: `${scale.at(addDaysIso(to, 1)) - scale.at(from)}%`
  })
  const tomorrow = addDaysIso(today, 1)
  const happened = forecast.state === 'done' ? forecast.end : today
  return (
    <>
      <span
        className="absolute top-3.5 h-1.5 rounded-sm bg-foreground/25"
        style={place(row.plannedStart, row.plannedEnd)}
      />
      {forecast.state !== 'planned' && forecast.start <= happened && (
        <span
          className={cn('absolute top-[26px] h-3 rounded-l-sm', CERTAIN, {
            'rounded-r-sm': happened === forecast.end
          })}
          style={place(forecast.start, happened)}
        />
      )}
      {forecast.state !== 'done' && forecast.end > today && (
        <span
          className={cn('absolute top-[26px] h-3 rounded-r-sm', EXPECTED, {
            'rounded-l-sm': forecast.state === 'planned'
          })}
          style={place(forecast.state === 'planned' ? forecast.start : tomorrow, forecast.end)}
        />
      )}
    </>
  )
}

/** The planned day as an outline, the reached or expected one filled */
function Milestone({ row, scale }: { row: Row; scale: Scale }) {
  const mark = 'absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45'
  const middle = (day: string): string => `${(scale.at(day) + scale.at(addDaysIso(day, 1))) / 2}%`
  return (
    <>
      <span
        className={cn(mark, 'border-2 border-foreground/40 bg-background')}
        style={{ left: middle(row.plannedEnd) }}
      />
      <span
        className={cn(mark, row.forecast.state === 'done' ? CERTAIN : EXPECTED)}
        style={{ left: middle(row.forecast.end) }}
      />
    </>
  )
}

function Legend() {
  const swatch = 'inline-block w-5 rounded-sm'
  return (
    <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
      <li className="flex items-center gap-2">
        <span aria-hidden className={cn(swatch, 'h-1.5 bg-foreground/25')} />
        {t('Soll')}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={cn(swatch, 'h-3', CERTAIN)} />
        {t('Ist')}
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className={cn(swatch, 'h-3', EXPECTED)} />
        {t('Prognose')}
      </li>
      <li className="flex items-center gap-2">
        <svg aria-hidden viewBox="0 0 16 20" className="h-5 w-4 fill-none stroke-foreground">
          <polyline points="13,0 13,4 3,10 13,16 13,20" strokeWidth={1.5} />
        </svg>
        {t('Fortschrittslinie: links vom Stichtag im Rückstand, rechts davon voraus')}
      </li>
    </ul>
  )
}
