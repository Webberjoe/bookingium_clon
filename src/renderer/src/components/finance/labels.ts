// Branchenprofil (clone): words of the Auswertung.
import {
  EXPENSE_KINDS,
  type ExpenseKind,
  type Period,
  type RunningCost
} from '../../../../main/finance/finance'
import { t, uiLocale } from '../../../../main/i18n/translate'

export const KIND_LABELS: Record<ExpenseKind, string> = {
  material: t('Material und Waren'),
  subcontract: t('Fremdleistungen'),
  staff: t('Personal'),
  premises: t('Miete und Nebenkosten'),
  vehicles: t('Fahrzeuge'),
  travel: t('Reisekosten'),
  equipment: t('Geräte und Werkzeug'),
  software: t('Software, Telefon, Internet'),
  insurance: t('Versicherungen und Beiträge'),
  marketing: t('Werbung'),
  advice: t('Steuerberatung und Recht'),
  fees: t('Bank und Gebühren'),
  taxes: t('Steuern und Abgaben'),
  office: t('Büro und Porto'),
  other: t('Sonstiges'),
  excluded: t('Keine Ausgabe (eigene Konten, privat)')
}
export const KIND_OPTIONS = EXPENSE_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))

export const PERIOD_LABELS: Record<Period, string> = {
  this_month: t('Dieser Monat'),
  last_month: t('Letzter Monat'),
  this_quarter: t('Dieses Quartal'),
  last_quarter: t('Letztes Quartal'),
  this_year: t('Dieses Jahr'),
  last_year: t('Letztes Jahr'),
  last_12_months: t('Letzte 12 Monate'),
  custom: t('Eigener Zeitraum')
}

export const RHYTHM_LABELS: Record<RunningCost['every'], string> = {
  month: t('im Monat'),
  quarter: t('im Quartal'),
  year: t('im Jahr')
}

export const monthName = (month: string, style: 'short' | 'long' = 'long'): string =>
  new Date(`${month}-15T12:00:00`).toLocaleDateString(uiLocale(), {
    month: style,
    year: style === 'long' ? 'numeric' : '2-digit'
  })

/** "+12 %" to the year before; null where there is nothing to compare with */
export function changeText(cents: number, beforeCents: number): string | null {
  if (beforeCents <= 0) return null
  const percent = Math.round(((cents - beforeCents) / beforeCents) * 100)
  return percent === 0 ? t('wie im Vorjahr') : `${percent > 0 ? '+' : '−'}${Math.abs(percent)} %`
}
