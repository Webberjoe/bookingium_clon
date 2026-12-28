import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import { t } from '../../../../main/i18n/translate'

const HIDDEN_KEY = 'rental-refill-hidden'

/**
 * Branchenprofil (clone), rental edition: completes bookings imported by the old reader from
 * their mails, without picking each PDF again. Gone once every one of them has its letter.
 */
export function RefillBookings() {
  const utils = trpcReact.useUtils()
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDDEN_KEY) === '1')
  const open = trpcReact.rental.refillCandidates.useQuery(undefined, { enabled: !hidden }).data
  const refill = trpcReact.rental.refillBookings.useMutation({
    onSuccess: ({ updated }) => {
      toast.success(t('{{count}} Buchungen ergänzt', { count: updated }))
      void utils.dealMemo.invalidate()
      void utils.rental.invalidate()
      void utils.dashboard.invalidate()
      void utils.document.invalidate()
    },
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  if (hidden || !open?.length) return null
  const result = refill.data
  return (
    <section aria-labelledby="refill-bookings" className="space-y-3 rounded-xl border p-5">
      <h2 id="refill-bookings" className="text-lg font-semibold">
        {t('Frühere Buchungen ergänzen')}
      </h2>
      <p className="text-sm text-muted-foreground">
        {result
          ? t(
              'Zu diesen Buchungen wurde keine passende Bestätigung in den E-Mails gefunden. Bitte die PDF bei „Neue Buchung“ einlesen, die Buchung wird dann aktualisiert.'
            )
          : t(
              'Portal, Haustiere, Kurbeitrag und die Original-Bestätigung werden aus Ihren E-Mails nachgetragen. Es wird nichts gelöscht, und Ihre Änderungen bleiben.'
            )}
      </p>
      {result?.mailError && (
        <p role="alert" className="text-sm text-destructive">
          {t('Nicht alle E-Mails konnten gelesen werden. Bitte später noch einmal versuchen.')}
        </p>
      )}
      <ul className="space-y-1 text-[15px]">
        {open.map((booking) => (
          <li key={booking.id} className="flex flex-wrap gap-x-3">
            <Link
              to="/events/$eventId"
              params={{ eventId: String(booking.id) }}
              className="font-medium hover:underline"
            >
              {booking.name}
            </Link>
            <span className="tabular-nums">{formatShortDate(booking.arrival)}</span>
            {result?.differing.includes(booking.id) && (
              <span className="text-muted-foreground">
                {t('Zeitraum oder Gäste weichen von der Bestätigung ab')}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button disabled={refill.isPending} onClick={() => refill.mutate()}>
          {refill.isPending
            ? t('E-Mails werden durchsucht…')
            : result
              ? t('Noch einmal suchen')
              : t('Aus E-Mails ergänzen')}
        </Button>
        <Button
          variant="ghost"
          disabled={refill.isPending}
          onClick={() => {
            localStorage.setItem(HIDDEN_KEY, '1')
            setHidden(true)
          }}
        >
          {t('Ausblenden')}
        </Button>
      </div>
    </section>
  )
}
