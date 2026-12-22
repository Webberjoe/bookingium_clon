import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { ListPageHeader, ListToolbar } from '@/components/ListPageHeader'
import { GuestCreateDialog } from '@/components/rental/GuestFields'
import { useListSearchActions } from '@/hooks/useListSearchActions'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import { currentEdition } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: the guests with what a host looks for - where they
 * live, how to reach them, how often they came and when last.
 */
export default function RentalGuestsPage() {
  const navigate = useNavigate()
  const rental = currentEdition() === 'rental'
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const guests = trpcReact.rental.guests.useQuery()
  const open = (id: number): void =>
    void navigate({ to: '/band/$bandId', params: { bandId: String(id) } })

  // "+ Neu" menu and search palette
  useListSearchActions({ onCreate: () => setCreating(true), onOpen: open })

  const query = search.trim().toLowerCase()
  const rows = (guests.data ?? []).filter(
    (guest) =>
      !query ||
      [guest.name, guest.city, guest.email, guest.phone].some((value) =>
        value.toLowerCase().includes(query)
      )
  )

  return (
    <div className="flex h-full w-full flex-col p-6">
      <ListPageHeader
        title={t('Gäste')}
        description={t('Alle Gäste mit Kontakt und Aufenthalten.')}
      >
        <ListToolbar createLabel={t('+ Neuer Gast')} onCreate={() => setCreating(true)} />
      </ListPageHeader>
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder={t('Name, Ort, Telefon oder E-Mail suchen…')}
          aria-label={t('Gäste suchen')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">{t('Name')}</th>
              <th className="px-4 py-3 font-medium">{t('Ort')}</th>
              <th className="px-4 py-3 font-medium">{t('Telefon')}</th>
              <th className="px-4 py-3 font-medium">{t('E-Mail')}</th>
              <th className="px-4 py-3 text-right font-medium">{t('Buchungen')}</th>
              <th className="px-4 py-3 font-medium">
                {rental ? t('Zuletzt da') : t('Letzter Auftrag')}
              </th>
              <th className="px-4 py-3 font-medium">
                {rental ? t('Kommt wieder') : t('Nächster Auftrag')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((guest) => (
              <tr
                key={guest.id}
                className="cursor-pointer border-t hover:bg-muted/40"
                onClick={() => open(guest.id)}
              >
                <td className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    className="text-left hover:underline"
                    onClick={() => open(guest.id)}
                  >
                    {guest.name}
                  </button>
                </td>
                <td className="px-4 py-3">{guest.city}</td>
                <td className="px-4 py-3">{guest.phone}</td>
                <td className="px-4 py-3">{guest.email}</td>
                <td className="px-4 py-3 text-right tabular-nums">{guest.bookings}</td>
                <td className="px-4 py-3 tabular-nums">
                  {guest.lastArrival ? formatShortDate(guest.lastArrival) : ''}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {guest.nextArrival ? formatShortDate(guest.nextArrival) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {guests.data && rows.length === 0 && (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {query
              ? t('Kein Gast passt zur Suche.')
              : t('Noch keine Gäste. Gäste entstehen auch direkt beim Eintragen einer Buchung.')}
          </p>
        )}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {rows.length === 1 ? t('1 Gast') : t('{{count}} Gäste', { count: rows.length })}
      </p>
      <GuestCreateDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(guest) => open(guest.id)}
      />
    </div>
  )
}
