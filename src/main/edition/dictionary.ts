// Branchenprofil (clone): the wording of the general edition. t() (i18n/translate.ts) looks a
// German source string up here first, so the components stay exactly as in the main app and a
// sync with it only brings new strings. tests/edition_guard.test.ts fails on a t('…') string that
// names a music noun (Band, Event, Club, Show …) and has no entry here, unless it is only used
// in a module the general edition hides (MUSIC_ONLY_FILES) or is listed in KEPT_AS_IS.
//
// Nouns: Band -> Kunde (weak: den/dem/des Kunden), Event/Show -> Auftrag, Club and Festival ->
// Einsatzort (one list). English: Customer, Job, Site. Single nouns that are just a label come
// from api/terms.ts (TERMS) where the code uses it; these entries cover the literal ones.

import type { Language } from '../i18n/translate'
import { currentEdition } from './edition'

type Entry = readonly [de: string, en: string]

/** German source string -> [general German, general English] */
export const GENERAL: Readonly<Record<string, Entry>> = {
  // Single nouns and labels
  Clubs: ['Einsatzorte', 'Sites'],
  Festivals: ['Einsatzorte', 'Sites'],
  Club: ['Einsatzort', 'Site'],
  Festival: ['Einsatzort', 'Site'],
  Band: ['Kunde', 'Customer'],
  Bands: ['Kunden', 'Customers'],
  Event: ['Auftrag', 'Job'],
  Events: ['Aufträge', 'Jobs'],
  'Club / Festival': ['Einsatzort', 'Site'],
  'Club/Festival': ['Einsatzort', 'Site'],
  'Club oder Festival': ['Einsatzort', 'Site'],
  'Clubs und Festivals': ['Einsatzorte', 'Sites'],
  'Clubs / Festivals': ['Einsatzorte', 'Sites'],
  'Band / Club / Festival': ['Kunde / Einsatzort', 'Customer / site'],
  'Club / Festival, Ort': ['Einsatzort, Ort', 'Site, city'],
  'Event & Band': ['Auftrag & Kunde', 'Job & customer'],
  Eventname: ['Auftragsname', 'Job name'],
  'Eventname…': ['Auftragsname…', 'Job name…'],
  'Bandname *': ['Kundenname *', 'Customer name *'],
  Mitglied: ['Ansprechpartner', 'Contact'],
  Mitglieder: ['Ansprechpartner', 'Contacts'],
  'Mitglied in': ['Ansprechpartner bei', 'Contact at'],
  'Technischer Leiter': ['Hauptansprechpartner', 'Main contact'],
  'Technischer Leiter (TL)': ['Hauptansprechpartner', 'Main contact'],
  'Technischer Leiter von': ['Hauptansprechpartner von', 'Main contact of'],
  'Kein TL hinterlegt': ['Kein Hauptansprechpartner hinterlegt', 'No main contact entered'],
  'TL der Band': ['Hauptansprechpartner des Kunden', "Customer's main contact"],
  'z. B. Sänger, TL, Booker': ['z. B. Geschäftsführung, Einkauf', 'e.g. management, purchasing'],
  'Event-Kalender': ['Auftragskalender', 'Job calendar'],
  'Empfänger-Band': ['Empfänger-Kunde', 'Recipient customer'],
  'Firma der Band': ['Firma des Kunden', "Customer's company"],
  'Dokumente der Band': ['Dokumente des Kunden', 'Customer documents'],
  'Shows dieser E-Mail': ['Aufträge dieser E-Mail', 'Jobs of this email'],
  'Nächste Shows': ['Nächste Aufträge', 'Next jobs'],
  'Nächste Events': ['Nächste Aufträge', 'Next jobs'],
  'des Festivals': ['des Einsatzorts', 'of the site'],
  'des Clubs': ['des Einsatzorts', 'of the site'],
  'auf diesem Festival': ['an diesem Einsatzort', 'at this site'],
  'in diesem Club': ['an diesem Einsatzort', 'at this site'],
  'den Club bzw. das Festival': ['den Einsatzort', 'the site'],
  'vom Club/Festival': ['vom Einsatzort', 'from the site'],
  'für dieses Event angepasst': ['für diesen Auftrag angepasst', 'adjusted for this job'],
  'einen anderen Club oder ein anderes Festival': ['einen anderen Einsatzort', 'another site'],
  'eine andere Band': ['einen anderen Kunden', 'another customer'],

  // Lists, filters, search
  'Bands anzeigen': ['Kunden anzeigen', 'Show customers'],
  'Alle Bands': ['Alle Kunden', 'All customers'],
  'Band suchen…': ['Kunden suchen…', 'Search customers…'],
  'Bands suchen…': ['Kunden suchen…', 'Search customers…'],
  'Band wählen…': ['Kunden wählen…', 'Choose customer…'],
  'Band auswählen': ['Kunden auswählen', 'Choose customer'],
  'Band auswählen…': ['Kunden auswählen…', 'Choose customer…'],
  'Alle Events': ['Alle Aufträge', 'All jobs'],
  'Nach Event filtern': ['Nach Auftrag filtern', 'Filter by job'],
  'Event suchen…': ['Auftrag suchen…', 'Search job…'],
  'Club / Festival auswählen…': ['Einsatzort auswählen…', 'Choose site…'],
  'Clubs und Festivals suchen…': ['Einsatzorte suchen…', 'Search sites…'],
  'Bands filtern…': ['Kunden filtern…', 'Filter customers…'],
  'Events filtern…': ['Aufträge filtern…', 'Filter jobs…'],
  'Clubs öffnen': ['Einsatzorte öffnen', 'Open sites'],
  'Festivals öffnen': ['Einsatzorte öffnen', 'Open sites'],
  'Alle Events und Deal Memos öffnen': ['Alle Aufträge öffnen', 'Open all jobs'],
  'Einträge: Events': ['Einträge: Aufträge', 'Entries: jobs'],
  'Einträge: Firmen / Bands / Clubs / Festivals / Hotels / Rechnungen': [
    'Einträge: Firmen / Kunden / Einsatzorte / Rechnungen',
    'Entries: companies / customers / sites / invoices'
  ],
  'Suchen: Firma, Person, Club, Festival, Band, Event…': [
    'Suchen: Firma, Person, Einsatzort, Kunde, Auftrag…',
    'Search: company, person, site, customer, job…'
  ],
  'Suchen: Name, Event, Firma…': ['Suchen: Name, Auftrag, Firma…', 'Search: name, job, company…'],
  'Zuordnen: Firmen, Personen, Clubs, Festivals …': [
    'Zuordnen: Firmen, Personen, Einsatzorte …',
    'Assign: companies, people, sites …'
  ],
  'Clubs, Festivals, Medien': ['Einsatzorte, Medien', 'Sites, media'],
  'Nur Clubs und Festivals.': ['Nur Einsatzorte.', 'Sites only.'],
  'z. B. Clubs Süddeutschland': ['z. B. Kunden Süddeutschland', 'e.g. Customers southern Germany'],
  'Keine Auswahl: alle. Hauptadresse ist die E-Mail des Clubs, Festivals oder Senders; LoPros sind die der Events dort.':
    [
      'Keine Auswahl: alle. Hauptadresse ist die E-Mail des Einsatzorts oder Senders.',
      'No selection: all. The main address is the email of the site or station.'
    ],
  'Keine Genres. Bei Clubs, Festivals, Radio/Medien und Bands eintragen.': [
    'Keine Kategorien. Bei Einsatzorten, Medien und Kunden eintragen.',
    'No categories. Enter them for sites, media and customers.'
  ],
  'Genres des Clubs, Festivals oder Senders und der Bands, die dort gespielt haben.': [
    'Kategorien des Einsatzorts oder Senders und der Kunden, für die dort gearbeitet wurde.',
    'Categories of the site or station and of the customers worked for there.'
  ],
  'Empfänger für Rundmails aus Clubs, Festivals und Radio/Medien nach Region, Genre, Größe und Buchungen zusammenstellen.':
    [
      'Empfänger für Rundmails aus Einsatzorten und Medien nach Region, Kategorie, Größe und Aufträgen zusammenstellen.',
      'Put together recipients for mailings from sites and media by region, category, size and jobs.'
    ],

  // Loading, empty and not-found states
  'Events werden geladen…': ['Aufträge werden geladen…', 'Loading jobs…'],
  'Bands werden geladen…': ['Kunden werden geladen…', 'Loading customers…'],
  'Clubs und Festivals werden geladen…': ['Einsatzorte werden geladen…', 'Loading sites…'],
  'Band wird geladen…': ['Kunde wird geladen…', 'Loading customer…'],
  'Event wird geladen…': ['Auftrag wird geladen…', 'Loading job…'],
  'Anstehende Events werden geladen…': [
    'Anstehende Aufträge werden geladen…',
    'Loading upcoming jobs…'
  ],
  'Band nicht gefunden.': ['Kunde nicht gefunden.', 'Customer not found.'],
  'Event nicht gefunden.': ['Auftrag nicht gefunden.', 'Job not found.'],
  'Club oder Festival nicht gefunden.': ['Einsatzort nicht gefunden.', 'Site not found.'],
  'Keine Band zugewiesen': ['Kein Kunde zugewiesen', 'No customer assigned'],
  'Kein Club / Festival zugewiesen': ['Kein Einsatzort zugewiesen', 'No site assigned'],
  'Keine Dokumente in der Band.': [
    'Keine Dokumente beim Kunden.',
    'No documents for the customer.'
  ],
  'Noch keine Dokumente in den Events der Band.': [
    'Noch keine Dokumente in den Aufträgen des Kunden.',
    "No documents in the customer's jobs yet."
  ],
  'Noch keine Events für diese Band.': [
    'Noch keine Aufträge für diesen Kunden.',
    'No jobs for this customer yet.'
  ],
  'Keine Rechnungen zu Events der Band oder an die Band.': [
    'Keine Rechnungen zu Aufträgen des Kunden oder an den Kunden.',
    "No invoices for the customer's jobs or to the customer."
  ],
  'Keine Events an diesem Tag.': ['Keine Aufträge an diesem Tag.', 'No jobs on this day.'],
  'Keine Events, Agenturbuchungen, Termine oder Wiedervorlagen für diese Auswahl.': [
    'Keine Aufträge, Termine oder Wiedervorlagen für diese Auswahl.',
    'No jobs, appointments or follow-ups for this selection.'
  ],
  'Keine anstehenden Events in den nächsten 7 Tagen.': [
    'Keine anstehenden Aufträge in den nächsten 7 Tagen.',
    'No upcoming jobs in the next 7 days.'
  ],
  'Keine Events mit dieser Firma als LoPro oder Rechnungsfirma.': [
    'Keine Aufträge mit dieser Firma als Rechnungsfirma.',
    'No jobs with this company as invoicing company.'
  ],
  'Keine Events mit dieser Person als LoPro-Kontakt oder Technischer Leiter.': [
    'Keine Aufträge mit dieser Person als Hauptansprechpartner.',
    'No jobs with this person as main contact.'
  ],
  'Noch keine Events {{value}}.': ['Noch keine Aufträge {{value}}.', 'No jobs {{value}} yet.'],
  'Kein Mitglied einer Band.': [
    'Bei keinem Kunden Ansprechpartner.',
    'Not a contact of any customer.'
  ],
  'Keinem Club und keinem Festival zugeordnet.': [
    'Keinem Einsatzort zugeordnet.',
    'Not assigned to any site.'
  ],
  'Für keine Band als Technischer Leiter eingetragen.': [
    'Für keinen Kunden als Hauptansprechpartner eingetragen.',
    'Not entered as main contact for any customer.'
  ],
  'Noch keine Rechnungen mit diesem Event verknüpft.': [
    'Noch keine Rechnungen mit diesem Auftrag verknüpft.',
    'No invoices linked to this job yet.'
  ],
  'Keine offenen Wiedervorlagen. Auf Events, Bands, Clubs, Festivals, Firmen, Personen und Rechnungen über „Wiedervorlage“ anlegen.':
    [
      'Keine offenen Wiedervorlagen. Auf Aufträgen, Kunden, Einsatzorten, Firmen, Personen und Rechnungen über „Wiedervorlage“ anlegen.',
      'No open follow-ups. Create them on jobs, customers, sites, companies, people and invoices via “Follow-up”.'
    ],

  // Headings and sections
  'Events der Band': ['Aufträge des Kunden', "Customer's jobs"],
  'Rechnungen der Band': ['Rechnungen des Kunden', "Customer's invoices"],
  'Events der Firma': ['Aufträge der Firma', "Company's jobs"],
  'Events der Person': ['Aufträge der Person', "Person's jobs"],
  'Events {{value}}': ['Aufträge {{value}}', 'Jobs {{value}}'],
  'Bands als Technischer Leiter': ['Kunden als Hauptansprechpartner', 'Customers as main contact'],
  'Dokumente aus Events': ['Dokumente aus Aufträgen', 'Documents from jobs'],
  'Dokumentliste aus Events': ['Dokumentliste aus Aufträgen', 'Document list from jobs'],
  'Offene Punkte des Events': ['Offene Punkte des Auftrags', 'Open points of the job'],
  'Rechnungen für dieses Event': ['Rechnungen für diesen Auftrag', 'Invoices for this job'],
  'Rechnungssteller für dieses Event': [
    'Rechnungssteller für diesen Auftrag',
    'Invoicing party for this job'
  ],
  'Events nächste 7 Tage': ['Aufträge nächste 7 Tage', 'Jobs next 7 days'],
  'Events diesen Monat': ['Aufträge diesen Monat', 'Jobs this month'],
  'Archivierte Events': ['Archivierte Aufträge', 'Archived jobs'],
  'Event für die Platzhalter': ['Auftrag für die Platzhalter', 'Job for the placeholders'],
  'Event-Verknüpfung (optional)': ['Auftrags-Verknüpfung (optional)', 'Job link (optional)'],
  'Keine Event-Verknüpfung': ['Keine Auftrags-Verknüpfung', 'No job link'],
  'Auto (Event/Standard)': ['Auto (Auftrag/Standard)', 'Auto (job/default)'],
  'Ohne Event': ['Ohne Auftrag', 'Without job'],
  'Kein Event: dessen Platzhalter bleiben stehen.': [
    'Kein Auftrag: dessen Platzhalter bleiben stehen.',
    'No job: its placeholders stay as they are.'
  ],
  'Bands und Kontakte verwalten.': [
    'Kunden und Kontakte verwalten.',
    'Manage customers and contacts.'
  ],
  'Shows, Tours und Deal Memos verwalten.': ['Aufträge verwalten.', 'Manage jobs.'],
  'Alle Festivals und ihre Kapazitäten verwalten.': [
    'Alle Einsatzorte verwalten.',
    'Manage all sites.'
  ],
  'Alle Clubs, Hallen und ihre Kapazitäten verwalten.': [
    'Alle Einsatzorte verwalten.',
    'Manage all sites.'
  ],
  'Details ausfüllen, um eine neue Band anzulegen.': [
    'Details ausfüllen, um einen neuen Kunden anzulegen.',
    'Fill in the details to create a new customer.'
  ],

  // Actions and buttons
  'Neue Band anlegen': ['Neuen Kunden anlegen', 'Create new customer'],
  '+ Neue Band': ['+ Neuer Kunde', '+ New customer'],
  'Band bearbeiten': ['Kunden bearbeiten', 'Edit customer'],
  'Zurück zu den Bands': ['Zurück zu den Kunden', 'Back to customers'],
  'Zurück zu den Events': ['Zurück zu den Aufträgen', 'Back to jobs'],
  'Zurück zu den Clubs': ['Zurück zu den Einsatzorten', 'Back to sites'],
  'Neuen Club / Festival anlegen': ['Neuen Einsatzort anlegen', 'Create new site'],
  'Neues Event anlegen': ['Neuen Auftrag anlegen', 'Create new job'],
  'Event anlegen': ['Auftrag anlegen', 'Create job'],
  '+ Event anlegen': ['+ Auftrag anlegen', '+ Create job'],
  '+ Neues Event': ['+ Neuer Auftrag', '+ New job'],
  'Event duplizieren': ['Auftrag duplizieren', 'Duplicate job'],
  'Event öffnen': ['Auftrag öffnen', 'Open job'],
  'Event aus dieser Mail anlegen': ['Auftrag aus dieser Mail anlegen', 'Create job from this mail'],
  'Zur Band hinzufügen': ['Beim Kunden hinzufügen', 'Add to customer'],
  'Zu Club / Festival hinzufügen': ['Zum Einsatzort hinzufügen', 'Add to site'],
  'Zu den Dokumenten des Events': ['Zu den Dokumenten des Auftrags', "To the job's documents"],
  'Neues Datum mit Band, Deal und LoPro dieses Events': [
    'Neues Datum mit Kunde und Konditionen dieses Auftrags',
    "New date with this job's customer and terms"
  ],
  'Absender als Kontakt vor Ort der Show eintragen': [
    'Absender als Kontakt vor Ort des Auftrags eintragen',
    "Enter the sender as the job's on-site contact"
  ],

  // Toasts and confirmations
  'Event aktualisiert': ['Auftrag aktualisiert', 'Job updated'],
  'Event "{{name}}" erstellt': ['Auftrag "{{name}}" erstellt', 'Job "{{name}}" created'],
  'Event erstellt': ['Auftrag erstellt', 'Job created'],
  'Event konnte nicht erstellt werden': [
    'Auftrag konnte nicht erstellt werden',
    'Job could not be created'
  ],
  'Event gelöscht': ['Auftrag gelöscht', 'Job deleted'],
  'Event konnte nicht gelöscht werden': [
    'Auftrag konnte nicht gelöscht werden',
    'Job could not be deleted'
  ],
  'Event archiviert': ['Auftrag archiviert', 'Job archived'],
  'Event konnte nicht archiviert werden': [
    'Auftrag konnte nicht archiviert werden',
    'Job could not be archived'
  ],
  'Events konnten nicht archiviert werden': [
    'Aufträge konnten nicht archiviert werden',
    'Jobs could not be archived'
  ],
  'Event wiederhergestellt': ['Auftrag wiederhergestellt', 'Job restored'],
  'Event konnte nicht wiederhergestellt werden': [
    'Auftrag konnte nicht wiederhergestellt werden',
    'Job could not be restored'
  ],
  'Event „{{name}}“ löschen?': ['Auftrag „{{name}}“ löschen?', 'Delete job “{{name}}”?'],
  'Event „{{name}}“ archivieren?': ['Auftrag „{{name}}“ archivieren?', 'Archive job “{{name}}”?'],
  'Band "{{name}}" erstellt': ['Kunde "{{name}}" erstellt', 'Customer "{{name}}" created'],
  'Band konnte nicht erstellt werden': [
    'Kunde konnte nicht erstellt werden',
    'Customer could not be created'
  ],
  'Club / Festival konnte nicht angelegt werden': [
    'Einsatzort konnte nicht angelegt werden',
    'Site could not be created'
  ],
  'Zur Band hinzugefügt': ['Beim Kunden hinzugefügt', 'Added to customer'],
  'Zu Club / Festival hinzugefügt': ['Zum Einsatzort hinzugefügt', 'Added to site'],
  'Entwurf für dieses Event angelegt': [
    'Entwurf für diesen Auftrag angelegt',
    'Draft for this job created'
  ],
  'Mail dem Event zugeordnet': ['Mail dem Auftrag zugeordnet', 'Mail assigned to the job'],
  'Mail konnte dem Event nicht zugeordnet werden': [
    'Mail konnte dem Auftrag nicht zugeordnet werden',
    'Mail could not be assigned to the job'
  ],
  'Event anlegen geht nicht: die Mail hat keine Message-ID': [
    'Auftrag anlegen geht nicht: die Mail hat keine Message-ID',
    'Cannot create a job: the mail has no Message-ID'
  ],
  'Bitte eine Empfänger-Band auswählen': [
    'Bitte einen Empfänger-Kunden auswählen',
    'Please choose a recipient customer'
  ],
  'Das Event wird gerade bearbeitet. Ungespeicherte Änderungen gehen verloren.': [
    'Der Auftrag wird gerade bearbeitet. Ungespeicherte Änderungen gehen verloren.',
    'The job is being edited. Unsaved changes will be lost.'
  ],
  'Das Event verschwindet aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und es lässt sich jederzeit wiederherstellen.':
    [
      'Der Auftrag verschwindet aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und er lässt sich jederzeit wiederherstellen.',
      'The job disappears from the lists and the calendar. Invoices, documents and follow-ups are kept, and it can be restored at any time.'
    ],
  'Die Events verschwinden aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und sie lassen sich jederzeit wiederherstellen.':
    [
      'Die Aufträge verschwinden aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und sie lassen sich jederzeit wiederherstellen.',
      'The jobs disappear from the lists and the calendar. Invoices, documents and follow-ups are kept, and they can be restored at any time.'
    ],
  'Archivierte Events sind aus den Listen und dem Kalender verschwunden. Rechnungen, Dokumente und Wiedervorlagen sind erhalten.':
    [
      'Archivierte Aufträge sind aus den Listen und dem Kalender verschwunden. Rechnungen, Dokumente und Wiedervorlagen sind erhalten.',
      'Archived jobs have disappeared from the lists and the calendar. Invoices, documents and follow-ups are kept.'
    ],
  'Der Status jedes ausgewählten Events wird geändert.': [
    'Der Status jedes ausgewählten Auftrags wird geändert.',
    'The status of each selected job is changed.'
  ],

  // Forms and hints
  'Zusätzliche Anmerkungen zu diesem Event…': [
    'Zusätzliche Anmerkungen zu diesem Auftrag…',
    'Additional notes on this job…'
  ],
  'Zusätzliche vertragliche Vereinbarungen für dieses Event…': [
    'Zusätzliche vertragliche Vereinbarungen für diesen Auftrag…',
    'Additional contractual agreements for this job…'
  ],
  'Die finanzielle Aufteilung oder Gagenvereinbarung für diese Show.': [
    'Die Vergütungsvereinbarung für diesen Auftrag.',
    'The fee agreement for this job.'
  ],
  'Die finanzielle Aufteilung oder Vergütungsvereinbarung für diese Show (optional).': [
    'Die Vergütungsvereinbarung für diesen Auftrag (optional).',
    'The fee agreement for this job (optional).'
  ],
  'Welche Printmaterialien müssen für diese Show bereitgestellt werden?': [
    'Welche Printmaterialien müssen für diesen Auftrag bereitgestellt werden?',
    'Which print materials need to be provided for this job?'
  ],
  'Erscheint im Auftrittsvertrag als vereinbarte Gage': [
    'Die vereinbarte Vergütung',
    'The agreed fee'
  ],
  '{{bandManagementName}} (Management der Band)': [
    '{{bandManagementName}} (Vertretung des Kunden)',
    "{{bandManagementName}} (customer's representative)"
  ],
  'Vertritt die Band in diesem Vertrag (Briefkopf, „vertreten durch“, Unterschrift VP1). Nur setzen, wenn es vom Management der Band abweicht.':
    [
      'Vertritt den Kunden bei diesem Auftrag. Nur setzen, wenn es von der Vertretung des Kunden abweicht.',
      "Represents the customer for this job. Only set it if it differs from the customer's representative."
    ],
  'Vertritt die Band in Auftrittsverträgen (Briefkopf, „vertreten durch“, Unterschrift VP1). Einzelne Events können das überschreiben.':
    [
      'Vertritt den Kunden. Einzelne Aufträge können das überschreiben.',
      'Represents the customer. Single jobs can override it.'
    ],
  'Erscheint über der Unterschriftszeile der Band im Auftrittsvertrag.': [
    'Erscheint über der Unterschriftszeile des Kunden.',
    "Appears above the customer's signature line."
  ],
  'Band, Deal, LoPro, Preise und Notizen sind übernommen. Datum und Club / Festival bitte neu wählen.':
    [
      'Kunde, Konditionen, LoPro und Notizen sind übernommen. Datum und Einsatzort bitte neu wählen.',
      'Customer, terms, LoPro and notes are taken over. Please choose the date and site again.'
    ],
  'Der LoPro (Local Promoter) ist die Person und/oder Firma, die vor Ort für die Show verantwortlich ist.':
    [
      'Der LoPro ist die Person und/oder Firma, die vor Ort für den Auftrag verantwortlich ist.',
      'The LoPro is the person and/or company responsible for the job on site.'
    ],
  'Wer am Showtag im Club ansprechbar ist – nicht der Veranstalter.': [
    'Wer am Einsatztag vor Ort ansprechbar ist.',
    'Who can be reached on site on the day of the job.'
  ],
  'Letzte Show im Club:': ['Letzter Auftrag an diesem Einsatzort:', 'Last job at this site:'],
  'Die abgerechneten Tickets stehen jetzt auch als Verkaufsmeldung beim Event.': [
    'Die abgerechneten Tickets stehen jetzt auch als Verkaufsmeldung beim Auftrag.',
    'The tickets settled now also show as a sales report on the job.'
  ],
  'Die Band hat keinen Managementvertrag. Die Beteiligung wird aus dem Vertrag berechnet (Bands › Managementvertrag).':
    [
      'Der Kunde hat keinen Vertretungsvertrag. Die Beteiligung wird aus dem Vertrag berechnet.',
      'The customer has no representation contract. The share is calculated from the contract.'
    ],
  'Aus der E-Mail vorausgefüllt – bitte prüfen. Die Mail wird dem Event zugeordnet.': [
    'Aus der E-Mail vorausgefüllt – bitte prüfen. Die Mail wird dem Auftrag zugeordnet.',
    'Prefilled from the email – please check. The mail will be assigned to the job.'
  ],
  'weitere Mitglieder der Band darüber': [
    'weitere Ansprechpartner des Kunden darüber',
    'further contacts of the customer above'
  ],
  'Eine CSV-Liste mit Clubs, Festivals, Bands, Firmen oder Personen übernehmen.': [
    'Eine CSV-Liste mit Einsatzorten, Kunden, Firmen oder Personen übernehmen.',
    'Take over a CSV list of sites, customers, companies or people.'
  ],
  ', verwaltet im Dokumente-Tab der Band.': [
    ', verwaltet im Dokumente-Tab des Kunden.',
    ", managed in the customer's Documents tab."
  ],
  'Zugeordnete Dateien und Dateien der Events, an denen dieser Eintrag beteiligt ist. Sie liegen dort, wo sie abgelegt wurden (Spalte „Quelle“).':
    [
      'Zugeordnete Dateien und Dateien der Aufträge, an denen dieser Eintrag beteiligt ist. Sie liegen dort, wo sie abgelegt wurden (Spalte „Quelle“).',
      'Assigned files and files of the jobs this entry takes part in. They stay where they were filed (column “Source”).'
    ],
  'Die Datei bleibt, wo sie liegt. Zugeordnete Firmen, Personen, Clubs, Festivals, Bands und Events zeigen sie unter „Verträge & Dokumente“.':
    [
      'Die Datei bleibt, wo sie liegt. Zugeordnete Firmen, Personen, Einsatzorte, Kunden und Aufträge zeigen sie unter „Verträge & Dokumente“.',
      'The file stays where it is. Assigned companies, people, sites, customers and jobs show it under “Contracts & documents”.'
    ],
  'Es gibt eine Firma mit dem Namen dieses Eintrags. Ist das die Firma des Clubs? Verknüpft stehen ihre Ansprechpartner und Angaben auch hier.':
    [
      'Es gibt eine Firma mit dem Namen dieses Eintrags. Ist das die Firma des Einsatzorts? Verknüpft stehen ihre Ansprechpartner und Angaben auch hier.',
      "There is a company with this entry's name. Is it the site's company? Once linked, its contacts and details show here too."
    ],
  'Tag anklicken, um seine Events, Termine und Wiedervorlagen zu sehen oder dort etwas Neues anzulegen (Doppelklick legt direkt ein Event an).':
    [
      'Tag anklicken, um seine Aufträge, Termine und Wiedervorlagen zu sehen oder dort etwas Neues anzulegen (Doppelklick legt direkt einen Auftrag an).',
      'Click a day to see its jobs, appointments and follow-ups or to add something new there (double-click creates a job directly).'
    ],
  'Nur Events der Auswahl. Termine, Wiedervorlagen und abonnierte Kalender gehören zu keiner Band und keiner Tour – unter „Kalender“ lassen sie sich dazuwählen.':
    [
      'Nur Aufträge der Auswahl. Termine, Wiedervorlagen und abonnierte Kalender gehören zu keinem Kunden und keinem Projekt – unter „Kalender“ lassen sie sich dazuwählen.',
      'Only jobs of the selection. Appointments, follow-ups and subscribed calendars belong to no customer or project – add them under “Calendars”.'
    ],

  // Settings
  '{{events}} Events': ['{{events}} Aufträge', '{{events}} jobs'],
  'Alle Events als Kalender-Datei (.ics), die Bookingium bei jeder Änderung neu schreibt.': [
    'Alle Aufträge als Kalender-Datei (.ics), die Bookingium bei jeder Änderung neu schreibt.',
    'All jobs as a calendar file (.ics), which Bookingium rewrites on every change.'
  ],
  'Zuletzt geschrieben {{value}} · {{events}} Events{{value2}}{{value3}}': [
    'Zuletzt geschrieben {{value}} · {{events}} Aufträge{{value2}}{{value3}}',
    'Last written {{value}} · {{events}} jobs{{value2}}{{value3}}'
  ],
  'Wird beim nächsten Ändern eines Events geschrieben.': [
    'Wird beim nächsten Ändern eines Auftrags geschrieben.',
    'Will be written the next time a job changes.'
  ],
  'Stellt Rechnungen aus und vertritt Bands ohne eigenes Management in Verträgen. Ihre Daten, das Logo und die Bankverbindung stehen auf jeder Rechnung.':
    [
      'Stellt Rechnungen aus. Ihre Daten, das Logo und die Bankverbindung stehen auf jeder Rechnung.',
      'Issues invoices. Its details, logo and bank details appear on every invoice.'
    ],
  'Hotel spätestens (Tage vor der Show)': [
    'Hotel spätestens (Tage vor dem Auftrag)',
    'Hotel at the latest (days before the job)'
  ],
  'Eine bestätigte Show, die näher liegt und noch kein Hotel hat, steht unter „Offene Punkte“ auf dem Dashboard.':
    [
      'Ein bestätigter Auftrag, der näher liegt und noch kein Hotel hat, steht unter „Offene Punkte“ auf dem Dashboard.',
      'A confirmed job that is closer and has no hotel yet appears under “Open points” on the dashboard.'
    ],
  'Einträge mit gleichem Namen (bei Firmen ohne Rechtsform, also „Beispiel GmbH“ = „Beispiel“). Zusammenführen übernimmt Events, Rechnungen, Kontakte und Dokumente in einen Eintrag.':
    [
      'Einträge mit gleichem Namen (bei Firmen ohne Rechtsform, also „Beispiel GmbH“ = „Beispiel“). Zusammenführen übernimmt Aufträge, Rechnungen, Kontakte und Dokumente in einen Eintrag.',
      'Entries with the same name (for companies without the legal form, so “Example Ltd” = “Example”). Merging moves jobs, invoices, contacts and documents into one entry.'
    ],
  'Jeder Mitarbeiter bekommt einen eigenen Abgleich-Ordner, den dieser Computer nur mit freigegebenen Daten füllt: die für ihn freigegebenen Kontakte, die Events freigegebener Bands mit Club, Veranstalter und Hotel, und was einzeln freigegeben ist. Was er anlegt oder ändert, kommt in die Datenbank der Firma. Rechnungen legt er nur als Entwurf an, löschen kann er nur Eigenes.':
    [
      'Jeder Mitarbeiter bekommt einen eigenen Abgleich-Ordner, den dieser Computer nur mit freigegebenen Daten füllt: die für ihn freigegebenen Kontakte, die Aufträge freigegebener Kunden mit Einsatzort, und was einzeln freigegeben ist. Was er anlegt oder ändert, kommt in die Datenbank der Firma. Rechnungen legt er nur als Entwurf an, löschen kann er nur Eigenes.',
      "Each staff member gets a sync folder of their own, which this computer fills with shared data only: the contacts shared with them, the jobs of shared customers with their site, and whatever is shared individually. What they create or change goes into the company's database. They create invoices as drafts only and can only delete their own entries."
    ],
  'Das Postfach in Bookingium: E-Mails lesen, durchsuchen, Personen, Events und Rechnungen zuordnen und senden.':
    [
      'Das Postfach in Bookingium: E-Mails lesen, durchsuchen, Personen, Aufträge und Rechnungen zuordnen und senden.',
      'The mailbox in Bookingium: read and search emails, assign them to people, jobs and invoices, and send.'
    ],
  'z. B. Anfragen Festival': ['z. B. Anfragen Einsatzort', 'e.g. Site requests'],
  'Neue E-Mails im Posteingang automatisch verschieben, markieren oder einer Person, Firma, Band, einem Club oder Event zuordnen. Die Regeln eines Kontos laufen nach jedem Abruf in ihrer Reihenfolge; verschoben wird nach der ersten passenden Regel mit Ordner.':
    [
      'Neue E-Mails im Posteingang automatisch verschieben, markieren oder einer Person, Firma, einem Kunden, Einsatzort oder Auftrag zuordnen. Die Regeln eines Kontos laufen nach jedem Abruf in ihrer Reihenfolge; verschoben wird nach der ersten passenden Regel mit Ordner.',
      "Automatically move or flag new emails in the inbox, or assign them to a person, company, customer, site or job. An account's rules run after every fetch in their order; mail is moved by the first matching rule with a folder."
    ],
  '. Die Werte kommen aus dem Event, das Sie beim Einfügen wählen; ohne Event bleiben dessen Platzhalter stehen.':
    [
      '. Die Werte kommen aus dem Auftrag, den Sie beim Einfügen wählen; ohne Auftrag bleiben dessen Platzhalter stehen.',
      '. The values come from the job you choose when inserting; without a job, its placeholders stay as they are.'
    ],
  'Etwa Bestätigungen oder Absagen. Beim Schreiben fügt „Vorlage einfügen“ sie ein, mit den Daten eines Events in den Platzhaltern.':
    [
      'Etwa Bestätigungen oder Absagen. Beim Schreiben fügt „Vorlage einfügen“ sie ein, mit den Daten eines Auftrags in den Platzhaltern.',
      "For instance confirmations or cancellations. While writing, “Insert template” inserts them, with a job's data in the placeholders."
    ],
  'Dabei: {{others}}. Die Daten dieses Computers werden mit denen der anderen zusammengeführt; Einträge, die es auf beiden gibt (gleiche Band, Person, Firma, gleiches Event, gleiche Rechnungsnummer …), werden erkannt und nur einmal übernommen. Der aktuelle Stand wird vorher gesichert. Bookingium startet dazu neu.':
    [
      'Dabei: {{others}}. Die Daten dieses Computers werden mit denen der anderen zusammengeführt; Einträge, die es auf beiden gibt (gleicher Kunde, gleiche Person, Firma, gleicher Auftrag, gleiche Rechnungsnummer …), werden erkannt und nur einmal übernommen. Der aktuelle Stand wird vorher gesichert. Bookingium startet dazu neu.',
      "Taking part: {{others}}. This computer's data is merged with the others'; entries that exist on both (same customer, person, company, job, invoice number …) are recognised and taken over only once. The current state is backed up first. Bookingium restarts for this."
    ],
  'Standard: wie die Band': ['Standard: wie der Kunde', 'Default: like the customer'],
  'Standard: wie das Event': ['Standard: wie der Auftrag', 'Default: like the job'],
  'Freigegeben, mit Events und Booking': ['Freigegeben, mit Aufträgen', 'Shared, with jobs'],

  // Dashboard, open items, tips
  'Show am {{formatShortDate}} vorbei, Rechnung liegt noch als Entwurf vor': [
    'Auftrag am {{formatShortDate}} vorbei, Rechnung liegt noch als Entwurf vor',
    'Job on {{formatShortDate}} is over, invoice is still a draft'
  ],
  'Show am {{formatShortDate}} vorbei, noch keine Rechnung gestellt': [
    'Auftrag am {{formatShortDate}} vorbei, noch keine Rechnung gestellt',
    'Job on {{formatShortDate}} is over, no invoice issued yet'
  ],
  'Show am {{formatShortDate}}, noch kein Hotel eingetragen': [
    'Auftrag am {{formatShortDate}}, noch kein Hotel eingetragen',
    'Job on {{formatShortDate}}, no hotel entered yet'
  ],
  'Show am {{formatShortDate}}: Advancing {{value}}angeschrieben, noch keine Antwort': [
    'Auftrag am {{formatShortDate}}: Vorbereitung {{value}}angeschrieben, noch keine Antwort',
    'Job on {{formatShortDate}}: preparation {{value}}contacted, no reply yet'
  ],
  'Show am {{formatShortDate}}: Advancing im Austausch, noch nicht abgeschlossen': [
    'Auftrag am {{formatShortDate}}: Vorbereitung im Austausch, noch nicht abgeschlossen',
    'Job on {{formatShortDate}}: preparation in progress, not completed yet'
  ],
  'Show am {{formatShortDate}}: Advancing noch nicht begonnen': [
    'Auftrag am {{formatShortDate}}: Vorbereitung noch nicht begonnen',
    'Job on {{formatShortDate}}: preparation not started yet'
  ],
  'Show am {{formatShortDate}}: letzte Ticketmeldung vom {{formatShortDate2}}': [
    'Auftrag am {{formatShortDate}}: letzte Ticketmeldung vom {{formatShortDate2}}',
    'Job on {{formatShortDate}}: last ticket report of {{formatShortDate2}}'
  ],
  'Show am {{formatShortDate}}: noch keine Ticketmeldung': [
    'Auftrag am {{formatShortDate}}: noch keine Ticketmeldung',
    'Job on {{formatShortDate}}: no ticket report yet'
  ],
  'Die Punkte verschwinden aus den offenen Punkten. Auf der Seite des Events lässt sich jeder Haken wieder entfernen, z. B. wenn doch noch eine Abrechnung kommt.':
    [
      'Die Punkte verschwinden aus den offenen Punkten. Auf der Seite des Auftrags lässt sich jeder Haken wieder entfernen, z. B. wenn doch noch eine Abrechnung kommt.',
      'The points leave the open points. Each tick can be removed again on the job page, e.g. if a settlement still comes in.'
    ],
  'Nichts offen: alle Verträge zurück, keine Vorkasse fällig, jede vergangene Show abgerechnet, jede Show der nächsten Wochen mit Hotel und keine Wiedervorlage fällig.':
    [
      'Nichts offen: alle Verträge zurück, keine Vorkasse fällig, jeder vergangene Auftrag abgerechnet und keine Wiedervorlage fällig.',
      'Nothing open: all contracts returned, no advance payment due, every past job settled and no follow-up due.'
    ],
  'Der Stand der Show auf einen Blick': [
    'Der Stand des Auftrags auf einen Blick',
    "The job's status at a glance"
  ],
  '„Wiedervorlage“ legt eine Erinnerung zu diesem Eintrag an, sie erscheint am Tag auf dem Dashboard. Ist ein Eintrag doppelt angelegt, führt „…“ › „Zusammenführen“ beide zusammen, mit allen Events, Rechnungen und Dokumenten.':
    [
      '„Wiedervorlage“ legt eine Erinnerung zu diesem Eintrag an, sie erscheint am Tag auf dem Dashboard. Ist ein Eintrag doppelt angelegt, führt „…“ › „Zusammenführen“ beide zusammen, mit allen Aufträgen, Rechnungen und Dokumenten.',
      '“Follow-up” creates a reminder for this entry; it appears on the dashboard on the day. If an entry exists twice, “…” › “Merge” combines both, with all jobs, invoices and documents.'
    ],

  // The tour field of a job is its project; the tours page itself is music only
  Tour: ['Projekt', 'Project'],
  'Touren anzeigen': ['Projekte anzeigen', 'Show projects'],
  'Alle Touren': ['Alle Projekte', 'All projects'],
  'Tour suchen…': ['Projekt suchen…', 'Search projects…'],
  'Noch keine Tour bei einem Event eingetragen.': [
    'Noch kein Projekt bei einem Auftrag eingetragen.',
    'No job names a project yet.'
  ],
  'Keiner Tour zugeordnet': ['Keinem Projekt zugeordnet', 'Not assigned to a project'],
  'Firma und Management': ['Firma', 'Company'],

  // Import menu
  'Importieren: Tourdaten, Agenturbuchungen, Listen': ['Importieren: Listen', 'Import: lists']
}

/**
 * Strings that name a music word but read right in the general edition too, or belong to a part
 * of the app the general edition hides from inside a shared component (tours, agency bookings,
 * the booking archive, show folders, the map). The guard test accepts them without an entry.
 */
export const KEPT_AS_IS: ReadonlySet<string> = new Set([
  // The music edition's own line in the edition choice
  'Booking und Bandmanagement: Bands, Clubs, Festivals, Auftrittsverträge.',
  'Touren',
  'Tourdaten',
  'Tourdaten importieren',
  'Advancing und Ticketverkäufe aller Shows einer Tour',
  'Events, Clubs und Festivals auf der Karte',
  'Booking-Archiv',
  'Day-/Infosheet, Club-Infos, Mails und Pläne der Agentur einlesen',
  'Show-Ordner',
  'Auftrittsvertrag drucken / als PDF speichern',
  'Wird gesetzt, wenn der Vertrag aus Bookingium verschickt wird',
  'z. B. Muster Booking GmbH',
  'z. B. Tourbegleitung April Art, Herbst 2026',
  'Wo passt noch eine Show?',
  '„Alle Kreise hervorheben“ füllt jeden Gebietsschutz halb durchsichtig. Wo sich Kreise überlappen, wird es dunkler; wo die Karte frei bleibt, blockiert keine Show. „Anfrage prüfen“ zeigt für einen Club und ein Datum, was eine Buchung blockieren würde.',
  'Maßnahmen sind, was gebucht ist (Radiospots, Plakate …), mit Kosten, Beleg und Rechnung. Der Atlas ist die Recherche (Radios, Presse, Festivals …), er wird aus einer Datei eingespielt und über „Atlas aktualisieren…“ erneuert, ohne Status und Notizen zu verlieren.',
  'Festival / Club'
])

/** The general edition's text for a German source string, or undefined to use the usual one */
export function editionText(language: Language, german: string): string | undefined {
  if (currentEdition() !== 'general') return undefined
  const entry = GENERAL[german]
  return entry && (language === 'en' ? entry[1] : entry[0])
}
