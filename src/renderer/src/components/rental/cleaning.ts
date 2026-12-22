// Branchenprofil (clone), rental edition: the Putzplan in words (pure, unit-tested).

import type { CleaningDto } from '../../../../main/rental/RentalReportService'
import { t, uiLocale } from '../../../../main/i18n/translate'

/** "Freitag, 4.12." */
export function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric'
  })
}

/** Who comes next and when; the same day is said first, as there is little time */
export function nextGuests(row: CleaningDto): string {
  if (!row.next) return t('Keine nächste Anreise eingetragen')
  const { arrival, persons, pets } = row.next
  const time = row.next.arrivalTime || row.checkInFrom
  const parts = [
    arrival === row.day
      ? t('Gästewechsel: nächste Anreise am selben Tag')
      : t('Nächste Anreise: {{day}}', { day: dayLabel(arrival) }),
    time,
    persons > 0 ? t('{{count}} Pers.', { count: persons }) : '',
    pets > 0 ? t('mit Haustier') : ''
  ]
  return parts.filter(Boolean).join(', ')
}

/** The plan as a message: a day, then its units */
export function cleaningText(rows: CleaningDto[]): string {
  return [...new Set(rows.map((row) => row.day))]
    .map((day) =>
      [
        dayLabel(day),
        ...rows
          .filter((row) => row.day === day)
          .map((row) => {
            const until = row.checkOutUntil
              ? ` (${t('Abreise {{time}}', { time: row.checkOutUntil })})`
              : ''
            return `- ${row.unit}${until}: ${nextGuests(row)}`
          })
      ].join('\n')
    )
    .join('\n\n')
}
