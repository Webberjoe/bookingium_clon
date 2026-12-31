// Branchenprofil (clone), construction edition: words, formats and colours its parts share.
import { formatMoney } from '@/lib/invoiceLabels'
import type { CostGroup, NoteKind, TaskProblem } from '../../../../main/construction/project'
import { t, uiLocale } from '../../../../main/i18n/translate'

/** A project page's tabs, kept in the URL (?tab=) */
export const PROJECT_TABS = ['overview', 'schedule', 'costs', 'organisation', 'notes'] as const
export type ProjectTab = (typeof PROJECT_TABS)[number]
export const isProjectTab = (value: unknown): value is ProjectTab =>
  (PROJECT_TABS as readonly unknown[]).includes(value)

export const TAB_LABELS: Record<ProjectTab, string> = {
  overview: t('Übersicht'),
  schedule: t('Termine'),
  costs: t('Kosten'),
  organisation: t('Organisation'),
  notes: t('Notizen')
}

/**
 * One blue, darker the more certain it is: what happened or is billed, what is agreed, what is
 * only expected. Checked for contrast and step distance on the light and the dark surface.
 */
export const CERTAIN = 'bg-[#0f4a96] dark:bg-[#9dc8f7]'
export const AGREED = 'bg-[#338ced]'
export const EXPECTED = 'bg-[#84b9f3] dark:bg-[#1757ac]'

/** Late or over budget; always next to a word or a sign */
export const BAD_TEXT = 'text-red-700 dark:text-red-400'

export const euros = (cents: number): string => formatMoney(cents / 100, 'EUR')

/** Whole euros: planning figures are not read to the cent */
export const wholeEuros = (cents: number): string =>
  new Intl.NumberFormat(uiLocale(), {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0
  }).format(cents / 100)

/** Three digits that count: a month's share is an estimate */
export const aboutEuros = (cents: number): string =>
  new Intl.NumberFormat(uiLocale(), {
    style: 'currency',
    currency: 'EUR',
    maximumSignificantDigits: 3
  }).format(cents / 100)

const dateFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat(uiLocale(), options)
  return (iso: string): string => format.format(new Date(`${iso}T12:00:00`))
}
export const shortDay = dateFormat({ day: '2-digit', month: '2-digit', year: '2-digit' })
export const fullDay = dateFormat({ day: '2-digit', month: '2-digit', year: 'numeric' })
export const weekday = dateFormat({ weekday: 'long' })
export const dayAndMonth = dateFormat({ day: 'numeric', month: 'long' })

export function delayText(days: number): string {
  if (days === 0) return t('im Plan')
  if (days === 1) return t('1 Tag später')
  if (days === -1) return t('1 Tag früher')
  return days > 0
    ? t('{{days}} Tage später', { days })
    : t('{{days}} Tage früher', { days: Math.abs(days) })
}

export const COST_GROUP_LABELS: Record<CostGroup, string> = {
  100: t('Grundstück'),
  200: t('Vorbereitende Maßnahmen'),
  300: t('Baukonstruktionen'),
  400: t('Technische Anlagen'),
  500: t('Außenanlagen und Freiflächen'),
  600: t('Ausstattung und Kunstwerke'),
  700: t('Baunebenkosten'),
  800: t('Finanzierung')
}

export const NOTE_KIND_LABELS: Record<NoteKind, string> = {
  note: t('Notiz'),
  diary: t('Bautagebuch'),
  meeting: t('Besprechung'),
  decision: t('Entscheidung'),
  defect: t('Mangel')
}

export const TASK_PROBLEMS: Record<TaskProblem, string> = {
  planned_order: t('Das geplante Ende liegt vor dem geplanten Beginn.'),
  expected_order: t('Das erwartete Ende liegt vor dem Beginn.'),
  actual_order: t('Das tatsächliche Ende liegt vor dem tatsächlichen Beginn.'),
  start_missing: t('Bitte auch den tatsächlichen Beginn eintragen.'),
  end_missing: t('Bei 100 % bitte das tatsächliche Ende eintragen.')
}

export const PHASES = [
  t('Planung'),
  t('Rohbau'),
  t('Gebäudehülle'),
  t('Ausbau'),
  t('Außenanlagen'),
  t('Abnahme')
]

export const PROJECT_ROLES = [
  t('Bauherr'),
  t('Projektsteuerung'),
  t('Architekt'),
  t('Bauleitung'),
  t('Tragwerksplanung'),
  t('TGA-Planung'),
  t('SiGe-Koordination'),
  t('Rohbau'),
  t('Dach'),
  t('Elektro'),
  t('Heizung und Sanitär')
]

export const COMPANY_ROLES = [
  t('Geschäftsführung'),
  t('Bauleitung'),
  t('Polier'),
  t('Kalkulation und Einkauf'),
  t('Buchhaltung')
]
