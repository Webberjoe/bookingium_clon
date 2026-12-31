import { useState } from 'react'
import { useCanGoBack, useNavigate, useParams, useRouter } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Check } from '@/components/construction/EntryDialog'
import { ProjectReport } from '@/components/construction/ProjectReport'
import { PrintActions } from '@/components/print/PrintActions'
import { useStoredImageUrl } from '@/hooks/useStoredImageUrl'
import { localIsoDate } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import { t } from '../../../../main/i18n/translate'

/** Branchenprofil (clone), construction edition: print a Projektbericht or save it as PDF */
export default function ProjectReportPrintPage() {
  const { eventId } = useParams({ strict: false }) as { eventId?: string }
  const id = Number(eventId)
  const enabled = Number.isInteger(id) && id > 0
  const navigate = useNavigate()
  const router = useRouter()
  const canGoBack = useCanGoBack()
  // Off by default: the report often goes to people the costs are not meant for
  const [withCosts, setWithCosts] = useState(false)
  const job = trpcReact.dealMemo.getById.useQuery(id, { enabled })
  const project = trpcReact.construction.project.useQuery(id, { enabled, cacheTime: 0 })
  const letter = trpcReact.rental.letter.useQuery(id, { enabled }).data
  const logo = useStoredImageUrl(letter?.logoPath || undefined)
  const today = localIsoDate()
  const back = () =>
    canGoBack
      ? router.history.back()
      : navigate({ to: '/events/$eventId', params: { eventId: String(id) } })
  const name = job.data?.name

  return (
    <div className="min-h-screen bg-neutral-200 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex w-[210mm] items-center justify-between print:hidden">
        <Button variant="outline" onClick={() => void back()}>
          <ArrowLeft className="h-4 w-4" /> {t('Zurück')}
        </Button>
        {name && (
          <div className="flex items-center gap-4 text-neutral-900">
            <Check label={t('Mit Kosten')} checked={withCosts} onChange={setWithCosts} />
            <div className="flex gap-2 text-foreground">
              <PrintActions fileName={`${t('Projektbericht')} ${name} ${today}`} />
            </div>
          </div>
        )}
      </div>
      {name && project.data ? (
        <ProjectReport
          name={name}
          client={letter?.recipient?.name ?? null}
          logoUrl={logo ?? undefined}
          data={project.data}
          today={today}
          withCosts={withCosts}
        />
      ) : (
        <p className="text-center text-neutral-700">
          {job.isLoading || project.isLoading ? t('Wird geladen…') : t('Nicht gefunden.')}
        </p>
      )}
    </div>
  )
}
