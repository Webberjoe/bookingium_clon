import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ListPageHeader, ListToolbar } from '@/components/ListPageHeader'
import { RentalUnitDialog } from '@/components/rental/RentalUnitDialog'
import { UnitName } from '@/components/rental/UnitDot'
import { NEW_UNIT, unitSummary, type RentalUnitStart } from '@/components/rental/unitDetails'
import { useListSearchActions } from '@/hooks/useListSearchActions'
import { trpcReact } from '@/lib/trpc'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: the Ferienwohnungen and Zimmer, each with its colour,
 * kind and description. A click opens the unit; "+ Neue Unterkunft" its window.
 */
export default function RentalUnitsPage() {
  const navigate = useNavigate()
  const units = trpcReact.rental.units.useQuery()
  const [creating, setCreating] = useState<RentalUnitStart | null>(null)
  const open = (id: number): void =>
    void navigate({ to: '/clubs/$venueId', params: { venueId: String(id) } })

  // "+ Neu" menu and search palette
  useListSearchActions({ onCreate: () => setCreating(NEW_UNIT), onOpen: open })

  return (
    <div className="flex h-full w-full flex-col p-6">
      <ListPageHeader
        title={t('Unterkünfte')}
        description={t('Ihre Ferienwohnungen und Zimmer mit Beschreibung und Preisen.')}
      >
        <ListToolbar createLabel={t('+ Neue Unterkunft')} onCreate={() => setCreating(NEW_UNIT)} />
      </ListPageHeader>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">{t('Name')}</th>
              <th className="px-4 py-3 font-medium">{t('Art')}</th>
              <th className="px-4 py-3 font-medium">{t('Beschreibung')}</th>
            </tr>
          </thead>
          <tbody>
            {(units.data ?? []).map((unit) => (
              <tr
                key={unit.id}
                className="cursor-pointer border-t hover:bg-muted/40"
                onClick={() => open(unit.id)}
              >
                <td className="px-4 py-3 font-medium">
                  <button type="button" className="hover:underline" onClick={() => open(unit.id)}>
                    <UnitName venueId={unit.id} name={unit.name} />
                  </button>
                </td>
                <td className="px-4 py-3">
                  {unit.kind === 'festival' ? t('Zimmer') : t('Ferienwohnung')}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {unitSummary(unit.details) || '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {units.data && units.data.length === 0 && (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {t('Noch keine Unterkunft angelegt.')}
          </p>
        )}
      </div>
      <RentalUnitDialog start={creating} onClose={() => setCreating(null)} onSaved={open} />
    </div>
  )
}
