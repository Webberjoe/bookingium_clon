import { Link } from '@tanstack/react-router'
import { TabSection } from '@/components/detail/CompactParts'
import { trpcReact } from '@/lib/trpc'
import { t } from '../../../../main/i18n/translate'
import { euros, shortDay, wholeEuros } from './labels'
import { NotesAbout } from './NotesAbout'

const ROW = 'grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 px-4 py-2.5 text-[15px]'
const LINK =
  'rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * Branchenprofil (clone), construction edition: a company's part in the projects - what it was
 * awarded and has billed, its Belege with the project they belong to, and the notes about it.
 */
export function CompanyWorkTab({ companyId }: { companyId: number }) {
  const work = trpcReact.construction.companyWork.useQuery(companyId).data
  if (!work) return null
  return (
    <div className="space-y-10">
      <TabSection title={t('Projekte')}>
        {work.projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('In keinem Projekt beteiligt. Eintragen unter „Organisation“ im Projekt.')}
          </p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {work.projects.map((project, index) => (
              <li key={index} className={ROW}>
                <span>
                  <Link
                    to="/events/$eventId"
                    params={{ eventId: String(project.id) }}
                    search={{ tab: 'organisation' }}
                    className={LINK}
                  >
                    {project.name}
                  </Link>
                  <span className="ml-3 text-sm text-muted-foreground">{project.role}</span>
                </span>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {project.awardedCents > 0 &&
                    t('{{billed}} von {{awarded}} abgerechnet', {
                      billed: wholeEuros(project.billedCents),
                      awarded: wholeEuros(project.awardedCents)
                    })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </TabSection>
      {work.receipts.length > 0 && (
        <TabSection title={t('Belege von dieser Firma')}>
          <ul className="divide-y rounded-xl border">
            {work.receipts.map((receipt) => (
              <li key={receipt.id} className={ROW}>
                <span>
                  <Link to="/receipts" search={{ open: receipt.id }} className={LINK}>
                    {receipt.reference || t('Beleg')}
                  </Link>
                  <span className="ml-3 text-sm text-muted-foreground">
                    {[
                      receipt.day && shortDay(receipt.day),
                      receipt.projectName ?? t('keinem Projekt zugeordnet')
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </span>
                <span className="tabular-nums">
                  {receipt.grossCents !== null && euros(receipt.grossCents)}
                </span>
              </li>
            ))}
          </ul>
        </TabSection>
      )}
      <TabSection title={t('Notizen')}>
        <NotesAbout notes={work.notes} about={{ companyId }} />
      </TabSection>
    </div>
  )
}
