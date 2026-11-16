import { trpcReact } from '@/lib/trpc'
import { DocumentTable } from './DocumentTable'
import { TERMS } from '../../../../main/api/terms'

/**
 * D1: the other direction of inheritance. The band page already lists its events'
 * documents; this shows the band's own documents on one of its gigs, so the rider or the
 * tech spec is there without a second upload.
 *
 * Read-only on purpose: a file is managed where it was uploaded, and that is the band.
 */
export function BandDocumentsList({ bandId, bandName }: { bandId: number; bandName?: string }) {
  const documentsQuery = trpcReact.document.listByOwner.useQuery({
    ownerType: 'band',
    ownerId: bandId
  })

  const documents = documentsQuery.data ?? []

  return (
    <section aria-label={`Dokumente ${TERMS.band.des}`}>
      <h3 className="mb-1 font-semibold">
        Dokumente {TERMS.band.des}{' '}
        {documents.length > 0 && (
          <span className="text-muted-foreground">({documents.length})</span>
        )}
      </h3>
      <p className="mb-3 text-sm text-muted-foreground">
        {bandName ? `Dokumente von ${bandName}` : `Dokumente ${TERMS.band.des}`}, verwaltet im
        Dokumente-Tab {TERMS.band.des}.
      </p>

      <DocumentTable
        rows={documents.map((doc) => ({ doc, event: null }))}
        label={`Dokumente ${TERMS.band.des}`}
        empty={`Keine Dokumente ${TERMS.band.des}.`}
        isLoading={documentsQuery.isLoading}
        error={documentsQuery.error}
        onRetry={() => void documentsQuery.refetch()}
        readOnly
      />
    </section>
  )
}
