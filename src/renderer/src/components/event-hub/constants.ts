import { RENTAL_STATUS_LABELS } from '@/components/rental/stayForm'
import { currentEdition } from '../../../../main/edition/edition'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { formatShortDate } from '@/lib/utils'

export const STATUS_STYLES: Record<string, string> = {
  confirmed:
    'bg-green-100 text-green-800 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-900',
  pending:
    'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-900',
  cancelled:
    'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-900'
}

/** A status in the edition's own words (Branchenprofil): a show, a stay or a job */
export const STATUS_LABELS: Record<string, string> =
  currentEdition() === 'rental'
    ? RENTAL_STATUS_LABELS
    : currentEdition() === 'general'
      ? { confirmed: t('Zugesagt'), pending: t('Angefragt'), cancelled: t('Abgesagt') }
      : { confirmed: t('Bestätigt'), pending: t('Ausstehend'), cancelled: t('Storniert') }

/** A held date in words: "1. Option bis 12.12.2026", "Option bis …" without a rank */
export function optionLabel(event: { optionUntil: string | null; optionRank: number | null }) {
  if (!event.optionUntil) return ''
  const what = event.optionRank ? t('{{rank}}. Option', { rank: event.optionRank }) : t('Option')
  return t('{{what}} bis {{date}}', { what, date: formatShortDate(event.optionUntil) })
}

/** The status badge's text: a pending event with an option says which option it is */
export function statusText(event: {
  status: string
  optionUntil?: string | null
  optionRank?: number | null
}): string {
  const status = event.status || 'pending'
  if (status === 'pending' && event.optionUntil) {
    return optionLabel({ optionUntil: event.optionUntil, optionRank: event.optionRank ?? null })
  }
  return STATUS_LABELS[status] ?? status
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

// Event hub tabs; the active one is kept in the URL (?tab=...)
export const EVENT_TABS = [
  'overview',
  'itinerary',
  'financials',
  'advancing',
  'tickets',
  'settlement',
  'documents',
  'mails'
] as const
export type EventTab = (typeof EVENT_TABS)[number]

export function isEventTab(value: unknown): value is EventTab {
  return typeof value === 'string' && (EVENT_TABS as readonly string[]).includes(value)
}

/**
 * Former tabs, now sections: Advancing in Ablauf (`itinerary`), Tickets and Abrechnung in Geld
 * (`financials`); E-Mails are part of Dokumente
 */
export const EVENT_TAB_ALIASES: Partial<Record<string, EventTab>> = {
  advancing: 'itinerary',
  tickets: 'financials',
  settlement: 'financials',
  mails: 'documents'
}
