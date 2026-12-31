import { Link } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { daysBetween } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { BAD_TEXT, fullDay, wholeEuros } from './labels'
import { Delay } from './Schedule'

const LINK =
  'rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * Branchenprofil (clone), construction edition, start page: every running project with its end,
 * its costs and its to-dos; each figure leads to where it comes from.
 */
export function ProjectOverview() {
  const projects = trpcReact.construction.overview.useQuery().data
  if (!projects || projects.length === 0) return null
  return (
    <section aria-labelledby="projects" className="space-y-3">
      <h2 id="projects" className="text-lg font-semibold">
        {t('Laufende Projekte')}
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-[15px]">
          <thead className="border-b text-left text-sm text-muted-foreground">
            <tr className="[&>th]:py-2 [&>th]:pr-6 [&>th]:font-normal">
              <th>{t('Projekt')}</th>
              <th>{t('Fertigstellung')}</th>
              <th>{t('Kostenprognose')}</th>
              <th>{t('Zu erledigen')}</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => {
              const to = {
                to: '/events/$eventId',
                params: { eventId: String(project.id) }
              } as const
              const over = project.forecastCents - project.budgetCents
              return (
                <tr
                  key={project.id}
                  className="border-b align-top last:border-0 [&>td]:py-3 [&>td]:pr-6"
                >
                  <td>
                    <Link {...to} className={cn(LINK, 'font-medium')}>
                      {project.name}
                    </Link>
                  </td>
                  <td>
                    <Link {...to} search={{ tab: 'schedule' }} className={LINK}>
                      {project.end === null || project.plannedEnd === null ? (
                        <span className="text-muted-foreground">{t('noch kein Terminplan')}</span>
                      ) : (
                        <>
                          <span className="block tabular-nums">{fullDay(project.end)}</span>
                          <span className="block text-sm">
                            <Delay days={daysBetween(project.plannedEnd, project.end)} />
                          </span>
                        </>
                      )}
                    </Link>
                  </td>
                  <td>
                    <Link {...to} search={{ tab: 'costs' }} className={LINK}>
                      {project.budgetCents === 0 && project.forecastCents === 0 ? (
                        <span className="text-muted-foreground">{t('noch keine Kosten')}</span>
                      ) : (
                        <>
                          <span className="block tabular-nums">
                            {wholeEuros(project.forecastCents)}
                          </span>
                          <span
                            className={cn(
                              'flex items-center gap-1.5 text-sm',
                              over > 0 ? `font-medium ${BAD_TEXT}` : 'text-muted-foreground'
                            )}
                          >
                            {over > 0 && <TriangleAlert aria-hidden className="h-4 w-4" />}
                            {over > 0
                              ? t('{{amount}} über Budget', { amount: wholeEuros(over) })
                              : t('im Budget')}
                          </span>
                        </>
                      )}
                    </Link>
                  </td>
                  <td>
                    <Link {...to} search={{ tab: 'notes' }} className={LINK}>
                      <span className="block tabular-nums">
                        {t('{{count}} offen', { count: project.openTodos })}
                      </span>
                      {project.overdueTodos > 0 && (
                        <span className={cn('block text-sm font-medium', BAD_TEXT)}>
                          {t('{{count}} davon überfällig', { count: project.overdueTodos })}
                        </span>
                      )}
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
