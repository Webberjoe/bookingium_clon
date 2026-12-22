import { useState } from 'react'
import { useCanGoBack, useNavigate, useParams, useRouter } from '@tanstack/react-router'
import { ArrowLeft, Mail } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { PrintActions } from '@/components/print/PrintActions'
import { DocumentLanguageSelect } from '@/components/print/DocumentLanguageSelect'
import { showSendSetupError } from '@/components/mail/sendSetupToast'
import { EditionLetterDocument } from '@/components/letters/EditionLetterDocument'
import { useStoredImageUrl } from '@/hooks/useStoredImageUrl'
import {
  letterContent,
  letterLangOf,
  type LetterKind,
  type LetterLang
} from '../../../main/rental/letterText'
import { t } from '../../../main/i18n/translate'

const KINDS: readonly LetterKind[] = ['confirmation', 'offer', 'order']

/**
 * Branchenprofil (clone): the print page of a Buchungsbestätigung, Angebot or
 * Auftragsbestätigung - print, save as PDF, or send it to the guest or customer.
 */
export default function EditionLetterPrintPage() {
  const { eventId, kind: kindParam } = useParams({ strict: false }) as {
    eventId?: string
    kind?: string
  }
  const id = Number(eventId)
  const kind = KINDS.find((value) => value === kindParam) ?? 'confirmation'
  const navigate = useNavigate()
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const utils = trpcReact.useUtils()
  // Master data can change elsewhere: never render a cached copy
  const query = trpcReact.rental.letter.useQuery(id, {
    enabled: Number.isInteger(id) && id > 0,
    cacheTime: 0
  })
  const letter = query.data
  const letterhead = useStoredImageUrl(letter?.logoPath || undefined)
  const [pickedLang, setLang] = useState<LetterLang | null>(null)
  const lang = pickedLang ?? letterLangOf(letter?.recipient?.country)
  const [sending, setSending] = useState(false)

  const back = () =>
    canGoBack
      ? router.history.back()
      : navigate({ to: '/events/$eventId', params: { eventId: String(id) } })

  if (query.isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        {t('Wird geladen…')}
      </div>
    )
  }
  if (!letter) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{t('Nicht gefunden.')}</p>
        <Button variant="outline" onClick={back}>
          <ArrowLeft className="h-4 w-4" /> {t('Zurück')}
        </Button>
      </div>
    )
  }

  const send = async () => {
    setSending(true)
    try {
      const result = await window.api.sendLetterEmail(id, kind, lang)
      if (!result.success) {
        showSendSetupError(
          result.error,
          () => void navigate({ to: '/settings', search: { tab: 'email' } }),
          result.setup
        )
        return
      }
      if (result.sent) {
        void utils.dealMemo.invalidate()
        toast.success(t('E-Mail gesendet'))
      } else toast.info(t('E-Mail nicht gesendet'))
    } finally {
      setSending(false)
    }
  }

  const content = letterContent(letter, kind, lang)
  return (
    <div className="min-h-screen bg-neutral-200 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex w-[210mm] items-center justify-between print:hidden">
        <Button variant="outline" onClick={back}>
          <ArrowLeft className="h-4 w-4" /> {t('Zurück')}
        </Button>
        <div className="flex items-center gap-2">
          <DocumentLanguageSelect value={lang} onChange={setLang} />
          <Button
            variant="outline"
            onClick={() => void send()}
            disabled={sending || !letter.recipient?.email}
            title={letter.recipient?.email ? undefined : t('Keine E-Mail-Adresse hinterlegt')}
          >
            <Mail className="h-4 w-4" /> {t('Per E-Mail senden')}
          </Button>
          <PrintActions fileName={content.fileName} />
        </div>
      </div>
      {/* The guest is asked to pay, and the letter cannot say where */}
      {kind === 'confirmation' &&
        letter.deposits.length > 0 &&
        !letter.paid &&
        !content.payment && (
          <div
            role="alert"
            className="mx-auto mb-4 flex w-[210mm] items-center justify-between gap-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 print:hidden"
          >
            {t(
              'Der Gast erfährt noch nicht, wohin er zahlen soll: Bei der eigenen Firma fehlt eine gültige IBAN.'
            )}
            <Button size="sm" variant="outline" onClick={() => void navigate({ to: '/settings' })}>
              {t('Zu den Einstellungen')}
            </Button>
          </div>
        )}
      <EditionLetterDocument
        letter={letter}
        kind={kind}
        lang={lang}
        letterheadUrl={letterhead ?? undefined}
      />
    </div>
  )
}
