import { Section } from '@/components/rental/BookingSections'
import { useEventSteps } from '@/hooks/useEventSteps'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), general edition: a job abroad needs an A1-Bescheinigung for everyone
 * sent there (Entsendung). Shown while the open point is due, or once it was ticked; the tick is
 * the event step 'papers' the music edition uses for shows abroad.
 */
export function PapersSection({ eventId }: { eventId: number }) {
  const open = trpcReact.dashboard.openItems.useQuery({ eventId })
  const { done, isLoading, isSaving, set } = useEventSteps(eventId)
  const due = open.data?.some((item) => item.kind === 'papers') ?? false
  const doneAt = done.get('papers')
  if (!due && doneAt === undefined) return null
  return (
    <Section title={t('Auftrag im Ausland')}>
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          {t(
            'Wer zum Arbeiten ins Ausland geschickt wird, braucht eine A1-Bescheinigung (bei der Krankenkasse oder der Rentenversicherung beantragen). Manche Länder verlangen zusätzlich eine Meldung vor Arbeitsbeginn.'
          )}
        </p>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={doneAt !== undefined}
            disabled={isLoading || isSaving}
            onChange={(event) => set('papers', event.target.checked)}
          />
          {doneAt !== undefined
            ? t('A1-Bescheinigung liegt vor ({{date}})', { date: formatShortDate(doneAt) })
            : t('A1-Bescheinigung liegt vor')}
        </label>
      </div>
    </Section>
  )
}
