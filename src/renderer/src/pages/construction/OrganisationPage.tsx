import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageErrorState } from '@/components/load-states'
import { OrgChart } from '@/components/construction/OrgChart'
import { PartyDialog } from '@/components/construction/PartyDialog'
import { trpcReact } from '@/lib/trpc'
import type { Party } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'

/** Branchenprofil (clone), construction edition: the own company's structure */
export default function OrganisationPage() {
  const parties = trpcReact.construction.organisation.useQuery()
  const [open, setOpen] = useState<{ party: Party | null; parentId?: number } | null>(null)
  return (
    <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-8 p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('Organisation')}</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {t(
              'Der Aufbau des eigenen Unternehmens. Wer an einem Projekt beteiligt ist, steht dort.'
            )}
          </p>
        </div>
        <Button className="gap-1.5" onClick={() => setOpen({ party: null })}>
          <Plus className="h-4 w-4" />
          {t('Stelle')}
        </Button>
      </header>
      {parties.isError ? (
        <PageErrorState error={parties.error} onRetry={() => void parties.refetch()} />
      ) : (
        parties.data &&
        (parties.data.length === 0 ? (
          <p className="max-w-[60ch] text-[15px] leading-6 text-muted-foreground">
            {t('Noch niemand eingetragen. Beginnen Sie mit der Geschäftsführung.')}
          </p>
        ) : (
          <OrgChart
            parties={parties.data}
            onOpen={(party) => setOpen({ party })}
            onAdd={(parentId) => setOpen({ party: null, parentId })}
          />
        ))
      )}
      {open && (
        <PartyDialog
          projectId={null}
          parties={parties.data ?? []}
          party={open.party}
          parentId={open.parentId}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}
