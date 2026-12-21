import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Check, FileText, Mail, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/rental/BookingSections'
import { showSendSetupError } from '@/components/mail/sendSetupToast'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatShortDate } from '@/lib/utils'
import { letterLangOf, type LetterKind } from '../../../../main/rental/letterText'
import { t } from '../../../../main/i18n/translate'

const LETTER_LABELS: Record<LetterKind, string> = {
  confirmation: t('Buchungsbestätigung'),
  offer: t('Angebot'),
  order: t('Auftragsbestätigung')
}

/**
 * Branchenprofil (clone): what goes to the guest or customer, with its state - the
 * Buchungsbestätigung (rental) or Angebot and Auftragsbestätigung (general) as a letter, and
 * the Anreiseinfos or Vorabklärung as a mail, tracked like an advancing mail.
 */
export function LetterSection({
  booking,
  rental
}: {
  booking: { id: number; status: string; contractSentAt: string | null }
  rental: boolean
}) {
  const navigate = useNavigate()
  const utils = trpcReact.useUtils()
  const letter = trpcReact.rental.letter.useQuery(booking.id)
  const advancing = trpcReact.advancing.get.useQuery({ eventId: booking.id })
  const setStage = trpcReact.advancing.setStage.useMutation({
    onSuccess: () => void utils.advancing.get.invalidate({ eventId: booking.id }),
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  const [sending, setSending] = useState(false)

  const kinds: LetterKind[] = rental
    ? ['confirmation']
    : booking.status === 'pending'
      ? ['offer', 'order']
      : ['order', 'offer']
  const open = (kind: LetterKind) =>
    void navigate({
      to: '/events/$eventId/letter/$kind/print',
      params: { eventId: String(booking.id), kind }
    })

  const sendPreparation = async () => {
    setSending(true)
    try {
      const result = await window.api.sendPreparationEmail(
        booking.id,
        letterLangOf(letter.data?.recipient?.country)
      )
      if (!result.success) {
        showSendSetupError(
          result.error,
          () => void navigate({ to: '/settings', search: { tab: 'email' } }),
          result.setup
        )
        return
      }
      if (result.sent) {
        void utils.advancing.get.invalidate({ eventId: booking.id })
        toast.success(t('E-Mail gesendet'))
      } else toast.info(t('E-Mail nicht gesendet'))
    } finally {
      setSending(false)
    }
  }

  const stage = advancing.data?.status ?? 'open'
  const stageDate = advancing.data?.statusDate ? formatShortDate(advancing.data.statusDate) : ''
  const preparation = rental ? t('Anreiseinfos') : t('Vorabklärung')
  const noEmail = letter.data !== undefined && !letter.data?.recipient?.email

  return (
    <Section title={rental ? t('Bestätigung und Anreise') : t('Angebot und Vorabklärung')}>
      <div className="space-y-4 text-sm">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {kinds.map((kind, index) => (
              <Button
                key={kind}
                size="sm"
                variant={index === 0 ? 'default' : 'outline'}
                className="gap-1.5"
                onClick={() => open(kind)}
              >
                <FileText className="h-3.5 w-3.5" />
                {LETTER_LABELS[kind]}
              </Button>
            ))}
          </div>
          <p className="text-muted-foreground">
            {booking.contractSentAt
              ? t('{{what}} verschickt am {{date}}', {
                  what: LETTER_LABELS[rental ? 'confirmation' : 'order'],
                  date: formatShortDate(booking.contractSentAt)
                })
              : t('{{what}} noch nicht verschickt', {
                  what: LETTER_LABELS[rental ? 'confirmation' : 'order']
                })}
          </p>
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={sending || noEmail}
              title={noEmail ? t('Keine E-Mail-Adresse hinterlegt') : undefined}
              onClick={() => void sendPreparation()}
            >
              <Mail className="h-3.5 w-3.5" />
              {t('{{what}} senden', { what: preparation })}
            </Button>
            {stage === 'done' ? (
              <Button
                size="sm"
                variant="ghost"
                className="gap-1.5"
                onClick={() => setStage.mutate({ eventId: booking.id, status: 'open' })}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('Wieder öffnen')}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="gap-1.5"
                onClick={() => setStage.mutate({ eventId: booking.id, status: 'done' })}
              >
                <Check className="h-3.5 w-3.5" />
                {t('Erledigt')}
              </Button>
            )}
          </div>
          <p className="text-muted-foreground">
            {stage === 'done'
              ? t('{{what}}: erledigt {{date}}', { what: preparation, date: stageDate }).trim()
              : stage === 'open'
                ? t('{{what}}: noch nicht verschickt', { what: preparation })
                : t('{{what}}: verschickt {{date}}', { what: preparation, date: stageDate }).trim()}
          </p>
          {rental && !letter.data?.arrivalInfo && (
            <p className="text-xs text-muted-foreground">
              {t(
                'Tipp: Anfahrt, Schlüssel und WLAN bei der Unterkunft unter „Anreiseinfos“ eintragen, dann stehen sie in der Mail.'
              )}
            </p>
          )}
        </div>
      </div>
    </Section>
  )
}
