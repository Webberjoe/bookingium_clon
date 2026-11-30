import { t } from '../../../main/i18n/translate'
// Branchenprofil (clone): "Was ist neu" of the clone's own versions (year.month, see
// docs/CLONE.md). Kept apart from whatsNew.ts, which the main app fills on every release.

export const WHATS_NEW_CLONE: Record<string, string[]> = {
  '2026.12': [
    t(
      'Bookingium Branchen ist jetzt eine eigene App neben Bookingium, mit eigenem Datenordner. Beide lassen sich nebeneinander installieren, keine ersetzt die andere.'
    ),
    t(
      'Vermietung: Jede Unterkunft hat eine Preisliste (pro Person und Nacht, Haustier, Kurbeitrag) und die Kanäle, auf denen sie angeboten wird. Eine neue Buchung bekommt daraus ihren Preis und, bei direkter Buchung, Website oder Tourismusportal, die Zahlungsfrist vor Anreise.'
    ),
    t(
      'Vermietung: Offene Punkte für den Meldeschein ab Anreise und für das Sperren in den anderen Kanälen. Beides lässt sich an der Buchung abhaken.'
    ),
    t(
      'Vermietung: Kalender und Buchungsliste zeigen den ganzen Aufenthalt von der Anreise bis zur Abreise.'
    )
  ]
}
