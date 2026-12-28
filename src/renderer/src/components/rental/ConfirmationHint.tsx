import { useNavigate } from '@tanstack/react-router'
import { BedDouble, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import type { ReceiptSource } from '../../../../main/api/schemas/receipt.schema'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: under a mail's PDF that is a Buchungsbestätigung -
 * whether its booking is stored already. Shows nothing for any other PDF.
 */
export function ConfirmationHint({
  source,
  onImport
}: {
  source: ReceiptSource
  onImport: () => void
}) {
  const navigate = useNavigate()
  const found = trpcReact.rental.checkConfirmation.useQuery(source, {
    staleTime: 60_000,
    retry: false
  }).data
  if (!found) return null
  const stored = found.duplicate
  return (
    <div
      role="status"
      className={
        stored?.sameGuest
          ? 'flex flex-wrap items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-sm dark:bg-emerald-950'
          : 'flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm dark:bg-amber-950'
      }
    >
      {stored?.sameGuest ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
      ) : (
        <BedDouble className="h-4 w-4 shrink-0 text-amber-700" />
      )}
      <span className="min-w-0 flex-1">
        <strong>
          {stored?.sameGuest
            ? t('Buchungsbestätigung schon übernommen')
            : stored
              ? t('Buchungsbestätigung: Zu dieser Anreise gibt es schon „{{name}}“', {
                  name: stored.name
                })
              : t('Buchungsbestätigung noch nicht übernommen')}
        </strong>
        {': '}
        {[found.guest.name, found.unitName].filter(Boolean).join(', ')},{' '}
        {formatShortDate(found.arrival)} – {formatShortDate(found.departure)}
      </span>
      {stored && (
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void navigate({ to: '/events/$eventId', params: { eventId: String(stored.id) } })
          }
        >
          {t('Buchung öffnen')}
        </Button>
      )}
      <Button size="sm" variant={stored ? 'ghost' : 'outline'} onClick={onImport}>
        {stored ? t('Buchung aktualisieren…') : t('Als Buchung übernehmen…')}
      </Button>
    </div>
  )
}
