import { Link } from '@tanstack/react-router'
import {
  BedDouble,
  CalendarCheck,
  CalendarX,
  ClipboardList,
  Clock,
  FileSignature,
  Hourglass,
  IdCard,
  Receipt,
  Stamp,
  Ticket,
  Wallet
} from 'lucide-react'
import type { OpenItemDto } from '../../../../main/api/schemas/open_items.schema'
import { localIsoDate } from '@/lib/followUps'
import { openItemKey, openItemTab, openItemText } from './openItemText'
import { t } from '../../../../main/i18n/translate'
import { currentEdition } from '../../../../main/edition/edition'

/** The row: a link to the event tab, or a checkbox label while selecting */
function Row({
  item,
  selected,
  onToggle,
  children
}: {
  item: OpenItemDto
  selected?: ReadonlySet<string>
  onToggle?: (item: OpenItemDto) => void
  children: React.ReactNode
}) {
  // An option is not ticked as done: it ends by confirming or cancelling the event
  if (selected && item.kind !== 'option') {
    return (
      <label className="group flex cursor-pointer items-start gap-3 rounded-sm text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
          checked={selected.has(openItemKey(item))}
          onChange={() => onToggle?.(item)}
        />
        {children}
      </label>
    )
  }
  return (
    <Link
      to="/events/$eventId"
      params={{ eventId: String(item.eventId) }}
      search={{ tab: openItemTab(item) }}
      className="group flex items-start gap-3 rounded-sm text-sm"
    >
      {children}
    </Link>
  )
}

const ICONS: Record<OpenItemDto['kind'], typeof Wallet> = {
  contract: FileSignature,
  deposit: Wallet,
  invoice: Receipt,
  hotel: BedDouble,
  advancing: ClipboardList,
  tickets: Ticket,
  papers: Stamp,
  option: Hourglass,
  // Branchenprofil (clone), rental edition
  registration: IdCard,
  block: CalendarX,
  arrival: Clock,
  release: CalendarCheck,
  cancellation: Receipt
}

/**
 * #201: open points as rows, each a link to the event tab where it is resolved. With
 * `showEvent` (dashboard) each row names its event; on the event page it would repeat the title.
 * With `selected` each row gets a checkbox instead of its link (the dashboard's "Auswählen").
 */
export function OpenItemsList({
  items,
  showEvent = false,
  selected,
  onToggle
}: {
  items: OpenItemDto[]
  showEvent?: boolean
  selected?: ReadonlySet<string>
  onToggle?: (item: OpenItemDto) => void
}) {
  const today = localIsoDate()
  // Branchenprofil (clone): one block per booking or job instead of its name on every line
  if (showEvent && !selected && currentEdition() !== 'music') {
    const byEvent = Map.groupBy(items, (item) => item.eventId)
    return (
      <ul className="divide-y" aria-label={t('Offene Punkte')}>
        {[...byEvent.values()].map((points) => (
          <li key={points[0].eventId} className="py-3 first:pt-0 last:pb-0">
            <Link
              to="/events/$eventId"
              params={{ eventId: String(points[0].eventId) }}
              className="text-[15px] font-medium underline-offset-4 hover:underline"
            >
              {points[0].eventName}
              {points[0].bandName && currentEdition() === 'general' && (
                <span className="font-normal text-muted-foreground"> · {points[0].bandName}</span>
              )}
            </Link>
            <div className="mt-1.5">
              <OpenItemsList items={points} />
            </div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="divide-y" aria-label={t('Offene Punkte')}>
      {items.map((item) => {
        const Icon = ICONS[item.kind]
        const overdue = item.date < today && item.kind !== 'hotel' && item.kind !== 'advancing'
        return (
          <li key={openItemKey(item)} className="py-2 first:pt-0 last:pb-0">
            <Row item={item} selected={selected} onToggle={onToggle}>
              <Icon
                className={`mt-0.5 h-4 w-4 shrink-0 ${overdue ? 'text-amber-600' : 'text-muted-foreground'}`}
                aria-hidden
              />
              <span className="min-w-0">
                {showEvent && (
                  <span className="block font-medium group-hover:underline">
                    {item.eventName}
                    {/* Branchenprofil (clone): a rental booking's name holds the guest already */}
                    {item.bandName && currentEdition() !== 'rental' && (
                      <span className="font-normal text-muted-foreground"> · {item.bandName}</span>
                    )}
                  </span>
                )}
                <span className={showEvent ? 'text-muted-foreground' : 'group-hover:underline'}>
                  {openItemText(item, today)}
                </span>
              </span>
            </Row>
          </li>
        )
      })}
    </ul>
  )
}
