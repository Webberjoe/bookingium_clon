// English UI texts of bank statements (Kontoauszüge) and payment states, keyed by the German
// source string (see ../translate.ts)

export const bankStatementsEn: Record<string, string> = {
  Kontoauszüge: 'Bank statements',
  // Branchenprofil (clone)
  Kontoumsatz: 'Transaction',
  Kontoumsätze: 'Transactions',
  'Kontoauszüge importieren und Zahlungen zuordnen': 'Import bank statements and match payments',
  'Zahlungseingänge den Rechnungen, Abbuchungen den Belegen zuordnen. CAMT (XML oder ZIP) oder CSV deiner Bank oder das PDF „Bank Kontoumsätze“ aus DATEV importieren.':
    "Match incoming payments to invoices and debits to receipts. Import your bank's CAMT (XML or ZIP) or CSV, or DATEV's “Bank Kontoumsätze” PDF.",
  'Kontoauszug importieren': 'Import bank statement',
  'Kontoauszug importiert': 'Bank statement imported',
  '{{added}} neue Buchungen, {{skipped}} schon vorhanden':
    '{{added}} new transactions, {{skipped}} already there',
  '{{count}} schon bezahlten Rechnungen zugeordnet': '{{count}} linked to invoices already paid',
  '{{count}} ohne Bezug zu Rechnungen oder Belegen ausgeblendet':
    '{{count}} without an invoice or receipt hidden',
  'Kontoauszug konnte nicht importiert werden': 'Bank statement could not be imported',
  'Buchung konnte nicht zugeordnet werden': 'Transaction could not be matched',
  'Buchung konnte nicht geändert werden': 'Transaction could not be changed',
  '{{count}} Buchungen zugeordnet': '{{count}} transactions matched',
  'Vorschläge konnten nicht übernommen werden': 'Suggestions could not be applied',
  'Sichere Treffer übernehmen': 'Apply sure matches',
  'Sicherer Treffer': 'Sure match',
  'Möglicher Treffer': 'Possible match',
  'Auch zugeordnete und ignorierte': 'Include matched and ignored',
  'Buchungen filtern…': 'Filter transactions…',
  Gegenseite: 'Counterparty',
  Verwendungszweck: 'Payment reference',
  Ignorieren: 'Ignore',
  'Ignoriert – zurücknehmen': 'Ignored – undo',
  'Braucht keine Rechnung und keinen Beleg (Gebühren, Gehälter, Umbuchungen)':
    'Needs no invoice or receipt (fees, salaries, transfers)',
  'Rechnung {{number}}': 'Invoice {{number}}',
  'Beleg {{reference}}': 'Receipt {{reference}}',
  'offen {{amount}}': '{{amount}} open',
  'Rechnung zuordnen': 'Match to invoice',
  'Beleg zuordnen': 'Match to receipt',
  'Offene Rechnung': 'Open invoice',
  'Offener Beleg': 'Open receipt',
  'Keine offene Rechnung.': 'No open invoice.',
  'Kein offener Beleg.': 'No open receipt.',
  'Betrag (leer = was passt)': 'Amount (empty = what fits)',
  'Kein gültiger Betrag': 'Not a valid amount',
  Buchungstag: 'Booking date',
  'Name der Gegenseite': 'Counterparty name',
  'IBAN der Gegenseite': 'Counterparty IBAN',
  'Spalten zuordnen': 'Assign columns',
  'Die Spalten dieser CSV-Datei wurden nicht erkannt. Bitte wählen, welche Spalte was enthält.':
    "This CSV file's columns were not recognized. Please choose which column holds what.",
  'Spalte {{number}}': 'Column {{number}}',
  'Teilweise bezahlt: {{paid}} von {{total}}': 'Partly paid: {{paid}} of {{total}}',
  'Band hat bezahlt': 'Band has paid',
  'Band hat noch nicht bezahlt': 'Band has not paid yet',
  // DATEV state of an invoice or receipt not handed over yet
  offen: 'open'
}
