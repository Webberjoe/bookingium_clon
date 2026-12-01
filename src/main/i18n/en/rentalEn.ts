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
  'Abreise und Gäste eintragen': 'Enter departure and guests',
  'Alter der Kinder': "Children's ages",
  'Alter der Kinder: Zahlen von 0 bis 17, mit Komma getrennt.':
    "Children's ages: numbers from 0 to 17, separated by commas.",
  'Anreise {{date}}': 'Arrival {{date}}',
  'Anreise {{date}} · 1 Nacht': 'Arrival {{date}} · 1 night',
  'Anreise {{date}} · {{count}} Nächte': 'Arrival {{date}} · {{count}} nights',
  Aufenthalt: 'Stay',
  'Aufenthalt gespeichert': 'Stay saved',
  'Aufenthalt konnte nicht gespeichert werden': 'The stay could not be saved',
  'Bitte die Abreise eintragen.': 'Please enter the departure.',
  Buchungsnummer: 'Booking number',
  'Die Abreise muss nach der Anreise liegen.': 'The departure must be after the arrival.',
  'Direkt (Telefon, E-Mail)': 'Direct (phone, email)',
  'Eigene Website': 'Own website',
  'Erst das Datum der Anreise wählen.': 'Choose the arrival date first.',
  Erwachsene: 'Adults',
  'Erwachsene: bitte eine Zahl.': 'Adults: please enter a number.',
  Ferienwohnung: 'Holiday flat',
  Gäste: 'Guests',
  Haustiere: 'Pets',
  'Haustiere: bitte eine Zahl.': 'Pets: please enter a number.',
  Kanal: 'Channel',
  'Nummer im Kanal': 'Number in the channel',
  'Tourismusportal (feratel)': 'Tourism portal (feratel)',
  Zimmer: 'Room',
  'z. B. 4, 9': 'e.g. 4, 9',
  'Überschneidung mit einer anderen Buchung dieser Unterkunft':
    'Overlaps another booking of this property',

  // Open points
  'Anreise am {{date}}, Meldeschein noch nicht ausgefüllt':
    'Arrival on {{date}}, registration form not filled in yet',
  'Anreise am {{date}}: in den anderen Kanälen noch nicht gesperrt':
    'Arrival on {{date}}: not blocked in the other channels yet',

  // Price, Kurbeitrag and ticks on a booking
  'Preis laut Preisliste': 'Price by price list',
  '{{nights}} × {{persons}} Pers.': '{{nights}} × {{persons}} pers.',
  ' + Haustier {{amount}}': ' + pet {{amount}}',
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
  'Eine Person pro Zeile: Name, Geburtsdatum, Staatsangehörigkeit':
    'One person per line: name, date of birth, nationality',
  offen: 'open',
  Meldeschein: 'Registration form',
  'noch keine Angaben': 'no details yet',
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
    'Rental: arrival time (an open point a week before arrival) and the details for the registration form on the booking.'
}
