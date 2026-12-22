// #201: the wording of one open point (pure, unit-tested).
import type { OpenItemDto } from '../../../../main/api/schemas/open_items.schema'
import { formatShortDate } from '@/lib/utils'
import { formatMoney } from '../../../../main/invoice/money'
import { t } from '../../../../main/i18n/translate'
import { currentEdition } from '../../../../main/edition/edition'

/** The event tab where the point is resolved */
export function openItemTab(
  item: OpenItemDto
): 'overview' | 'financials' | 'itinerary' | 'advancing' | 'tickets' {
  if (item.kind === 'option') return 'overview'
  if (item.kind === 'hotel') return 'itinerary'
  // Branchenprofil (clone): ticked on the stay, on top of the overview
  if (
    item.kind === 'registration' ||
    item.kind === 'block' ||
    item.kind === 'arrival' ||
    item.kind === 'release' ||
    item.kind === 'cancellation'
  )
    return 'overview'
  if (item.kind === 'advancing' || item.kind === 'tickets') return item.kind
  if (item.kind === 'papers') return 'advancing'
  return 'financials'
}

/** What is open, in one line; `today` is the local date as 2026-11-18 */
export function openItemText(item: OpenItemDto, today: string): string {
  switch (item.kind) {
    case 'contract':
      return t('Vertrag am {{formatShortDate}} verschickt, noch nicht unterschrieben zurück', {
        formatShortDate: formatShortDate(item.date)
      })
    case 'deposit': {
      // Branchenprofil (clone): a host waits for the guest's payment, not a Vorkasse
      if (currentEdition() === 'rental') {
        return item.date < today
          ? t('Zahlung seit {{date}} fällig, noch nicht eingegangen', {
              date: formatShortDate(item.date)
            })
          : t('Zahlung heute fällig')
      }
      const what = t('{{position}}. Vorkasse über {{amount}}', {
        position: item.depositPosition,
        amount: formatMoney(item.depositAmount ?? 0, 'EUR')
      })
      return item.date < today
        ? t('{{what}} seit {{formatShortDate}} fällig, noch nicht bezahlt', {
            what,
            formatShortDate: formatShortDate(item.date)
          })
        : t('{{what}} heute fällig', { what })
    }
    case 'invoice':
      return item.hasDraftInvoice
        ? t('Show am {{formatShortDate}} vorbei, Rechnung liegt noch als Entwurf vor', {
            formatShortDate: formatShortDate(item.date)
          })
        : t('Show am {{formatShortDate}} vorbei, noch keine Rechnung gestellt', {
            formatShortDate: formatShortDate(item.date)
          })
    case 'hotel':
      return t('Show am {{formatShortDate}}, noch kein Hotel eingetragen', {
        formatShortDate: formatShortDate(item.date)
      })
    case 'advancing':
      return item.advancingStatus === 'contacted'
        ? t('Show am {{formatShortDate}}: Advancing {{value}}angeschrieben, noch keine Antwort', {
            formatShortDate: formatShortDate(item.eventDate),
            value: item.advancingSince
              ? t('seit {{date}} ', { date: formatShortDate(item.advancingSince) })
              : ''
          })
        : item.advancingStatus === 'in_progress'
          ? t('Show am {{formatShortDate}}: Advancing im Austausch, noch nicht abgeschlossen', {
              formatShortDate: formatShortDate(item.eventDate)
            })
          : t('Show am {{formatShortDate}}: Advancing noch nicht begonnen', {
              formatShortDate: formatShortDate(item.eventDate)
            })
    case 'tickets':
      return item.lastReportAt
        ? t('Show am {{formatShortDate}}: letzte Ticketmeldung vom {{formatShortDate2}}', {
            formatShortDate: formatShortDate(item.eventDate),
            formatShortDate2: formatShortDate(item.lastReportAt)
          })
        : t('Show am {{formatShortDate}}: noch keine Ticketmeldung', {
            formatShortDate: formatShortDate(item.eventDate)
          })
    // Branchenprofil (clone), rental edition
    case 'registration':
      return t('Anreise am {{date}}, Meldeschein noch nicht ausgefüllt', {
        date: formatShortDate(item.eventDate)
      })
    case 'arrival':
      return t('Anreise am {{date}}: Ankunftszeit noch nicht abgesprochen', {
        date: formatShortDate(item.eventDate)
      })
    case 'block':
      return t('Anreise am {{date}}: in den anderen Kanälen noch nicht gesperrt', {
        date: formatShortDate(item.eventDate)
      })
    case 'release':
      return t('Frühere Nächte in den anderen Kanälen wieder freigeben')
    case 'cancellation':
      return t('Stornogebühr {{amount}} noch nicht in Rechnung gestellt', {
        amount: formatMoney(item.depositAmount ?? 0, 'EUR')
      })
    case 'papers':
      return t('Show im Ausland am {{formatShortDate}}: Papiere (A1, Visum, Carnet …) noch offen', {
        formatShortDate: formatShortDate(item.eventDate)
      })
    case 'option': {
      const what = item.optionRank ? t('{{rank}}. Option', { rank: item.optionRank }) : t('Option')
      return item.date < today
        ? t('{{what}} seit {{formatShortDate}} abgelaufen: bestätigen, verlängern oder absagen', {
            what,
            formatShortDate: formatShortDate(item.date)
          })
        : t('{{what}} läuft am {{formatShortDate}} ab', {
            what,
            formatShortDate: formatShortDate(item.date)
          })
    }
  }
}

/** A row's key: the deposits of an event are one row each */
export function openItemKey(item: OpenItemDto): string {
  return `${item.kind}-${item.eventId}-${item.depositPosition ?? ''}`
}
