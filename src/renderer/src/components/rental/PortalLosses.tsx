import { useNavigate } from '@tanstack/react-router'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import { t } from '../../../../main/i18n/translate'
import { CHANNEL_LABELS } from './stayForm'

/**
 * Branchenprofil (clone), rental edition: bookings of a portal that vanished from its calendar -
 * probably cancelled or moved there. Nothing is cancelled here by itself; the host looks and
 * either cancels the booking on its page or says that it stands.
 */
export function PortalLosses() {
  const navigate = useNavigate()
  const utils = trpcReact.useUtils()
  const losses = trpcReact.rental.portalLosses.useQuery(undefined, { refetchInterval: 60_000 }).data
  const keep = trpcReact.rental.keepPortalBooking.useMutation({
    onSettled: () => void utils.rental.portalLosses.invalidate(),
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  if (!losses?.length) return null
  return (
    <section
      aria-labelledby="portal-losses"
      className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5"
    >
      <h2 id="portal-losses" className="flex items-center gap-2 text-lg font-semibold">
        <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden />
        {t('Auf dem Portal nicht mehr belegt')}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t(
          'Vielleicht wurde dort storniert oder umgebucht. Bitte im Portal nachsehen; hier ändert sich nichts von selbst.'
        )}
      </p>
      <ul className="space-y-2 text-[15px]">
        {losses.map((loss) => (
          <li key={loss.dealMemoId} className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-medium">{loss.name}</span>
            <span className="tabular-nums">
              {formatShortDate(loss.from)} – {formatShortDate(loss.until)}
            </span>
            <span className="text-muted-foreground">{CHANNEL_LABELS[loss.channel]}</span>
            <span className="ml-auto flex gap-2">
              <Button
                size="sm"
                onClick={() =>
                  void navigate({
                    to: '/events/$eventId',
                    params: { eventId: String(loss.dealMemoId) }
                  })
                }
              >
                {t('Buchung öffnen')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={keep.isPending}
                onClick={() => keep.mutate(loss.dealMemoId)}
              >
                {t('Buchung gilt weiter')}
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
