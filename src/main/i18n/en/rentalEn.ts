// Branchenprofil (clone): English texts of the rental edition's stay (components/rental)

export const rentalEn: Record<string, string> = {
  '1 Erwachsener': '1 adult',
  '{{count}} Erwachsene': '{{count}} adults',
  '1 Kind ({{ages}})': '1 child ({{ages}})',
  '{{count}} Kinder ({{ages}})': '{{count}} children ({{ages}})',
  '1 Haustier': '1 pet',
  '{{count}} Haustiere': '{{count}} pets',
  '1 Nacht': '1 night',
  '{{count}} Nächte': '{{count}} nights',
  Abreise: 'Departure',
  Aufenthalt: 'Stay',
  'Bitte die Abreise eintragen.': 'Please enter the departure.',
  'Die Abreise muss nach der Anreise liegen.': 'The departure must be after the arrival.',
  'Direkt (Telefon, E-Mail)': 'Direct (phone, email)',
  'Eigene Website': 'Own website',
  Erwachsene: 'Adults',
  Ferienwohnung: 'Holiday flat',
  Gäste: 'Guests',
  Haustiere: 'Pets',
  'Tourismusportal (feratel)': 'Tourism portal (feratel)',
  Zimmer: 'Room',

  // Open points
  'Anreise am {{date}}, Meldeschein noch nicht ausgefüllt':
    'Arrival on {{date}}, registration form not filled in yet',
  'Anreise am {{date}}: in den anderen Kanälen noch nicht gesperrt':
    'Arrival on {{date}}: not blocked in the other channels yet',

  // Price, Kurbeitrag and ticks on a booking
  Kurbeitrag: 'Tourist tax',
  'Meldeschein ausgefüllt': 'Registration form filled in',
  'In den anderen Kanälen gesperrt': 'Blocked in the other channels',

  // A unit's price list
  'Preise bitte als Betrag in Euro, z. B. 42,50.': 'Prices as an amount in euros, e.g. 42.50.',
  'Kinder ab Alter: bitte 0 bis 17.': 'Children from age: 0 to 17, please.',
  'Zahlung fällig: bitte eine Zahl von Tagen.': 'Payment due: a number of days, please.',
  'Preise gespeichert': 'Prices saved',
  'Preise konnten nicht gespeichert werden': 'Prices could not be saved',
  'Preise und Kanäle': 'Prices and channels',
  'Preis pro Person und Nacht (€, inkl. MwSt.)': 'Price per person and night (€, incl. VAT)',
  'z. B. 42,50': 'e.g. 42.50',
  'Haustier pro Aufenthalt (€)': 'Pet per stay (€)',
  'Kurbeitrag Erwachsene pro Nacht (€)': 'Tourist tax per adult and night (€)',
  'Kurbeitrag Kinder pro Nacht (€)': 'Tourist tax per child and night (€)',
  'Kurbeitrag für Kinder ab Alter': 'Tourist tax for children from age',
  'Zahlung fällig, Tage vor Anreise': 'Payment due, days before arrival',
  'Angeboten auf': 'Offered on',
  'Pro Person und Nacht': 'Per person and night',
  Haustier: 'Pet',
  '{{adult}} Erwachsene, {{child}} Kinder ab {{age}} Jahren':
    '{{adult}} adults, {{child}} children from {{age}}',
  Zahlung: 'Payment',
  '{{persons}} Gäste, die Unterkunft hat Platz für {{max}}':
    '{{persons}} guests, the property has room for {{max}}',
  'In der Unterkunft sind keine Haustiere erlaubt': 'No pets allowed in this property',
  'Haustiere erlaubt': 'Pets allowed',
  'Noch keine Preisliste. Bis dahin wird der Preis jeder Buchung von Hand eingetragen.':
    'No price list yet. Until then, each booking gets its price by hand.',
  'nicht erlaubt': 'not allowed',
  erlaubt: 'allowed',
  '{{amount}} pro Aufenthalt': '{{amount}} per stay',
  'Kurbeitrag pro Nacht': 'Tourist tax per night',
  '{{days}} Tage vor Anreise': '{{days}} days before arrival',

  // Was ist neu (lib/whatsNewClone.ts)
  'Bookingium Branchen ist jetzt eine eigene App neben Bookingium, mit eigenem Datenordner. Beide lassen sich nebeneinander installieren, keine ersetzt die andere.':
    'Bookingium Branchen is now an app of its own next to Bookingium, with its own data folder. Both can be installed side by side; neither replaces the other.',
  'Vermietung: Jede Unterkunft hat eine Preisliste (pro Person und Nacht, Haustier, Kurbeitrag) und die Kanäle, auf denen sie angeboten wird. Eine neue Buchung bekommt daraus ihren Preis und, bei direkter Buchung, Website oder Tourismusportal, die Zahlungsfrist vor Anreise.':
    'Rental: every property has a price list (per person and night, pet, tourist tax) and the channels it is offered on. A new booking takes its price from it and, when booked directly, on the website or the tourism portal, the payment due date before arrival.',
  'Vermietung: Offene Punkte für den Meldeschein ab Anreise und für das Sperren in den anderen Kanälen. Beides lässt sich an der Buchung abhaken.':
    'Rental: open points for the registration form from arrival on and for blocking the other channels. Both can be ticked on the booking.',
  'Vermietung: Kalender und Buchungsliste zeigen den ganzen Aufenthalt von der Anreise bis zur Abreise.':
    'Rental: the calendar and the booking list show the whole stay from arrival to departure.',

  // Package B: invoice, seasons, commission, occupancy, arrival time, Meldeschein
  'Anreise am {{date}}: Ankunftszeit noch nicht abgesprochen':
    'Arrival on {{date}}: arrival time not agreed yet',
  Belegung: 'Occupancy',
  Vormonat: 'Previous month',
  'Nächster Monat': 'Next month',
  'Noch keine Unterkunft angelegt.': 'No property yet.',
  'Angaben gespeichert': 'Details saved',
  'Beträge bitte in Euro, z. B. 120,50.': 'Amounts in euros, e.g. 120.50.',
  Ankunftszeit: 'Arrival time',
  'z. B. ca. 18 Uhr': 'e.g. around 6 pm',
  'Provision des Kanals (€)': "Channel's commission (€)",
  'Stornogebühr (€, inkl. MwSt.)': 'Cancellation fee (€, incl. VAT)',
  'Anschrift des Gastes': "Guest's address",
  'Reisende (für den Meldeschein)': 'Travellers (for the registration form)',
  offen: 'open',
  Meldeschein: 'Registration form',
  'noch keine Angaben': 'no details yet',
  'Vermietung: Eine Buchungsbestätigung (PDF) füllt die neue Buchung aus – Unterkunft, Zeitraum, Gäste, Preis und der Gast mit Adresse. Per Knopf im Buchungsfenster oder direkt am Mail-Anhang („Als Buchung übernehmen…“).':
    'Rental: a booking confirmation (PDF) fills in the new booking: property, dates, guests, price and the guest with address. Via a button in the booking window or straight from the mail attachment ("Take over as a booking…").',
  'Vermietung: Buchungsbestätigung zum Drucken oder per Mail an den Gast. Vor der Anreise gehen die Anreiseinfos mit einem Klick raus – Anfahrt, Schlüssel und WLAN tragen Sie einmal bei der Unterkunft ein.':
    'Rental: booking confirmation to print or mail to the guest. Before arrival the arrival information goes out with one click – enter directions, keys and Wi-Fi once on the property.',
  'Allgemein: Angebot und Auftragsbestätigung zum Drucken oder per Mail, die Vorabklärung mit dem Kunden, und bei Aufträgen im Ausland eine Erinnerung an die A1-Bescheinigung.':
    'General: offer and order confirmation to print or mail, the preparation mail to the customer, and for jobs abroad a reminder of the A1 certificate.',
  'Verteiler: Rundmails an Gäste oder Kunden, z. B. an alle, die schon einmal gebucht haben.':
    'Mailing lists: mailings to guests or customers, e.g. to everyone who has booked before.',
  'Kontoauszüge (Menü Finanzen): CAMT, CSV oder das DATEV-PDF importieren und Zahlungen den Rechnungen zuordnen. Die Auswertung zeigt, was bezahlt und was noch offen ist.':
    'Bank statements (Finance menu): import CAMT, CSV or the DATEV PDF and match payments to invoices. The report shows what is paid and what is still open.',
  'Belege vom iPhone (HEIC), PDF-Seiten drehen, löschen und zusammenfügen, Rechtsform und Kleinunternehmerregelung bei der eigenen Firma, Signatur unter Rechnungs- und Bestätigungsmails.':
    'Receipts from the iPhone (HEIC), turn, remove and merge PDF pages, legal form and small-business rule for your own company, signature under invoice and confirmation mails.',
  'Musik: Eigene Events (Festival oder Konzert selbst veranstalten), Auslandspapiere je Tour und das Wetter zum Showtag.':
    'Music: own events (run a festival or concert yourself), papers for shows abroad per tour and the weather for the show day.',
  'Vermietung: Macht eine Verwaltung den Meldeschein, lässt sich das pro Unterkunft einstellen – Bookingium erinnert dann nicht mehr daran.':
    'Rental: if a property manager handles the registration form, set it per property and Bookingium no longer reminds you of it.',
  'E-Mail: Gesendete Mails zeigen ihre Empfänger, und ein wieder geöffneter Entwurf behält seine Formatierung.':
    'Email: sent mails show their recipients, and a reopened draft keeps its formatting.',
  'Rechtsklick auf Text und Links öffnet ein Menü. Listen lassen sich nach Monat filtern, der Rechnungsexport folgt dem Filter.':
    'Right-clicking text and links opens a menu. Lists can be filtered by month, and the invoice export follows the filter.',
  'Neue Seite Auswertung: Umsatz und Rechnungen eines Jahres, je Monat.':
    'New Report page: revenue and invoices of a year, per month.',
  'Mahnungen sind nummeriert, mit Mahngebühr und Verzugszinsen.':
    'Payment reminders are numbered, with a dunning fee and default interest.',
  'Musik: Optionen mit Ablaufdatum, Sperrtermine und Warnung bei Doppelbuchung, Belegungsplan der Bands, Angebot zum Drucken und Ausländersteuer (§ 50a).':
    "Music: options with an expiry date, blocked dates and a double-booking warning, the bands' occupancy plan, a printable offer and withholding tax for foreign bands (§ 50a).",
  'Vermietung: Geburtsdatum, Staatsangehörigkeit, Ausweisnummer und Mitreisende stehen beim Gast. Eine neue Buchung übernimmt sie in den Meldeschein – ein Stammgast muss nichts neu angeben.':
    'Rental: date of birth, nationality, ID document and companions are kept with the guest. A new booking takes them into the registration form, so a returning guest is not asked again.',
  'Vermietung: Liegt die eigene Adresse in Österreich, rechnen neue Buchungen mit 10 % USt auf die Übernachtung statt 7 %.':
    'Rental: with your own address in Austria, new bookings charge 10 % VAT on lodging instead of 7 %.',
  Geburtsdatum: 'Date of birth',
  Staatsangehörigkeit: 'Nationality',
  'z. B. deutsch': 'e.g. German',
  'Ausweisnummer (in Österreich für ausländische Gäste)':
    'ID document number (in Austria for foreign guests)',
  'Mitreisende (für den Meldeschein)': 'Companions (for the registration form)',
  'Eine Person pro Zeile: Name, Geburtsdatum, Staatsangehörigkeit':
    'One person per line: name, date of birth, nationality',
  'geb. {{date}}': 'born {{date}}',
  'Ausweis {{number}}': 'ID {{number}}',
  'kein Geburtsdatum, keine Staatsangehörigkeit': 'no date of birth, no nationality',
  '{{count}} Mitreisende hinterlegt': '{{count}} companions on file',
  'Vermietung: Die Buchung zeigt, was für den Meldeschein noch fehlt – Anschrift, Reisende, Geburtsdatum, Staatsangehörigkeit, die E-Mail für die digitale Gästekarte und in Österreich die Ausweisnummer ausländischer Gäste.':
    "Rental: a booking shows what the registration form still lacks – address, travellers, date of birth, nationality, the e-mail for the digital guest card and, in Austria, foreign guests' ID document number.",
  'Anschrift des Gastes fehlt': "Guest's address missing",
  '{{listed}} von {{expected}} Reisenden eingetragen':
    '{{listed}} of {{expected}} travellers entered',
  'Geburtsdatum fehlt bei {{name}}': 'Date of birth missing for {{name}}',
  'Staatsangehörigkeit fehlt bei {{name}}': 'Nationality missing for {{name}}',
  'Ausweisnummer fehlt bei {{name}} (Pflicht in Österreich)':
    'ID document number missing for {{name}} (required in Austria)',
  'E-Mail des Gastes fehlt (für die digitale Gästekarte)':
    "Guest's e-mail missing (for the digital guest card)",
  'Eine Person pro Zeile: Name, Geburtsdatum, Staatsangehörigkeit (in Österreich bei ausländischen Gästen noch die Ausweisnummer)':
    'One person per line: name, date of birth, nationality (in Austria add the ID document number for foreign guests)',
  Provision: 'Commission',
  'Auszahlung {{amount}}': 'payout {{amount}}',
  Stornogebühr: 'Cancellation fee',
  'Angaben bearbeiten': 'Edit details',
  'Provision: bitte 0 bis 50 Prozent.': 'Commission: 0 to 50 percent, please.',
  'Saison: bitte Beginn, Ende (nicht davor) und Preis eintragen.':
    'Season: enter start, end (not before it) and price, please.',
  'Provision Booking.com / Airbnb (%)': 'Commission Booking.com / Airbnb (%)',
  'z. B. 15': 'e.g. 15',
  'Saisonpreise pro Person und Nacht': 'Seasonal prices per person and night',
  'Saison {{n}} von': 'Season {{n}} from',
  'Saison {{n}} bis': 'Season {{n}} to',
  'Saison {{n}} Preis (€)': 'Season {{n}} price (€)',
  'Preis (€)': 'Price (€)',
  'Saison {{n}} entfernen': 'Remove season {{n}}',
  'Saison hinzufügen': 'Add season',
  'Nächte in einer Saison kosten deren Preis, alle anderen den Preis oben.':
    'Nights in a season cost its price, all others the price above.',
  Saisonpreise: 'Seasonal prices',
  '{{percent}} % bei Booking.com und Airbnb': '{{percent}} % on Booking.com and Airbnb',
  'Vermietung: Die Rechnung einer Buchung enthält gleich Gast, Zeitraum, Übernachtung mit 7 % USt und den Kurbeitrag ohne USt. Eine stornierte Buchung bekommt die Stornogebühr in Rechnung.':
    "Rental: a booking's invoice comes with the guest, the period, the stay at 7 % VAT and the tourist tax without VAT. A cancelled booking is billed its cancellation fee.",
  'Vermietung: Saisonpreise in der Preisliste der Unterkunft, und die Provision von Booking.com und Airbnb mit der Auszahlung an der Buchung.':
    "Rental: seasonal prices in the property's price list, and the commission of Booking.com and Airbnb with the payout on the booking.",
  'Vermietung: Belegungsplan im Kalender, eine Zeile pro Unterkunft. Überschneidungen stehen gelb in einer zweiten Reihe.':
    'Rental: occupancy plan in the calendar, one row per property. Overlaps show in amber in a second row.',
  'Vermietung: Ankunftszeit (offener Punkt eine Woche vor Anreise) und die Angaben für den Meldeschein an der Buchung.':
    'Rental: arrival time (an open point a week before arrival) and the details for the registration form on the booking.',
  // Simple rental edition (Heute, Belegungsplan, booking on one page, guests, setup)
  '+ Neuen Gast anlegen': '+ Add a new guest',
  '+ Neuer Gast': '+ New guest',
  '1 Gast': '1 guest',
  'Alle Buchungen': 'All bookings',
  'Alle Gäste': 'All guests',
  'Alle Gäste mit Kontakt und Aufenthalten.': 'Every guest with contact details and stays.',
  'Alles auf einer Seite. Preis und Name der Buchung ergänzt Bookingium selbst.':
    "Everything on one page. Bookingium fills in the price and the booking's name itself.",
  Alter: 'Age',
  'Alter der Kinder bei Anreise': "Children's ages on arrival",
  'Alter von Kind {{number}}': 'Age of child {{number}}',
  'Angefragt / reserviert': 'Requested / reserved',
  'Ankunft und Meldeschein': 'Arrival and registration form',
  'Ankunftszeit vereinbart': 'Arrival time agreed',
  Anreise: 'Arrival',
  Aufenthalte: 'Stays',
  'Bei Buchungen über mehrere Kanäle erinnert Bookingium daran, die Nächte überall zu sperren.':
    'With bookings from several channels, Bookingium reminds you to block the nights everywhere.',
  'Bei „{{name}}“ bitte Gäste als Zahl und den Preis in Euro eintragen.':
    'For “{{name}}”, enter the guests as a number and the price in euros, please.',
  Belegungsplan: 'Occupancy plan',
  'Bezahlt über {{channel}}': 'Paid via {{channel}}',
  'Bitte bei jedem Kind das Alter eintragen (0 bis 17).':
    'Please enter the age of each child (0 to 17).',
  'Bitte die Anreise eintragen.': 'Please enter the arrival.',
  'Bitte eine Unterkunft wählen.': 'Please choose a property.',
  'Bitte einen Gast wählen oder neu anlegen.': 'Please choose a guest or add a new one.',
  'Bitte mindestens eine Person.': 'At least one person, please.',
  'Buchung gelöscht': 'Booking deleted',
  'Buchung gespeichert': 'Booking saved',
  'Buchung konnte nicht gelöscht werden': 'Booking could not be deleted',
  'Buchung konnte nicht gespeichert werden': 'Booking could not be saved',
  'Buchung nicht gefunden.': 'Booking not found.',
  'Buchung speichern': 'Save booking',
  'Buchung stornieren?': 'Cancel the booking?',
  'Buchung wird geladen…': 'Loading booking…',
  'Buchung „{{name}}“ löschen?': 'Delete booking “{{name}}”?',
  'Buchungsnummer (falls vorhanden)': 'Booking number (if any)',
  'Der Kanal zahlt nach der Abreise aus.': 'The channel pays out after departure.',
  'Die erste Buchung eintragen': 'Enter the first booking',
  'Diese Buchung ist storniert. Die Nächte sind wieder frei.':
    'This booking is cancelled. The nights are free again.',
  'Dokumente und E-Mails': 'Documents and e-mails',
  'Eigene Daten für die Rechnungen (Name, Adresse, Bank)':
    'Your own details for invoices (name, address, bank)',
  'Ein Gast mit Buchungen kann nicht gelöscht werden.': 'A guest with bookings cannot be deleted.',
  'Ein Klick auf einen freien Tag trägt dort eine neue Buchung ein.':
    'Click a free day to enter a new booking there.',
  'Erst Abreise und Gäste eintragen, dann zeigt die Liste, was zu tun ist.':
    'Enter departure and guests first; then the list shows what is to do.',
  'Erste Schritte': 'First steps',
  'Fertig eingerichtet': 'All set up',
  'Fest buchen': 'Confirm booking',
  'Fest gebucht': 'Confirmed',
  'Für diese Unterkunft ist keine Preisliste hinterlegt: bitte den Preis eintragen.':
    'This property has no price list: please enter the price.',
  Gast: 'Guest',
  'Gast anlegen': 'Add guest',
  'Gast gelöscht': 'Guest deleted',
  'Gast gespeichert': 'Guest saved',
  'Gast konnte nicht angelegt werden': 'Guest could not be added',
  'Gast konnte nicht gelöscht werden': 'Guest could not be deleted',
  'Gast konnte nicht gespeichert werden': 'Guest could not be saved',
  'Gast nicht gefunden.': 'Guest not found.',
  'Gast suchen…': 'Search guest…',
  'Gast wird geladen…': 'Loading guest…',
  'Gast „{{name}}“ angelegt': 'Guest “{{name}}” added',
  'Gast „{{name}}“ löschen?': 'Delete guest “{{name}}”?',
  'Gebucht über': 'Booked via',
  'Gäste suchen': 'Search guests',
  'Höchstens Gäste': 'Maximum guests',
  'Ihre Daten für die Rechnungen': 'Your details for invoices',
  'Ihre Ferienwohnungen und Zimmer': 'Your holiday apartments and rooms',
  'Kein Gast mit diesem Namen.': 'No guest with this name.',
  'Kein Gast passt zur Suche.': 'No guest matches the search.',
  'Keine Notizen.': 'No notes.',
  Kinder: 'Children',
  'Laut Preisliste: {{amount}}. Nur ausfüllen, wenn der Preis abweicht.':
    'By the price list: {{amount}}. Fill in only if the price differs.',
  'Mit dem Preis pro Person und Nacht rechnet Bookingium jeden Aufenthalt selbst aus. Saisonpreise und Kurbeitrag kommen später dazu.':
    'With the price per person and night, Bookingium works out every stay itself. Seasonal prices and tourist tax can follow later.',
  'Name und Adresse stehen später auf jeder Rechnung. Bank und Steuernummer folgen in den Einstellungen.':
    'Name and address go on every invoice. Bank and tax number follow in the settings.',
  'Name, Ort, Telefon oder E-Mail suchen…': 'Search name, town, phone or e-mail…',
  'Neue Buchung': 'New booking',
  'Neue Buchung für diesen Gast': 'New booking for this guest',
  'Neue Buchung: {{unit}} ab {{date}}': 'New booking: {{unit}} from {{date}}',
  'Neuen Gast anlegen': 'Add a new guest',
  'Neuer Gast': 'New guest',
  'Nichts zu tun: alle Zahlungen da, Ankunftszeiten vereinbart, Meldescheine ausgefüllt und Rechnungen gestellt.':
    'Nothing to do: all payments in, arrival times agreed, registration forms filled in and invoices issued.',
  'Noch keine Buchung.': 'No booking yet.',
  'Noch keine Gäste. Gäste entstehen auch direkt beim Eintragen einer Buchung.':
    'No guests yet. Guests are also added right when entering a booking.',
  'Noch keine Rechnung. Bookingium füllt sie mit Gast, Zeitraum und Kurbeitrag vor.':
    'No invoice yet. Bookingium fills it with guest, period and tourist tax.',
  'Notiz (optional)': 'Note (optional)',
  'Nur angefragt': 'Requested only',
  'Nur angefragt / reserviert': 'Requested / reserved only',
  'Nur der Name ist Pflicht. Adresse und Kontakt können Sie später ergänzen.':
    'Only the name is required. Address and contact can follow later.',
  'Preis bitte in Euro, z. B. 840 oder 840,50.': 'Price in euros, please, e.g. 840 or 840.50.',
  'Preis für den Aufenthalt': 'Price of the stay',
  'Preis für den Aufenthalt (inkl. MwSt.)': 'Price of the stay (incl. VAT)',
  'Preis gespeichert': 'Price saved',
  'Preis konnte nicht gespeichert werden': 'Price could not be saved',
  'Preis pro Person und Nacht (€)': 'Price per person and night (€)',
  'Preis ändern': 'Change price',
  'Preise eintragen, damit Bookingium jeden Aufenthalt selbst ausrechnet':
    'Enter prices so Bookingium works out every stay itself',
  'Preisliste: {{amount}}': 'Price list: {{amount}}',
  'Rechnung gestellt': 'Invoice issued',
  'Schritt {{step}} von {{count}}': 'Step {{step}} of {{count}}',
  'Später einrichten': 'Set up later',
  'Stornieren…': 'Cancel…',
  'Storno zurücknehmen': 'Undo cancellation',
  'Straße und Hausnummer': 'Street and number',
  'Unterkunft anlegen': 'Add property',
  'Unterkunft entfernen': 'Remove property',
  'Unterkunft öffnen › Preisliste': 'Open property › price list',
  'Unterkünfte anlegen (Ferienwohnungen oder Zimmer)':
    'Add properties (holiday apartments or rooms)',
  'Weitere Bereiche': 'More areas',
  'Weitere Unterkunft': 'Another property',
  'Welche Unterkunft wann belegt ist': 'Which property is taken when',
  'Willkommen bei Bookingium': 'Welcome to Bookingium',
  'Wo werden Sie gebucht?': 'Where do guests book you?',
  'Wofür möchten Sie das Programm nutzen? Das lässt sich später in den Einstellungen ändern.':
    'What would you like to use the program for? You can change this later in the settings.',
  'Woher kommt die Buchung?': 'Where does the booking come from?',
  'Zahlung erhalten': 'Payment received',
  'Zu allen Buchungen': 'To all bookings',
  'Zu allen Gästen': 'To all guests',
  'Zu den Unterkünften': 'To the properties',
  'Zu erledigen': 'To do',
  'Zuletzt da': 'Last stay',
  'Zur Startseite': 'To the start page',
  'am Anreisetag mit den Gästen': 'on the day of arrival, with the guests',
  'außerhalb erledigt': 'done elsewhere',
  'kein Telefon': 'no phone',
  'keine E-Mail': 'no e-mail',
  'keine gewählt': 'none chosen',
  'noch kein Preis': 'no price yet',
  'noch nicht eingetragen': 'not entered yet',
  'nur angefragt': 'requested only',
  'siehe Zahlung': 'see payment',
  'unten bei „Zahlung“ erstellen': 'create it below under “Payment”',
  'vermerkt am {{date}}': 'noted on {{date}}',
  'z. B. Babybett gewünscht, kommt mit dem Zug': 'e.g. cot wanted, arrives by train',
  'z. B. Familie Muster oder Anna Muster': 'e.g. Muster family or Anna Muster',
  'z. B. Ferienwohnung Bergblick': 'e.g. Bergblick apartment',
  'z. B. Stammgast, mag die Wohnung im Erdgeschoss':
    'e.g. regular guest, likes the ground-floor apartment',
  '{{count}} Gäste': '{{count}} guests',
  '{{count}} Pers.': '{{count}} pers.',
  '{{label}}: mehr': '{{label}}: more',
  '{{label}}: weniger': '{{label}}: fewer',
  'Überschneidung: doppelt belegt': 'Overlap: double-booked',
  '€ (inkl. MwSt.)': '€ (incl. VAT)',
  'Die E-Mail-Adresse sieht nicht richtig aus.': 'The e-mail address does not look right.',
  'Bitte den Namen des Gastes eintragen.': "Please enter the guest's name.",
  'Vermietung, einfacher: Das Menü zeigt nur noch Heute, Belegungsplan, Buchungen, Gäste, Rechnungen und Unterkünfte. Alles andere liegt unter „Weitere Bereiche“.':
    'Rental, simpler: the menu shows only Today, Occupancy plan, Bookings, Guests, Invoices and Properties. Everything else waits under “More areas”.',
  'Vermietung: Eine neue Buchung passt auf eine Seite – Unterkunft antippen, Anreise und Abreise, Personen mit Plus und Minus, woher die Buchung kommt. Preis und Name ergänzt Bookingium selbst.':
    'Rental: a new booking fits on one page - pick the property, arrival and departure, people with plus and minus, where the booking comes from. Bookingium fills in price and name.',
  'Vermietung: Die Buchung zeigt oben, was noch zu tun ist (sperren, Zahlung, Ankunftszeit, Meldeschein, Rechnung) zum Abhaken. Ändern geht direkt an jeder Stelle.':
    'Rental: a booking shows what is still to do (block, payment, arrival time, registration form, invoice) as ticks. Changes are made right where things are shown.',
  'Vermietung: Gäste haben Adresse, Telefon und E-Mail. Die Startseite „Heute“ zeigt An- und Abreisen, im Belegungsplan trägt ein Klick auf einen freien Tag eine Buchung ein.':
    'Rental: guests have an address, phone and e-mail. The start page “Today” shows arrivals and departures; in the occupancy plan a click on a free day enters a booking.',
  // Rental units described, menu choice, start page
  '1 Rechnung ist noch nicht bezahlt ({{amount}}).': '1 invoice is not paid yet ({{amount}}).',
  '1 Schlafzimmer': '1 bedroom',
  'Abreise bis': 'Check-out until',
  'Abreise {{time}}': 'Check-out {{time}}',
  'Anreise ab': 'Check-in from',
  'Anreise {{time}}': 'Check-in {{time}}',
  'Aufschlag Freitag und Samstag (%)': 'Surcharge Friday and Saturday (%)',
  Aufzug: 'Lift',
  Ausstattung: 'Amenities',
  Babybett: 'Baby cot',
  Balkon: 'Balcony',
  Barrierefrei: 'Step-free',
  'Beschreibung für Gäste': 'Description for guests',
  Betten: 'Beds',
  'Bookingium rechnet den Preis aus, sobald Unterkunft und Daten gewählt sind.':
    'Bookingium works out the price once property and dates are chosen.',
  'Buchung eintragen': 'Enter booking',
  Bäder: 'Bathrooms',
  'Die Einstellungen stehen immer im Menü.': 'Settings always stay in the menu.',
  'Die nächsten 7 Tage': 'The next 7 days',
  'E-Auto laden': 'EV charging',
  Endreinigung: 'Final cleaning',
  'Endreinigung pro Aufenthalt (€)': 'Final cleaning per stay (€)',
  Etage: 'Floor',
  Fernseher: 'TV',
  'Fr und Sa +{{percent}} %': 'Fri and Sat +{{percent}} %',
  Garten: 'Garden',
  'Größe (m²)': 'Size (m²)',
  'Größe: bitte in Quadratmetern, z. B. 55.': 'Size: in square metres, please, e.g. 55.',
  'Gäste insgesamt': 'Guests in all',
  'Gäste insgesamt: mindestens 1.': 'Guests in all: at least 1.',
  'Heute im Haus': 'In the house today',
  'Keine An- oder Abreisen in den nächsten 7 Tagen.':
    'No arrivals or departures in the next 7 days.',
  Küche: 'Kitchen',
  Menü: 'Menu',
  Mindestaufenthalt: 'Minimum stay',
  'Mindestaufenthalt (Nächte)': 'Minimum stay (nights)',
  'Mindestaufenthalt: bitte mindestens 1 Nacht.': 'Minimum stay: at least 1 night, please.',
  Nichtraucher: 'Non-smoking',
  'Noch keine Beschreibung. Mit Größe, Zimmern und wie viele Gäste Platz haben warnt Bookingium, wenn eine Buchung nicht passt.':
    'No description yet. With size, rooms and how many guests fit, Bookingium warns when a booking does not fit.',
  Parkplatz: 'Parking',
  'Preis gilt': 'Price applies',
  'Preis pro Nacht (€, inkl. MwSt.)': 'Price per night (€, incl. VAT)',
  'Pro Nacht': 'Per night',
  'Saisonpreise pro Nacht': 'Seasonal prices per night',
  Sauna: 'Sauna',
  Schlafzimmer: 'Bedrooms',
  Spülmaschine: 'Dishwasher',
  Terrasse: 'Terrace',
  'Vorschlag wiederherstellen': 'Restore the suggestion',
  WLAN: 'Wi-Fi',
  Waschmaschine: 'Washing machine',
  'Welche Bereiche links im Menü stehen. Alle anderen liegen unter „Weitere Bereiche“. Gilt nur auf diesem Computer.':
    'Which areas stand in the menu on the left. All others wait under “More areas”. Applies to this computer only.',
  'Wochenend-Aufschlag: bitte 0 bis 200 Prozent.': 'Weekend surcharge: 0 to 200 percent, please.',
  'Zahlung heute fällig': 'Payment due today',
  'Zahlung seit {{date}} fällig, noch nicht eingegangen':
    'Payment due since {{date}}, not received yet',
  'bis {{day}}': 'until {{day}}',
  'davon Erwachsene höchstens': 'of which adults at most',
  'davon Kinder höchstens': 'of which children at most',
  'frei bis {{day}}': 'free until {{day}}',
  'frei in den nächsten 30 Tagen': 'free for the next 30 days',
  'kommt heute': 'arrives today',
  'kommt in {{unit}}': 'arrives at {{unit}}',
  'pro Nacht für die ganze Unterkunft': 'per night for the whole property',
  'pro Person und Nacht': 'per person and night',
  'reist aus {{unit}} ab': 'leaves {{unit}}',
  'reist heute ab': 'leaves today',
  'z. B. 10': 'e.g. 10',
  'z. B. 10 Uhr': 'e.g. 10 am',
  'z. B. 16 Uhr': 'e.g. 4 pm',
  'z. B. 55': 'e.g. 55',
  'z. B. Erdgeschoss': 'e.g. ground floor',
  'z. B. Helle Wohnung mit Bergblick, Schlafzimmer mit Doppelbett…':
    'e.g. Bright apartment with mountain view, bedroom with double bed…',
  '{{count}} Erwachsene, die Unterkunft ist für höchstens {{max}}':
    '{{count}} adults, the property takes at most {{max}}',
  '{{count}} Kinder, die Unterkunft ist für höchstens {{max}}':
    '{{count}} children, the property takes at most {{max}}',
  '{{count}} Rechnungen sind noch nicht bezahlt ({{amount}}).':
    '{{count}} invoices are not paid yet ({{amount}}).',
  '{{count}} Schlafzimmer': '{{count}} bedrooms',
  '{{count}} davon überfällig': '{{count}} of them overdue',
  '{{done}} von {{all}} erledigt': '{{done}} of {{all}} done',
  '{{from}} bis {{to}}': '{{from}} to {{to}}',
  '{{label}}: bitte eine ganze Zahl.': '{{label}}: a whole number, please.',
  '{{nights}} Nächte, die Unterkunft wird ab {{min}} Nächten vermietet':
    '{{nights}} nights, the property is let from {{min}} nights',
  '{{page}} im Menü': '{{page}} in the menu',
  '{{page}} nach oben': 'Move {{page}} up',
  '{{page}} nach unten': 'Move {{page}} down',
  // General edition: start page and the job on one screen
  'Nichts zu tun: keine Zahlung fällig, jeder vergangene Auftrag abgerechnet.':
    'Nothing to do: no payment due, every past job billed.',
  'Vermietung: Jede Ferienwohnung lässt sich genau beschreiben – Größe, Zimmer, Schlafzimmer, Betten, Bäder, wie viele Erwachsene und Kinder Platz haben, Ausstattung, An- und Abreisezeiten. Passt eine Buchung nicht, warnt Bookingium.':
    'Rental: every apartment can be described in detail - size, rooms, bedrooms, beds, bathrooms, how many adults and children fit, amenities, check-in and check-out times. Bookingium warns when a booking does not fit.',
  'Vermietung: Preis pro Person oder pro Wohnung, Aufschlag am Wochenende, Endreinigung und Mindestaufenthalt.':
    'Rental: price per person or per apartment, weekend surcharge, final cleaning and minimum stay.',
  'Vermietung: Jede Wohnung hat ihre eigene Farbe. „Heute im Haus“ zeigt pro Wohnung, wer da ist, kommt oder geht.':
    'Rental: every apartment has its own colour. “In the house today” shows per apartment who is there, arrives or leaves.',
  'Einstellungen › Menü: selbst wählen, welche Bereiche links im Menü stehen und in welcher Reihenfolge, z. B. E-Mail.':
    'Settings › Menu: choose which areas stand in the menu on the left and in which order, e.g. e-mail.',
  'Allgemein, einfacher: Startseite „Heute“, ein neuer Auftrag auf einer Seite, Kunden mit Adresse, Telefon und E-Mail.':
    'General, simpler: start page “Today”, a new job on one page, customers with address, phone and e-mail.',
  '+ Neuen Kunden anlegen': '+ Add a new customer',
  'Alles auf einer Seite. Nur Kunde und Datum sind Pflicht.':
    'Everything on one page. Only customer and date are required.',
  'Auftrag für heute eintragen': 'Enter a job for today',
  'Auftrag gespeichert': 'Job saved',
  'Auftrag konnte nicht gespeichert werden': 'Job could not be saved',
  'Auftrag speichern': 'Save job',
  'Aufträge heute': 'Jobs today',
  'Bitte das Datum eintragen.': 'Please enter the date.',
  'Bitte einen Kunden wählen oder neu anlegen.': 'Please choose a customer or add a new one.',
  'Den ersten Auftrag eintragen': 'Enter the first job',
  'Den ersten Kunden anlegen': 'Add the first customer',
  'Einsatzort (optional)': 'Site (optional)',
  'Einsatzort wählen…': 'Choose a site…',
  'Heute steht kein Auftrag an.': 'No job today.',
  'Kein Kunde mit diesem Namen.': 'No customer with this name.',
  'Keine Aufträge in den nächsten 7 Tagen.': 'No jobs in the next 7 days.',
  Kunde: 'Customer',
  'Kunden suchen…': 'Search customers…',
  'Neuen Kunden anlegen': 'Add a new customer',
  'Neuer Auftrag': 'New job',
  'Neuer Kunde': 'New customer',
  'Preis (optional)': 'Price (optional)',
  'Worum geht es? (optional)': 'What is it about? (optional)',
  'z. B. Bühnentechnik Stadtfest': 'e.g. stage tech for the town festival',
  '€ netto': '€ net',
  // General edition job page
  'Vermietung: Die Farbe jeder Unterkunft lässt sich im Fenster der Unterkunft selbst wählen – sie gilt im Belegungsplan, auf „Heute“ und bei den Buchungen.':
    'Rental: pick the colour of each property in its window - it shows in the occupancy plan, on “Today” and on the bookings.',
  'Allgemein: Ein Auftrag hat eine einfache Seite ohne Reiter – Auftrag, Kunde, Preis mit Rechnungen, Notizen und Dokumente, jeweils direkt änderbar.':
    'General: a job has a simple page without tabs - job, customer, price with invoices, notes and documents, each changed right there.',
  'Behoben: Ein Preis wie „1.200“ wurde als 1,20 € gespeichert.':
    'Fixed: a price like “1.200” was saved as €1.20.',
  'Preis (netto)': 'Price (net)',
  netto: 'net',
  'Noch keine Rechnung. Bookingium füllt sie mit Kunde und Preis vor.':
    'No invoice yet. Bookingium fills it in with the customer and the price.',
  'Auftrag gelöscht': 'Job deleted',
  'Auftrag konnte nicht gelöscht werden': 'Job could not be deleted',
  'Auftrag wird geladen…': 'Loading job…',
  'Auftrag nicht gefunden.': 'Job not found.',
  'Zu allen Aufträgen': 'To all jobs',
  'Alle Aufträge': 'All jobs',
  Zusagen: 'Confirm',
  'Absage zurücknehmen': 'Undo cancellation',
  'Absagen…': 'Cancel…',
  'Auftrag absagen?': 'Cancel job?',
  'Der Auftrag bleibt mit dem Vermerk „Abgesagt“ erhalten und lässt sich wieder zusagen.':
    'The job stays, marked “Cancelled”, and can be confirmed again.',
  Absagen: 'Cancel job',
  'Auftrag „{{name}}“ löschen?': 'Delete job “{{name}}”?',
  'Dieser Auftrag ist abgesagt.': 'This job is cancelled.',
  Auftrag: 'Job',
  Einsatzort: 'Place',
  'Ort suchen…': 'Search place…',
  'Kein Ort mit diesem Namen.': 'No place with this name.',
  'kein Ort eingetragen': 'no place entered',
  // Rental unit window, list and page
  'Farbe im Belegungsplan': 'Colour in the occupancy plan',
  Tanne: 'Fir',
  Bergsee: 'Mountain lake',
  Enzian: 'Gentian',
  Alpenrose: 'Alpine rose',
  Heu: 'Hay',
  Fels: 'Rock',
  'Vermietung: Unterkünfte haben ein eigenes Fenster zum Anlegen und Bearbeiten – Name, Art, Größe, Gäste, Zimmer, Betten, Bäder, Ausstattung, Zeiten und Adresse. Firma, Genres und Gebietsschutz der Clubs sind dort weg.':
    "Rental: properties have a window of their own to add and edit them - name, kind, size, guests, rooms, beds, bathrooms, amenities, times and address. The clubs' company, genres and territory are gone there.",
  'Vermietung und Allgemein: keine Genres und keine Art „Radio/Medien“ mehr; E-Mail-Vorlagen sprechen von {Gast} bzw. {Kunde} statt {Band}.':
    'Rental and general: no genres and no kind “radio/media” any more; e-mail templates say {Gast} or {Kunde} instead of {Band}.',
  'Allgemein: keine Abrechnung des Veranstalters mehr am Auftrag.':
    'General: no promoter settlement on a job any more.',
  '+ Neue Unterkunft': '+ New property',
  'Adresse (optional)': 'Address (optional)',
  'Alle Unterkünfte': 'All properties',
  'Bitte einen Namen eintragen.': 'Please enter a name.',
  'Die Unterkunft hat Buchungen und kann nicht gelöscht werden.':
    'The property has bookings and cannot be deleted.',
  'Größe und Belegung': 'Size and occupancy',
  'Ihre Ferienwohnungen und Zimmer mit Beschreibung und Preisen.':
    'Your holiday apartments and rooms with description and prices.',
  Kommende: 'Upcoming',
  'Neue Unterkunft': 'New property',
  'Nur der Name ist Pflicht. Je mehr Sie angeben, desto besser warnt Bookingium, wenn eine Buchung nicht passt.':
    'Only the name is required. The more you enter, the better Bookingium warns when a booking does not fit.',
  'Unterkunft bearbeiten': 'Edit property',
  'Unterkunft gelöscht': 'Property deleted',
  'Unterkunft gespeichert': 'Property saved',
  'Unterkunft konnte nicht gelöscht werden': 'Property could not be deleted',
  'Unterkunft konnte nicht gespeichert werden': 'Property could not be saved',
  'Unterkunft nicht gefunden.': 'Property not found.',
  'Unterkunft „{{name}}“ löschen?': 'Delete property “{{name}}”?',
  Unterkünfte: 'Properties',
  'Vergangene und stornierte': 'Past and cancelled',
  'Zu allen Unterkünften': 'To all properties',

  // Booking confirmation (PDF) import
  'Aus Buchungsbestätigung (PDF) übernehmen': 'Take over from a booking confirmation (PDF)',
  'Die Unterkunft „{{name}}“ gibt es noch nicht: bitte oben wählen.':
    'There is no property "{{name}}" yet: please choose one above.',
  'Buchungsbestätigung konnte nicht gelesen werden': 'Booking confirmation could not be read',
  'Als Buchung übernehmen…': 'Take over as a booking…',
  'Meldeschein macht die Verwaltung': 'A property manager handles the registration form',
  'Dann erinnert Bookingium bei dieser Unterkunft nicht an den Meldeschein.':
    'Bookingium then does not remind you of the registration form for this property.',
  'macht die Verwaltung': 'done by the property manager',
  // Letters, Anreiseinfos, Vorabklärung, A1 papers, Verteiler source (2026.12.9)
  'Gäste und Kunden': 'Guests and customers',
  'Auftrag im Ausland': 'Job abroad',
  'Wer zum Arbeiten ins Ausland geschickt wird, braucht eine A1-Bescheinigung (bei der Krankenkasse oder der Rentenversicherung beantragen). Manche Länder verlangen zusätzlich eine Meldung vor Arbeitsbeginn.':
    'Anyone sent abroad to work needs an A1 certificate (apply at the health insurance or pension insurance). Some countries also require a notification before work starts.',
  'A1-Bescheinigung liegt vor ({{date}})': 'A1 certificate available ({{date}})',
  'A1-Bescheinigung liegt vor': 'A1 certificate available',
  Buchungsbestätigung: 'Booking confirmation',
  Auftragsbestätigung: 'Order confirmation',
  Anreiseinfos: 'Arrival information',
  Vorabklärung: 'Preparation',
  'Bestätigung und Anreise': 'Confirmation and arrival',
  'Angebot und Vorabklärung': 'Offer and preparation',
  '{{what}} verschickt am {{date}}': '{{what}} sent on {{date}}',
  '{{what}} noch nicht verschickt': '{{what}} not sent yet',
  'Keine E-Mail-Adresse hinterlegt': 'No e-mail address entered',
  '{{what}} senden': 'Send {{what}}',
  '{{what}}: erledigt {{date}}': '{{what}}: done {{date}}',
  '{{what}}: noch nicht verschickt': '{{what}}: not sent yet',
  '{{what}}: verschickt {{date}}': '{{what}}: sent {{date}}',
  'Tipp: Anfahrt, Schlüssel und WLAN bei der Unterkunft unter „Anreiseinfos“ eintragen, dann stehen sie in der Mail.':
    'Tip: enter directions, keys and Wi-Fi under “Arrival information” of the property; the mail then includes them.',
  'z. B. Anfahrt, Parkplatz, Schlüsselbox mit Code, WLAN-Name und Passwort, Hausregeln':
    'e.g. directions, parking, key box code, Wi-Fi name and password, house rules',
  'Steht in der Mail mit den Anreiseinfos, die der Gast vor der Anreise bekommt.':
    'Goes into the arrival information mail the guest gets before arrival.',
  'Nicht gefunden.': 'Not found.',
  'Frühere Nächte in den anderen Kanälen wieder freigeben':
    'Free the former nights in the other channels again',
  'In den anderen Kanälen wieder freigegeben': 'Freed again in the other channels',
  'Preis anpassen?': 'Change the price?',
  'Bisher {{old}}, nach der Preisliste jetzt {{new}}.':
    'So far {{old}}, by the price list now {{new}}.',
  'Die Zahlung ist schon als erhalten vermerkt; die Differenz bitte mit dem Gast klären.':
    'The payment is already ticked as received; please settle the difference with the guest.',
  'Neuen Preis übernehmen': 'Use the new price',
  'Preis behalten': 'Keep the price',
  'Bitte zuerst die Stornogebühr eintragen.': 'Please enter the cancellation fee first.',
  'Rechnung prüfen und stellen': 'Check and issue the invoice',
  'Stimmt alles? Dann stellen. Bis dahin bleibt sie ein Entwurf.':
    'All correct? Then issue it. Until then it stays a draft.',
  'Die Rechnung kann nicht vor ihrem Datum fällig sein.':
    'The invoice cannot be due before its date.',
  Abgesagt: 'Declined',
  'Letzter Auftrag': 'Last job',
  'Nächster Auftrag': 'Next job',
  'Kommt wieder': 'Coming again',
  'Keine Auswahl: alle.': 'No selection: all.',
  'Sperrzeit gespeichert': 'Blocked period saved',
  'Sperrzeit entfernt': 'Blocked period removed',
  'Bitte beide Tage eintragen.': 'Please enter both days.',
  'Die Unterkunft muss nach der ersten gesperrten Nacht wieder frei sein.':
    'The property has to be free again after the first blocked night.',
  'Sperrzeit ändern': 'Change blocked period',
  'Sperrzeit eintragen': 'Block a period',
  'Sperrzeit entfernen': 'Remove blocked period',
  Sperrzeit: 'Blocked',
  'Sperrzeit: {{reason}}': 'Blocked: {{reason}}',
  Gesperrt: 'Blocked',
  'In dieser Zeit wird nicht vermietet, z. B. Eigennutzung oder Renovierung.':
    'Not for rent in this time, e.g. own use or renovation.',
  'Gesperrt ab': 'Blocked from',
  'Wieder frei ab': 'Free again from',
  'Grund (optional)': 'Reason (optional)',
  'z. B. Renovierung': 'e.g. renovation',
  'Auf den Portalen belegt, hier noch nicht eingetragen':
    'Taken on the portals, not entered here yet',
  'Als Sperrzeit': 'As a blocked period',
  'Der Kalender von {{channel}} für {{unit}} ist nicht lesbar: {{error}} Bitte dort selbst nachsehen, ob etwas gebucht ist.':
    'The {{channel}} calendar for {{unit}} cannot be read: {{error}} Please check there yourself for bookings.',
  'Sperrzeiten und Portale': 'Blocked periods and portals',
  'Keine Sperrzeit eingetragen.': 'No blocked period.',
  'Kalender konnte nicht gelesen werden': 'The calendar could not be read',
  'Kalender verbunden': 'Calendar connected',
  'Belegung von den Portalen lesen': 'Read taken nights from the portals',
  'Bookingium sieht jede halbe Stunde nach, welche Nächte dort belegt sind, und meldet, was hier fehlt. Eine Buchung wird dadurch nie geändert.':
    'Bookingium checks every half hour which nights are taken there and reports what is missing here. It never changes a booking.',
  'Zuletzt gelesen: {{when}}': 'Last read: {{when}}',
  'Verbindung zu {{channel}} entfernen': 'Remove the connection to {{channel}}',
  'Verbindung zu {{channel}} entfernen?': 'Remove the connection to {{channel}}?',
  'Neue Buchungen dort werden dann nicht mehr gemeldet.':
    'New bookings there are no longer reported then.',
  'Kalender-Adresse von {{channel}} (iCal-Link)': 'Calendar address of {{channel}} (iCal link)',
  'Sie steht beim Portal im Kalender der Unterkunft unter „Kalender exportieren“.':
    "The portal shows it in the property's calendar under “Export calendar”.",
  Verbinden: 'Connect',
  'Belegung an die Portale geben': 'Hand taken nights to the portals',
  'Bookingium schreibt je Unterkunft eine Kalenderdatei mit den belegten Nächten, ohne Namen und Preise. Wählen Sie dafür einen Ordner in OneDrive oder Dropbox, damit die Portale sie lesen können.':
    'Bookingium writes one calendar file per property with the taken nights, without names or prices. Choose a folder in OneDrive or Dropbox for it, so the portals can read them.',
  'Datei dieser Unterkunft: {{file}} in {{folder}}': "This property's file: {{file}} in {{folder}}",
  'Freigabelink der Datei': 'Share link of the file',
  Prüfen: 'Check',
  'Datei in OneDrive oder Dropbox für alle mit dem Link freigeben und den Link hier prüfen. Sie bekommen die Adresse, die beim Portal unter „Kalender importieren“ einzutragen ist.':
    'Share the file in OneDrive or Dropbox with everyone who has the link, then check the link here. You get the address to enter at the portal under “Import calendar”.',
  'Adresse für das Portal': 'Address for the portal',
  'Adresse kopieren': 'Copy address',
  'Nicht mehr schreiben': 'Stop writing',
  'Portale lesen Kalender nur alle paar Stunden. Bei kurzfristigen Buchungen dort bitte trotzdem gleich selbst sperren.':
    'Portals read calendars only every few hours. For short-notice bookings, please still block the nights there yourself.',
  'Die Unterkunft ist in dieser Zeit schon belegt': 'The property is already taken in this time',
  'Belegt laut {{channel}}': 'Taken on {{channel}}',
  'Belegt laut {{channel}}, hier noch nicht eingetragen':
    'Taken on {{channel}}, not entered here yet',
  'Doppelt belegen?': 'Book twice?',
  'Trotzdem speichern': 'Save anyway',
  'Buchung storniert': 'Booking cancelled',
  'Bitte die Gebühr in Euro, z. B. 120 oder 120,50.':
    'Please enter the fee in euros, e.g. 120 or 120.50.',
  'Die Nächte werden wieder frei. Die Buchung bleibt mit dem Vermerk „Storniert“ erhalten.':
    'The nights become free again. The booking is kept, marked as cancelled.',
  'Für den Aufenthalt gibt es schon eine Rechnung: bitte danach in der Rechnung stornieren.':
    'The stay already has an invoice: please cancel it on the invoice afterwards.',
  'Die Zahlung ist als erhalten vermerkt: bitte zurückzahlen, was über die Gebühr hinausgeht.':
    'The payment is marked as received: please pay back what exceeds the fee.',
  'Stornogebühr {{amount}} noch nicht in Rechnung gestellt':
    'Cancellation fee {{amount}} not invoiced yet',
  'Der Gast erfährt noch nicht, wohin er zahlen soll: Bei der eigenen Firma fehlt eine gültige IBAN.':
    'The guest cannot see yet where to pay: your own company has no valid IBAN.',
  'Putzplan kopiert': 'Cleaning plan copied',
  'Zum Einfügen in WhatsApp oder eine E-Mail, ohne Namen der Gäste.':
    'To paste into WhatsApp or an e-mail, without the guests’ names.',
  'Abreisen der nächsten 14 Tage. Nicht abgehakte bleiben eine Woche stehen.':
    'Departures of the next 14 days. Those not ticked stay for a week.',
  'Als Text kopieren': 'Copy as text',
  'In den nächsten 14 Tagen reist niemand ab.': 'Nobody leaves in the next 14 days.',
  'Heute, {{day}}': 'Today, {{day}}',
  'Keine nächste Anreise eingetragen': 'No next arrival entered',
  'Gästewechsel: nächste Anreise am selben Tag': 'Change of guests: next arrival the same day',
  'Nächste Anreise: {{day}}': 'Next arrival: {{day}}',
  'mit Haustier': 'with a pet',
  'Nächte Erwachsene': 'Adult nights',
  'Nächte Kinder': 'Child nights',
  'Nächte frei': 'Free nights',
  'Tabelle kopiert, zum Einfügen in Excel': 'Table copied, to paste into Excel',
  'Voriges Jahr': 'Previous year',
  'Nächstes Jahr': 'Next year',
  'Belegung und Umsatz': 'Occupancy and revenue',
  Nächte: 'Nights',
  Umsatz: 'Revenue',
  Stornogebühren: 'Cancellation fees',
  Bleibt: 'Remains',
  '{{count}} Aufenthalte ohne Preis: Der Umsatz ist nicht vollständig.':
    '{{count}} stays without a price: the revenue is not complete.',
  'Fest gebuchte Aufenthalte. Beträge inkl. MwSt. und ohne Kurbeitrag, im Jahr der Abreise. Gesperrte Nächte zählen nicht zur Auslastung.':
    'Confirmed stays. Amounts incl. VAT and without tourist tax, in the year of departure. Blocked nights do not count for the occupancy.',
  'Kurbeitrag je Monat': 'Tourist tax per month',
  'Für Excel kopieren': 'Copy for Excel',
  'Nichts zu melden. Der Kurbeitrag je Nacht steht bei der Unterkunft unter „Preise“.':
    'Nothing to report. The tourist tax per night is set on the accommodation under “Prices”.',
  'Jede Nacht zählt in ihrem Monat, mit dem heute eingetragenen Kurbeitrag. Nach einer Änderung des Satzes bitte ältere Monate mit den Rechnungen vergleichen.':
    'Each night counts in its month, with the tourist tax entered today. After a change of the rate please compare older months with the invoices.',
  Putzplan: 'Cleaning plan',
  'Der letzte Tag liegt vor dem ersten.': 'The last day is before the first.',
  'Der Auftrag dauert länger als ein Jahr. Bitte das Datum prüfen.':
    'The job lasts longer than a year. Please check the date.',
  'Bitte auch den Beginn eintragen.': 'Please enter the start as well.',
  'Das Ende liegt vor dem Beginn.': 'The end is before the start.',
  'Letzter Tag (optional)': 'Last day (optional)',
  'Beginn (optional)': 'Start (optional)',
  'Ende (optional)': 'End (optional)',
  'Bitte jede Position benennen.': 'Please name every line.',
  'Menge bei „{{name}}“ bitte als Zahl, z. B. 2 oder 2,5.':
    'Quantity of “{{name}}” as a number, please, e.g. 2 or 2.5.',
  'Preis bei „{{name}}“ bitte in Euro, z. B. 60 oder 60,50.':
    'Price of “{{name}}” in euros, please, e.g. 60 or 60.50.',
  'Positionen gespeichert': 'Lines saved',
  'Position {{number}}: {{name}}': 'Line {{number}}: {{name}}',
  'z. B. Aufbau und Technik': 'e.g. set-up and technology',
  'zu je': 'at',
  Einzelpreis: 'Unit price',
  'Summe netto: {{amount}}': 'Net total: {{amount}}',
  'Noch keine. Mit Positionen stehen Menge und Einzelpreis im Angebot und auf der Rechnung, die Summe rechnet Bookingium.':
    'None yet. With lines, quantity and unit price are on the offer and the invoice, and Bookingium adds them up.',
  'Summe der Positionen': 'Sum of the lines',
  '1 Auftrag angelegt': '1 job created',
  '{{count}} Aufträge angelegt': '{{count}} jobs created',
  '{{count}} gab es schon.': '{{count}} existed already.',
  'Auftrag wiederholen': 'Repeat job',
  'Kunde, Ort, Uhrzeit, Positionen und Preis werden übernommen. Jeder Termin wird ein eigener Auftrag.':
    'Customer, place, times, lines and price are taken over. Every date becomes a job of its own.',
  Rhythmus: 'Rhythm',
  Einmal: 'Once',
  'Jede Woche': 'Every week',
  'Alle 2 Wochen': 'Every 2 weeks',
  'Alle 4 Wochen': 'Every 4 weeks',
  'Jeden Monat': 'Every month',
  'Bis dahin gibt es keinen weiteren Termin.': 'There is no further date until then.',
  'Höchstens {{count}} Termine auf einmal.': 'At most {{count}} dates at once.',
  '1 Auftrag anlegen': 'Create 1 job',
  '{{count}} Aufträge anlegen': 'Create {{count}} jobs',
  'Wiederholen…': 'Repeat…',
  'Auf dem Portal nicht mehr belegt': 'No longer taken on the portal',
  'Vielleicht wurde dort storniert oder umgebucht. Bitte im Portal nachsehen; hier ändert sich nichts von selbst.':
    'It may have been cancelled or moved there. Please check on the portal; nothing changes here by itself.',
  'Buchung öffnen': 'Open booking',
  'Buchung gilt weiter': 'Booking still stands',
  'Die Rechnung lautet wegen der gerundeten MwSt. auf {{amount}}. Mit {{amount}} als Preis stimmen Bestätigung und Rechnung überein.':
    'Because of rounded VAT the invoice comes to {{amount}}. With {{amount}} as the price, confirmation and invoice agree.',
  'Vermietung: Die Buchungsbestätigung (PDF) bringt jetzt auch Portal, Hund und Kurbeitrag mit und bleibt als Original an der Buchung. Noch einmal eingelesen, aktualisiert sie die Buchung, statt eine zweite anzulegen; in der E-Mail steht, ob sie schon übernommen ist.':
    'Rentals: the booking confirmation (PDF) now also brings portal, dog and tourist tax, and stays with the booking as the original. Read again, it updates the booking instead of adding a second one; the e-mail says whether it has been taken over already.',
  'Vermietung: Früher importierte Buchungen ergänzt Bookingium mit einem Klick auf der Seite „Heute“ aus Ihren E-Mails. Es wird nichts gelöscht, und Ihre Eingaben bleiben.':
    'Rentals: Bookingium completes bookings imported earlier from your e-mails, with one click on the “Today” page. Nothing is deleted, and your entries stay.',
  'Vermietung: Die Kostenaufstellung zeigt, was über das Portal läuft und was der Gast an Sie überweist (Kurbeitrag, Aufpreis Haustier).':
    'Rentals: the cost breakdown shows what runs through the portal and what the guest transfers to you (tourist tax, pet surcharge).',
  'Vermietung: Abgaben wie Bettenpauschale, Verwaltung und Webseitengebühr in der Jahresauswertung eintragen und den Reingewinn sehen.':
    'Rentals: enter charges such as the charge per bed, the property manager and the website fee in the yearly report and see the net profit.',
  'Vermietung: Sperrzeiten je Unterkunft, und die Kalender von Booking.com, Airbnb und Co. werden gelesen. Bookingium meldet, was dort belegt ist und hier fehlt oder dort verschwunden ist – geändert wird nichts von selbst.':
    'Rental: blocked periods per property, and the calendars of Booking.com, Airbnb and others are read. Bookingium reports what is taken there and missing here, or has vanished there – nothing changes by itself.',
  'Vermietung: Die Buchungsbestätigung nennt Zahlbetrag und Konto mit QR-Code. Beim Stornieren fragt Bookingium nach der Gebühr und erinnert, bis sie berechnet ist.':
    'Rental: the booking confirmation shows the amount to pay and the account with a QR code. When you cancel, Bookingium asks for the fee and reminds you until it is billed.',
  'Vermietung: Putzplan und Jahresauswertung als Reiter im Belegungsplan, mit dem Kurbeitrag je Monat.':
    'Rental: cleaning plan and yearly report as tabs of the occupancy plan, with the visitor tax per month.',
  'Allgemein: Positionen einmal eintragen – Angebot, Auftragsbestätigung, Preis und Rechnung übernehmen sie. Aufträge haben Uhrzeiten, können mehrere Tage dauern und sich wiederholen.':
    'General: enter the items once – offer, order confirmation, price and invoice take them over. Jobs have times, can last several days and repeat.',
  'Behoben: Fehler bei Preisen, Steuern und beim Umbuchen, und die Rechnungsnummer aus DATEV wird wieder angenommen.':
    'Fixed: errors in prices, taxes and rebooking, and the invoice number from DATEV is accepted again.',

  // Confirmations, cost breakdown and the year's profit
  'Buchungsbestätigung (Original)': 'Booking confirmation (original)',
  'Kurbeitrag und Aufpreis Haustier erhalten': 'Tourist tax and pet surcharge received',
  'Kurbeitrag erhalten': 'Tourist tax received',
  Original: 'Original',
  'davon Aufpreis Haustier': 'of which pet surcharge',
  'Kurbeitrag (zusätzlich)': 'Tourist tax (on top)',
  'Buchungsbestätigung schon übernommen': 'Booking confirmation already taken over',
  'Buchungsbestätigung: Zu dieser Anreise gibt es schon „{{name}}“':
    'Booking confirmation: there is already “{{name}}” for this arrival',
  'Buchungsbestätigung noch nicht übernommen': 'Booking confirmation not taken over yet',
  'Buchung aktualisieren…': 'Update booking…',
  'Buchung aktualisieren': 'Update booking',
  'Aufpreis Haustier': 'Pet surcharge',
  'nicht eingetragen': 'not entered',
  'davon über {{channel}}': 'of which via {{channel}}',
  'davon überweist der Gast an Sie': 'of which the guest transfers to you',
  '€ im Jahr': '€ per year',
  '€ im Monat': '€ per month',
  '€ je Bett und Jahr': '€ per bed and year',
  '€ je Aufenthalt': '€ per stay',
  '% vom Umsatz': '% of revenue',
  Bettenpauschale: 'Charge per bed',
  'Verwaltung (Provision)': 'Property manager (commission)',
  Webseitengebühr: 'Website fee',
  'Bitte eine Bezeichnung eintragen.': 'Please enter a name.',
  'Bitte eine Zahl eintragen, z. B. 12,50.': 'Please enter a number, e.g. 12.50.',
  'Mehr als 100 % vom Umsatz geht nicht.': 'More than 100 % of the revenue is not possible.',
  'Abgaben und Reingewinn': 'Charges and net profit',
  'Abgabe eintragen': 'Add charge',
  'Provision der Portale': 'Portals’ commission',
  'Enthaltene MwSt.': 'VAT included',
  '{{name}} ändern': 'Change {{name}}',
  Reingewinn: 'Net profit',
  '{{count}} Portal-Aufenthalte ohne Provision: Der Reingewinn ist zu hoch. Der Prozentsatz steht bei der Unterkunft unter „Preise“.':
    '{{count}} portal stays without a commission: the net profit is too high. The percentage is set on the property under “Prices”.',
  'Anzahl der Betten fehlt bei {{names}}: bitte bei der Unterkunft eintragen.':
    'The number of beds is missing for {{names}}: please enter it on the property.',
  Höhe: 'Amount',
  Berechnung: 'Calculation',
  'Aus {{year}} übernehmen': 'Take over from {{year}}',
  'Vor Einkommensteuer. Der Kurbeitrag ist nicht dabei, er geht an die Gemeinde. Abgaben gelten je Jahr, eine Änderung lässt frühere Jahre unverändert.':
    'Before income tax. The tourist tax is not included, it goes to the municipality. Charges apply per year; a change leaves earlier years as they were.',
  'Original konnte nicht geöffnet werden': 'The original could not be opened',
  'Buchung aktualisiert': 'Booking updated',
  'Die Original-Bestätigung konnte nicht abgelegt werden':
    'The original confirmation could not be stored',
  'Bitte bei der Buchung unter „Dokumente“ hinzufügen.':
    'Please add it to the booking under “Documents”.',
  'Original ansehen': 'View original',
  'Zu dieser Unterkunft und Anreise gibt es schon „{{name}}“.':
    'There is already “{{name}}” for this property and arrival.',
  'Was soll mit der Bestätigung geschehen?': 'What should happen with the confirmation?',
  'Bestehende Buchung aktualisieren': 'Update the existing booking',
  'Notizen, Dokumente und Rechnungen bleiben': 'Notes, documents and invoices stay',
  'Als neue Buchung anlegen': 'Create as a new booking',
  'In der Bestätigung steht nicht, worüber gebucht wurde: bitte unten „Woher kommt die Buchung?“ prüfen.':
    'The confirmation does not say where it was booked: please check “Where does the booking come from?” below.',
  '{{count}} Buchungen ergänzt': '{{count}} bookings completed',
  'Frühere Buchungen ergänzen': 'Complete earlier bookings',
  'Zu diesen Buchungen wurde keine passende Bestätigung in den E-Mails gefunden. Bitte die PDF bei „Neue Buchung“ einlesen, die Buchung wird dann aktualisiert.':
    'No matching confirmation was found in the e-mails for these bookings. Please read the PDF under “New booking”; the booking is then updated.',
  'Portal, Haustiere, Kurbeitrag und die Original-Bestätigung werden aus Ihren E-Mails nachgetragen. Es wird nichts gelöscht, und Ihre Änderungen bleiben.':
    'Portal, pets, tourist tax and the original confirmation are added from your e-mails. Nothing is deleted, and your changes stay.',
  'Nicht alle E-Mails konnten gelesen werden. Bitte später noch einmal versuchen.':
    'Not all e-mails could be read. Please try again later.',
  'Zeitraum oder Gäste weichen von der Bestätigung ab':
    'Dates or guests differ from the confirmation',
  'E-Mails werden durchsucht…': 'Searching e-mails…',
  'Noch einmal suchen': 'Search again',
  'Aus E-Mails ergänzen': 'Complete from e-mails'
}
