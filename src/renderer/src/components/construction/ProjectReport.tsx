import { PagedDocument } from '@/components/print/PagedDocument'
import {
  COST_GROUPS,
  costSums,
  daysBetween,
  forecastTasks,
  isOpenTodo,
  phasesOf,
  type ProjectData
} from '../../../../main/construction/project'
import { addDaysIso } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'
import {
  COST_GROUP_LABELS,
  delayText,
  fullDay,
  NOTE_KIND_LABELS,
  shortDay,
  wholeEuros
} from './labels'

/** Decisions this many days back, tasks this many days ahead */
const REPORT_DAYS = 28

const TABLE = 'w-full border-collapse tabular-nums [&_td]:py-1.5 [&_td]:pr-3 [&_td]:align-top'
const HEAD =
  'border-b border-neutral-400 text-left text-neutral-600 [&>th]:py-1.5 [&>th]:pr-3 [&>th]:font-normal'
const ROW = 'border-b border-neutral-200'

/** Late or over budget in print: bold, so it survives a black and white copy */
const mark = (bad: boolean): string => (bad ? 'font-semibold' : 'text-neutral-600')

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-[12pt] font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/**
 * Branchenprofil (clone), construction edition: the state of a project on paper, for the
 * Auftraggeber or a Baubesprechung: end, phases, what comes next, open points, decisions, costs.
 */
export function ProjectReport({
  name,
  client,
  logoUrl,
  data,
  today,
  withCosts
}: {
  name: string
  client: string | null
  logoUrl?: string
  data: ProjectData
  today: string
  withCosts: boolean
}) {
  const forecasts = forecastTasks(data.tasks, today)
  const phases = phasesOf(data.tasks, forecasts, today)
  const person = (id: number | null): string =>
    data.parties.find((party) => party.id === id)?.name ?? ''
  const max = (days: string[]): string => days.reduce((a, b) => (a > b ? a : b), '')
  const end = max(phases.map((phase) => phase.end))
  const plannedEnd = max(phases.map((phase) => phase.plannedEnd))
  const next = data.tasks
    .map((task) => ({ task, forecast: forecasts.get(task.id)! }))
    .filter(
      ({ forecast }) =>
        forecast.state !== 'done' && forecast.start <= addDaysIso(today, REPORT_DAYS)
    )
    .sort((a, b) => a.forecast.start.localeCompare(b.forecast.start))
  const open = data.notes
    .filter(isOpenTodo)
    .sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'))
  const decisions = data.notes
    .filter((note) => note.kind === 'decision' && note.day >= addDaysIso(today, -REPORT_DAYS))
    .sort((a, b) => a.day.localeCompare(b.day))
  const total = costSums(data.costs)
  const groups = COST_GROUPS.map((group) => ({
    group,
    sums: costSums(data.costs.filter((cost) => cost.costGroup === group))
  })).filter(({ sums }) => sums.budgetCents !== 0 || sums.forecastCents !== 0)
  const difference = (budget: number, forecast: number): string =>
    forecast === budget
      ? '–'
      : `${forecast > budget ? '+' : '−'}${wholeEuros(Math.abs(forecast - budget))}`

  return (
    <PagedDocument>
      <div className="text-[10pt] leading-normal">
        {logoUrl && (
          <img
            src={logoUrl}
            alt=""
            className="mb-4 ml-auto max-h-[20mm] max-w-[60mm] object-contain"
          />
        )}
        <h1 className="text-[18pt] font-semibold leading-tight">{name}</h1>
        <p className="mt-1 text-neutral-600">
          {t('Projektbericht, Stand {{date}}', { date: fullDay(today) })}
        </p>
        {client && (
          <p className="text-neutral-600">{t('Auftraggeber: {{name}}', { name: client })}</p>
        )}

        {phases.length > 0 && (
          <Part title={t('Termine')}>
            <p className="mb-3">
              {t('Voraussichtliche Fertigstellung')}: <strong>{fullDay(end)}</strong>,{' '}
              {delayText(daysBetween(plannedEnd, end))}{' '}
              {t('(Soll {{date}})', { date: fullDay(plannedEnd) })}
            </p>
            <table className={TABLE}>
              <thead>
                <tr className={HEAD}>
                  <th>{t('Bauphase')}</th>
                  <th>{t('Soll')}</th>
                  <th>{t('Ist / Prognose')}</th>
                  <th>{t('Fertig')}</th>
                  <th>{t('Abweichung')}</th>
                </tr>
              </thead>
              <tbody>
                {phases.map((phase) => (
                  <tr key={phase.name} className={ROW}>
                    <td>{phase.name || t('Ohne Bauphase')}</td>
                    <td>
                      {shortDay(phase.plannedStart)} – {shortDay(phase.plannedEnd)}
                    </td>
                    <td>
                      {shortDay(phase.start)} – {shortDay(phase.end)}
                    </td>
                    <td>{phase.progress} %</td>
                    <td className={mark(phase.state !== 'done' && phase.delay > 0)}>
                      {delayText(phase.delay)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Part>
        )}

        {next.length > 0 && (
          <Part title={t('Laufend und in den nächsten vier Wochen')}>
            <table className={TABLE}>
              <thead>
                <tr className={HEAD}>
                  <th>{t('Vorgang')}</th>
                  <th>{t('Zuständig')}</th>
                  <th>{t('Ist / Prognose')}</th>
                  <th>{t('Abweichung')}</th>
                </tr>
              </thead>
              <tbody>
                {next.map(({ task, forecast }) => (
                  <tr key={task.id} className={ROW}>
                    <td>{task.name}</td>
                    <td>{person(task.partyId)}</td>
                    <td className="whitespace-nowrap">
                      {task.milestone
                        ? shortDay(forecast.end)
                        : `${shortDay(forecast.start)} – ${shortDay(forecast.end)}`}
                    </td>
                    <td className={mark(forecast.delay > 0)}>{delayText(forecast.delay)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Part>
        )}

        {open.length > 0 && (
          <Part title={t('Offene Punkte')}>
            <table className={TABLE}>
              <thead>
                <tr className={HEAD}>
                  <th>{t('Punkt')}</th>
                  <th>{t('Art')}</th>
                  <th>{t('Zuständig')}</th>
                  <th>{t('Bis')}</th>
                </tr>
              </thead>
              <tbody>
                {open.map((note) => (
                  <tr key={note.id} className={ROW}>
                    <td>{note.title}</td>
                    <td>{NOTE_KIND_LABELS[note.kind]}</td>
                    <td>{person(note.partyId)}</td>
                    <td className={mark(note.dueDate !== null && note.dueDate < today)}>
                      {note.dueDate === null
                        ? '–'
                        : note.dueDate < today
                          ? t('{{date}}, überfällig', { date: shortDay(note.dueDate) })
                          : shortDay(note.dueDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Part>
        )}

        {decisions.length > 0 && (
          <Part title={t('Entscheidungen der letzten vier Wochen')}>
            <ul>
              {decisions.map((note) => (
                <li key={note.id} className="grid grid-cols-[22mm_1fr] py-1">
                  <span className="tabular-nums text-neutral-600">{shortDay(note.day)}</span>
                  <span>
                    <span className="block font-medium">{note.title}</span>
                    {note.text && <span className="block whitespace-pre-line">{note.text}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </Part>
        )}

        {withCosts && groups.length > 0 && (
          <Part title={t('Kosten, netto')}>
            <table className={`${TABLE} [&_td:not(:first-child)]:text-right`}>
              <thead>
                <tr className={`${HEAD} [&>th:not(:first-child)]:text-right`}>
                  <th>{t('Kostengruppe')}</th>
                  <th>{t('Budget')}</th>
                  <th>{t('Abgerechnet')}</th>
                  <th>{t('Prognose')}</th>
                  <th>{t('Abweichung')}</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(({ group, sums }) => (
                  <tr key={group} className={ROW}>
                    <td>
                      {group} {COST_GROUP_LABELS[group]}
                    </td>
                    <td>{wholeEuros(sums.budgetCents)}</td>
                    <td>{wholeEuros(sums.billedCents)}</td>
                    <td>{wholeEuros(sums.forecastCents)}</td>
                    <td className={mark(sums.forecastCents > sums.budgetCents)}>
                      {difference(sums.budgetCents, sums.forecastCents)}
                    </td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td>{t('Gesamt')}</td>
                  <td>{wholeEuros(total.budgetCents)}</td>
                  <td>{wholeEuros(total.billedCents)}</td>
                  <td>{wholeEuros(total.forecastCents)}</td>
                  <td>{difference(total.budgetCents, total.forecastCents)}</td>
                </tr>
              </tbody>
            </table>
          </Part>
        )}
      </div>
    </PagedDocument>
  )
}
