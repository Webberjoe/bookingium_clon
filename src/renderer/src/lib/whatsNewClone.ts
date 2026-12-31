import { t } from '../../../main/i18n/translate'
// Branchenprofil (clone): "Was ist neu" of the clone's own versions (year.month, see
// docs/CLONE.md); a key with the full version (2026.12.1) holds what a later release of the
// same month brings. Kept apart from whatsNew.ts, which the main app fills on every release.

export const WHATS_NEW_CLONE: Record<string, string[]> = {
  // Becomes '2027.1' if it is released in January
  '2026.12.13': [
    t(
      'Jede Branche hat jetzt ihre eigenen Daten: Nach dem Wechsel (Einstellungen › Allgemein › Branche) ist nur noch zu sehen, was dazugehört. Beim Zurückwechseln ist alles wieder da.'
    ),
    t(
      'Beispieldaten zum Ausprobieren: In den Einstellungen lässt sich eine erfundene Firma mit Projekten, Rechnungen und Notizen öffnen, getrennt von Ihren eigenen Daten.'
    ),
    t(
      'Neuer Kalender: Monat, Woche und Liste mit Kalenderwochen. In der Branche Bau stehen Vorgänge, Meilensteine und Aufgaben der Baustellen mit drin, auch für einzelne Projekte.'
    ),
    t(
      'Bau: Firmen und Auftraggeber zeigen ihre Projekte, Rechnungen, Belege, E-Mails und Notizen. Eingegangene Belege von Beteiligten schlägt Bookingium bei den Kosten des Projekts vor.'
    ),
    t(
      'Neue Auswertung: Einnahmen und Ausgaben je Monat, wofür das Geld ausgegeben wird und wer es bringt, mit Vorjahr. Filter für Zeitraum, Kunde, Lieferant, Projekt und Kostenart, Export für Excel.'
    ),
    t(
      'Auswertung: Hinweise auf teurer gewordene laufende Kosten, doppelte Belege, spät zahlende Kunden und Abbuchungen ohne Beleg.'
    ),
    t(
      'Bau: Pläne aus MS Project (.mpp oder XML) lassen sich einlesen, mit Bauphasen, Abhängigkeiten, Zuständigen und Basisplan. Ein neuer Stand aktualisiert die Vorgänge, statt sie doppelt anzulegen.'
    ),
    t(
      'Bau: Kosten und Termine hängen zusammen: Sie sehen, in welchem Monat noch Geld gebraucht wird und wo mehr abgerechnet als gebaut ist.'
    ),
    t('Bau: Rechnungen einzeln bei der Kostenposition eintragen und mit dem Beleg verknüpfen.'),
    t(
      'Bau: Projektbericht als PDF, mit oder ohne Kosten, und auf der Startseite die nächsten 14 Tage aller Baustellen.'
    )
  ],
  '2026.12.12': [
    t(
      'Neue Branche „Bau“ (Einstellungen › Allgemein › Branche): Jedes Projekt hat jetzt Termine, Kosten, Organisation und Notizen.'
    ),
    t(
      'Bau: Der Terminplan vergleicht Soll und Ist, rechnet Verspätungen weiter und zeigt mit der Fortschrittslinie, wo die Arbeit steht.'
    ),
    t(
      'Bau: Notizen lassen sich mit Vorgang, Kosten und Beteiligten verknüpfen und als Aufgabe mit Frist führen.'
    ),
    t(
      'Rechner verbinden: Verweise innerhalb einer Liste, etwa die Mutterfirma, bleiben jetzt erhalten.'
    )
  ],
  '2026.12.11': [
    t(
      'Vermietung: Die Buchungsbestätigung (PDF) bringt jetzt auch Portal, Hund und Kurbeitrag mit und bleibt als Original an der Buchung. Noch einmal eingelesen, aktualisiert sie die Buchung, statt eine zweite anzulegen; in der E-Mail steht, ob sie schon übernommen ist.'
    ),
    t(
      'Vermietung: Früher importierte Buchungen ergänzt Bookingium mit einem Klick auf der Seite „Heute“ aus Ihren E-Mails. Es wird nichts gelöscht, und Ihre Eingaben bleiben.'
    ),
    t(
      'Vermietung: Die Kostenaufstellung zeigt, was über das Portal läuft und was der Gast an Sie überweist (Kurbeitrag, Aufpreis Haustier).'
    ),
    t(
      'Vermietung: Abgaben wie Bettenpauschale, Verwaltung und Webseitengebühr in der Jahresauswertung eintragen und den Reingewinn sehen.'
    )
  ],
  '2026.12.10': [
    t(
      'Vermietung: Sperrzeiten je Unterkunft, und die Kalender von Booking.com, Airbnb und Co. werden gelesen. Bookingium meldet, was dort belegt ist und hier fehlt oder dort verschwunden ist – geändert wird nichts von selbst.'
    ),
    t(
      'Vermietung: Die Buchungsbestätigung nennt Zahlbetrag und Konto mit QR-Code. Beim Stornieren fragt Bookingium nach der Gebühr und erinnert, bis sie berechnet ist.'
    ),
    t(
      'Vermietung: Putzplan und Jahresauswertung als Reiter im Belegungsplan, mit dem Kurbeitrag je Monat.'
    ),
    t(
      'Allgemein: Positionen einmal eintragen – Angebot, Auftragsbestätigung, Preis und Rechnung übernehmen sie. Aufträge haben Uhrzeiten, können mehrere Tage dauern und sich wiederholen.'
    ),
    t(
      'Behoben: Fehler bei Preisen, Steuern und beim Umbuchen, und die Rechnungsnummer aus DATEV wird wieder angenommen.'
    )
  ],
  '2026.12.9': [
    t(
      'Vermietung: Buchungsbestätigung zum Drucken oder per Mail an den Gast. Vor der Anreise gehen die Anreiseinfos mit einem Klick raus – Anfahrt, Schlüssel und WLAN tragen Sie einmal bei der Unterkunft ein.'
    ),
    t(
      'Allgemein: Angebot und Auftragsbestätigung zum Drucken oder per Mail, die Vorabklärung mit dem Kunden, und bei Aufträgen im Ausland eine Erinnerung an die A1-Bescheinigung.'
    ),
    t('Verteiler: Rundmails an Gäste oder Kunden, z. B. an alle, die schon einmal gebucht haben.'),
    t(
      'Kontoauszüge (Menü Finanzen): CAMT, CSV oder das DATEV-PDF importieren und Zahlungen den Rechnungen zuordnen. Die Auswertung zeigt, was bezahlt und was noch offen ist.'
    ),
    t(
      'Belege vom iPhone (HEIC), PDF-Seiten drehen, löschen und zusammenfügen, Rechtsform und Kleinunternehmerregelung bei der eigenen Firma, Signatur unter Rechnungs- und Bestätigungsmails.'
    ),
    t(
      'Musik: Eigene Events (Festival oder Konzert selbst veranstalten), Auslandspapiere je Tour und das Wetter zum Showtag.'
    )
  ],
  '2026.12.8': [
    t(
      'Vermietung: Eine Buchungsbestätigung (PDF) füllt die neue Buchung aus – Unterkunft, Zeitraum, Gäste, Preis und der Gast mit Adresse. Per Knopf im Buchungsfenster oder direkt am Mail-Anhang („Als Buchung übernehmen…“).'
    ),
    t(
      'Vermietung: Macht eine Verwaltung den Meldeschein, lässt sich das pro Unterkunft einstellen – Bookingium erinnert dann nicht mehr daran.'
    )
  ],
  '2026.12.7': [
    t(
      'E-Mail: Gesendete Mails zeigen ihre Empfänger, und ein wieder geöffneter Entwurf behält seine Formatierung.'
    ),
    t(
      'Rechtsklick auf Text und Links öffnet ein Menü. Listen lassen sich nach Monat filtern, der Rechnungsexport folgt dem Filter.'
    ),
    t('Neue Seite Auswertung: Umsatz und Rechnungen eines Jahres, je Monat.'),
    t('Mahnungen sind nummeriert, mit Mahngebühr und Verzugszinsen.'),
    t(
      'Musik: Optionen mit Ablaufdatum, Sperrtermine und Warnung bei Doppelbuchung, Belegungsplan der Bands, Angebot zum Drucken und Ausländersteuer (§ 50a).'
    )
  ],
  '2026.12.6': [
    t(
      'Vermietung: Geburtsdatum, Staatsangehörigkeit, Ausweisnummer und Mitreisende stehen beim Gast. Eine neue Buchung übernimmt sie in den Meldeschein – ein Stammgast muss nichts neu angeben.'
    ),
    t(
      'Vermietung: Liegt die eigene Adresse in Österreich, rechnen neue Buchungen mit 10 % USt auf die Übernachtung statt 7 %.'
    )
  ],
  '2026.12.5': [
    t(
      'Vermietung: Die Buchung zeigt, was für den Meldeschein noch fehlt – Anschrift, Reisende, Geburtsdatum, Staatsangehörigkeit, die E-Mail für die digitale Gästekarte und in Österreich die Ausweisnummer ausländischer Gäste.'
    )
  ],
  '2026.12.4': [
    t(
      'Vermietung: Die Farbe jeder Unterkunft lässt sich im Fenster der Unterkunft selbst wählen – sie gilt im Belegungsplan, auf „Heute“ und bei den Buchungen.'
    ),
    t(
      'Allgemein: Ein Auftrag hat eine einfache Seite ohne Reiter – Auftrag, Kunde, Preis mit Rechnungen, Notizen und Dokumente, jeweils direkt änderbar.'
    ),
    t('Behoben: Ein Preis wie „1.200“ wurde als 1,20 € gespeichert.')
  ],
  '2026.12.3': [
    t(
      'Vermietung: Unterkünfte haben ein eigenes Fenster zum Anlegen und Bearbeiten – Name, Art, Größe, Gäste, Zimmer, Betten, Bäder, Ausstattung, Zeiten und Adresse. Firma, Genres und Gebietsschutz der Clubs sind dort weg.'
    ),
    t(
      'Vermietung und Allgemein: keine Genres und keine Art „Radio/Medien“ mehr; E-Mail-Vorlagen sprechen von {Gast} bzw. {Kunde} statt {Band}.'
    ),
    t('Allgemein: keine Abrechnung des Veranstalters mehr am Auftrag.')
  ],
  '2026.12.2': [
    t(
      'Vermietung: Jede Ferienwohnung lässt sich genau beschreiben – Größe, Zimmer, Schlafzimmer, Betten, Bäder, wie viele Erwachsene und Kinder Platz haben, Ausstattung, An- und Abreisezeiten. Passt eine Buchung nicht, warnt Bookingium.'
    ),
    t(
      'Vermietung: Preis pro Person oder pro Wohnung, Aufschlag am Wochenende, Endreinigung und Mindestaufenthalt.'
    ),
    t(
      'Vermietung: Jede Wohnung hat ihre eigene Farbe. „Heute im Haus“ zeigt pro Wohnung, wer da ist, kommt oder geht.'
    ),
    t(
      'Einstellungen › Menü: selbst wählen, welche Bereiche links im Menü stehen und in welcher Reihenfolge, z. B. E-Mail.'
    ),
    t(
      'Allgemein, einfacher: Startseite „Heute“, ein neuer Auftrag auf einer Seite, Kunden mit Adresse, Telefon und E-Mail.'
    )
  ],
  '2026.12.1': [
    t(
      'Vermietung, einfacher: Das Menü zeigt nur noch Heute, Belegungsplan, Buchungen, Gäste, Rechnungen und Unterkünfte. Alles andere liegt unter „Weitere Bereiche“.'
    ),
    t(
      'Vermietung: Eine neue Buchung passt auf eine Seite – Unterkunft antippen, Anreise und Abreise, Personen mit Plus und Minus, woher die Buchung kommt. Preis und Name ergänzt Bookingium selbst.'
    ),
    t(
      'Vermietung: Die Buchung zeigt oben, was noch zu tun ist (sperren, Zahlung, Ankunftszeit, Meldeschein, Rechnung) zum Abhaken. Ändern geht direkt an jeder Stelle.'
    ),
    t(
      'Vermietung: Gäste haben Adresse, Telefon und E-Mail. Die Startseite „Heute“ zeigt An- und Abreisen, im Belegungsplan trägt ein Klick auf einen freien Tag eine Buchung ein.'
    )
  ],
  '2026.12': [
    t(
      'Vermietung: Die Rechnung einer Buchung enthält gleich Gast, Zeitraum, Übernachtung mit 7 % USt und den Kurbeitrag ohne USt. Eine stornierte Buchung bekommt die Stornogebühr in Rechnung.'
    ),
    t(
      'Vermietung: Saisonpreise in der Preisliste der Unterkunft, und die Provision von Booking.com und Airbnb mit der Auszahlung an der Buchung.'
    ),
    t(
      'Vermietung: Belegungsplan im Kalender, eine Zeile pro Unterkunft. Überschneidungen stehen gelb in einer zweiten Reihe.'
    ),
    t(
      'Vermietung: Ankunftszeit (offener Punkt eine Woche vor Anreise) und die Angaben für den Meldeschein an der Buchung.'
    )
  ],
  // Built on 30 November 2026, so the release carried 2026.11
  '2026.11': [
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
