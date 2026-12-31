// Branchenprofil (clone): the wording of the editions other than music. t() (i18n/translate.ts)
// looks a German source string up here first, so the components stay exactly as in the main app
// and a sync with it only brings new strings. tests/edition_guard.test.ts fails on a t('…')
// string that names a music noun (Band, Event, Club, Show …) and has no entry here, unless it is
// only used in a module the editions hide (MUSIC_ONLY_FILES there) or is listed in KEPT_AS_IS.
//
// One entry serves every edition: it is a template whose nouns are tokens, resolved with the
// edition's nouns (NOUNS below). K is the customer (a band in the data), A the job (an event /
// deal memo), O the place (a venue; clubs and festivals are one list).
//   German  [A.den] -> "den Auftrag" / "die Buchung"; a capital key starts a sentence:
//           [A.Der] -> "Der Auftrag". Plain forms: sg, pl, plDat, obl, gen, compound.
//   English [a.the] -> "the job"; [a.a] -> "a job"; sg, pl; [a.Sg] / [a.Pl] capitalised.
// A noun with an adjective in front changes its ending with the gender, so templates say
// "alle vergangenen [A.pl]" rather than "jeder vergangene Auftrag".

import type { Language } from '../i18n/translate'
import { currentEdition, type EditionId } from './edition'

type Gender = 'm' | 'f' | 'n'

type GermanSpec = {
  sg: string
  pl: string
  gender: Gender
  /** Genitive singular noun; masculine/neuter + s otherwise */
  gen?: string
  /** Accusative/dative singular noun for weak nouns ("Kunden"); the singular otherwise */
  obl?: string
  /** Dative plural; plural + n otherwise (unless it ends in n or s) */
  plDat?: string
  /** First part of a compound ("Auftrags" in Auftragsname); the singular otherwise */
  compound?: string
}

// Article (or article + preposition) before the noun, and which noun form follows it
const GERMAN_ARTICLES: Record<
  string,
  { m: string; f: string; n: string; noun: 'sg' | 'gen' | 'obl' }
> = {
  der: { m: 'der', f: 'die', n: 'das', noun: 'sg' },
  den: { m: 'den', f: 'die', n: 'das', noun: 'obl' },
  dem: { m: 'dem', f: 'der', n: 'dem', noun: 'obl' },
  des: { m: 'des', f: 'der', n: 'des', noun: 'gen' },
  ein: { m: 'ein', f: 'eine', n: 'ein', noun: 'sg' },
  einen: { m: 'einen', f: 'eine', n: 'ein', noun: 'obl' },
  einem: { m: 'einem', f: 'einer', n: 'einem', noun: 'obl' },
  eines: { m: 'eines', f: 'einer', n: 'eines', noun: 'gen' },
  kein: { m: 'kein', f: 'keine', n: 'kein', noun: 'sg' },
  keinen: { m: 'keinen', f: 'keine', n: 'kein', noun: 'obl' },
  keinem: { m: 'keinem', f: 'keiner', n: 'keinem', noun: 'obl' },
  diesen: { m: 'diesen', f: 'diese', n: 'dieses', noun: 'obl' },
  diesem: { m: 'diesem', f: 'dieser', n: 'diesem', noun: 'obl' },
  dieses: { m: 'dieses', f: 'dieser', n: 'dieses', noun: 'gen' },
  beim: { m: 'beim', f: 'bei der', n: 'beim', noun: 'obl' },
  zum: { m: 'zum', f: 'zur', n: 'zum', noun: 'obl' },
  vom: { m: 'vom', f: 'von der', n: 'vom', noun: 'obl' },
  dieser: { m: 'dieser', f: 'diese', n: 'dieses', noun: 'sg' },
  neuer: { m: 'neuer', f: 'neue', n: 'neues', noun: 'sg' },
  neuen: { m: 'neuen', f: 'neue', n: 'neues', noun: 'obl' },
  einenNeuen: { m: 'einen neuen', f: 'eine neue', n: 'ein neues', noun: 'obl' },
  einenAnderen: { m: 'einen anderen', f: 'eine andere', n: 'ein anderes', noun: 'obl' }
}

/** Pronouns standing for the noun: "er" / "sie" / "es" */
const GERMAN_PRONOUNS: Record<string, Record<Gender, string>> = {
  er: { m: 'er', f: 'sie', n: 'es' }
}

function germanNoun(spec: GermanSpec): Record<string, string> {
  const forms: Record<string, string> = {
    sg: spec.sg,
    pl: spec.pl,
    gen: spec.gen ?? (spec.gender === 'f' ? spec.sg : `${spec.sg}s`),
    obl: spec.obl ?? spec.sg,
    plDat: spec.plDat ?? (/[ns]$/.test(spec.pl) ? spec.pl : `${spec.pl}n`),
    compound: spec.compound ?? spec.sg
  }
  for (const [key, article] of Object.entries(GERMAN_ARTICLES)) {
    forms[key] = `${article[spec.gender]} ${forms[article.noun]}`
  }
  for (const [key, pronoun] of Object.entries(GERMAN_PRONOUNS)) forms[key] = pronoun[spec.gender]
  return forms
}

function englishNoun(sg: string, pl: string, article: 'a' | 'an' = 'a'): Record<string, string> {
  return { sg, pl, a: `${article} ${sg}`, the: `the ${sg}` }
}

type Nouns = Record<string, Record<string, string>>
type EditionNouns = { de: Nouns; en: Nouns }

/** The nouns of each edition that has its own wording; music uses the main app's texts */
export const NOUNS: Readonly<Record<Exclude<EditionId, 'music'>, EditionNouns>> = {
  general: {
    de: {
      K: germanNoun({ sg: 'Kunde', pl: 'Kunden', gender: 'm', gen: 'Kunden', obl: 'Kunden' }),
      A: germanNoun({ sg: 'Auftrag', pl: 'Aufträge', gender: 'm', compound: 'Auftrags' }),
      O: germanNoun({ sg: 'Einsatzort', pl: 'Einsatzorte', gender: 'm' }),
      W: {
        kapazitaet: 'Kapazität',
        personen: 'Personen',
        betreiber: 'Betreiber',
        konditionen: 'Konditionen',
        absprachen: 'Konditionen',
        keineAbsprachen: 'Keine Konditionen hinterlegt',
        absprachenBeispiel: 'z. B. Pauschale 2.000 €, Stundensatz 80 €…',
        absprachenHinweis: 'Die Preisvereinbarung für diesen Auftrag.',
        start: 'dem Dashboard',
        aufenthalte: 'Aufträge',
        zuletzt: 'Letzter Auftrag',
        naechster: 'Nächster Auftrag',
        namensBeispiel: 'z. B. Muster GmbH oder Anna Muster',
        notizBeispiel: 'z. B. Termine am liebsten vormittags',
        listeHinweis: 'Alle Kunden mit Kontakt und Aufträgen.',
        verteilerQuellen: 'Kunden, Einsatzorten und Medien',
        verteilerSpalte: 'Kunden, Einsatzorte, Medien'
      }
    },
    en: {
      k: englishNoun('customer', 'customers'),
      a: englishNoun('job', 'jobs'),
      o: englishNoun('site', 'sites'),
      w: {
        capacity: 'Capacity',
        people: 'people',
        operator: 'Operator',
        terms: 'Terms',
        agreements: 'Terms',
        noAgreements: 'No terms entered',
        agreementsExample: 'e.g. flat fee €2,000, €80 per hour…',
        agreementsHint: 'The price agreement for this job.',
        start: 'the dashboard',
        stays: 'Jobs',
        last: 'Last job',
        next: 'Next job',
        nameExample: 'e.g. Muster Ltd or Anna Muster',
        noteExample: 'e.g. prefers morning appointments',
        listHint: 'Every customer with contact details and jobs.',
        listSources: 'customers, sites and media',
        listColumn: 'Customers, sites, media'
      }
    }
  },
  rental: {
    de: {
      K: germanNoun({ sg: 'Gast', pl: 'Gäste', gender: 'm', gen: 'Gastes', plDat: 'Gästen' }),
      A: germanNoun({ sg: 'Buchung', pl: 'Buchungen', gender: 'f', compound: 'Buchungs' }),
      O: germanNoun({ sg: 'Unterkunft', pl: 'Unterkünfte', gender: 'f', plDat: 'Unterkünften' }),
      // Single words that differ per edition rather than by grammar
      W: {
        kapazitaet: 'Max. Gäste',
        personen: 'Gäste',
        betreiber: 'Vermieter',
        konditionen: 'Absprachen',
        absprachen: 'Absprachen mit dem Gast',
        keineAbsprachen: 'Keine Absprachen',
        absprachenBeispiel: 'z. B. Ankunft gegen 18 Uhr, Babybett, Hund im Erdgeschoss…',
        absprachenHinweis: 'Was mit dem Gast abgesprochen ist.',
        // The start page: "Heute" in the rental edition
        start: 'der Startseite „Heute“',
        aufenthalte: 'Aufenthalte',
        zuletzt: 'Zuletzt da',
        naechster: 'Kommt wieder',
        namensBeispiel: 'z. B. Familie Muster oder Anna Muster',
        notizBeispiel: 'z. B. Stammgast, mag die Wohnung im Erdgeschoss',
        listeHinweis: 'Alle Gäste mit Kontakt und Aufenthalten.',
        // A host's units are no Verteiler source (ContactListRepository)
        verteilerQuellen: 'Gästen und Medien',
        verteilerSpalte: 'Gäste, Medien'
      }
    },
    en: {
      k: englishNoun('guest', 'guests'),
      a: englishNoun('booking', 'bookings'),
      o: englishNoun('property', 'properties'),
      w: {
        capacity: 'Max. guests',
        people: 'guests',
        operator: 'Host',
        terms: 'Agreements',
        agreements: 'Agreements with the guest',
        noAgreements: 'No agreements',
        agreementsExample: 'e.g. arrival around 6 pm, baby cot, dog on the ground floor…',
        agreementsHint: 'What was agreed with the guest.',
        start: 'the “Today” page',
        stays: 'Stays',
        last: 'Last stay',
        next: 'Coming again',
        nameExample: 'e.g. Muster family or Anna Muster',
        noteExample: 'e.g. regular guest, likes the ground-floor apartment',
        listHint: 'Every guest with contact details and stays.',
        listSources: 'guests and media',
        listColumn: 'Guests, media'
      }
    }
  },
  construction: {
    de: {
      K: germanNoun({ sg: 'Auftraggeber', pl: 'Auftraggeber', gender: 'm' }),
      A: germanNoun({ sg: 'Projekt', pl: 'Projekte', gender: 'n' }),
      O: germanNoun({ sg: 'Baustelle', pl: 'Baustellen', gender: 'f', compound: 'Baustellen' }),
      W: {
        kapazitaet: 'Kapazität',
        personen: 'Personen',
        betreiber: 'Eigentümer',
        konditionen: 'Konditionen',
        absprachen: 'Konditionen',
        keineAbsprachen: 'Keine Konditionen hinterlegt',
        absprachenBeispiel: 'z. B. Pauschalvertrag, Abschläge nach Baufortschritt…',
        absprachenHinweis: 'Die Preisvereinbarung für dieses Projekt.',
        start: 'der Startseite „Heute“',
        aufenthalte: 'Projekte',
        zuletzt: 'Letztes Projekt',
        naechster: 'Nächstes Projekt',
        namensBeispiel: 'z. B. Wohnbau Muster GmbH oder Anna Muster',
        notizBeispiel: 'z. B. Freigaben nur schriftlich',
        listeHinweis: 'Alle Auftraggeber mit Kontakt und Projekten.',
        verteilerQuellen: 'Auftraggebern, Baustellen und Medien',
        verteilerSpalte: 'Auftraggeber, Baustellen, Medien'
      }
    },
    en: {
      k: englishNoun('client', 'clients'),
      a: englishNoun('project', 'projects'),
      o: englishNoun('building site', 'building sites'),
      w: {
        capacity: 'Capacity',
        people: 'people',
        operator: 'Owner',
        terms: 'Terms',
        agreements: 'Terms',
        noAgreements: 'No terms entered',
        agreementsExample: 'e.g. lump-sum contract, instalments by progress…',
        agreementsHint: 'The price agreement for this project.',
        start: 'the “Today” page',
        stays: 'Projects',
        last: 'Last project',
        next: 'Next project',
        nameExample: 'e.g. Muster Housing Ltd or Anna Muster',
        noteExample: 'e.g. approvals in writing only',
        listHint: 'Every client with contact details and projects.',
        listSources: 'clients, building sites and media',
        listColumn: 'Clients, building sites, media'
      }
    }
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Fills the [X.form] tokens of a template with one edition's nouns in one language */
export function fill(template: string, nouns: Nouns): string {
  return template.replace(/\[(\w)\.(\w+)\]/g, (token, noun: string, form: string) => {
    const forms = nouns[noun]
    const lower = form.charAt(0).toLowerCase() + form.slice(1)
    const value =
      forms?.[form] ?? (forms?.[lower] !== undefined ? capitalize(forms[lower]) : undefined)
    if (value === undefined) throw new Error(`Unknown edition token ${token} in "${template}"`)
    return value
  })
}

type Entry = readonly [de: string, en: string]

/** German source string -> [German template, English template] */
export const TEMPLATES: Readonly<Record<string, Entry>> = {
  // The job pages (general and construction): written with the general edition's nouns
  Auftrag: ['[A.sg]', '[a.Sg]'],
  Kunde: ['[K.sg]', '[k.Sg]'],
  Einsatzort: ['[O.sg]', '[o.Sg]'],
  'Einsatzort (optional)': ['[O.sg] (optional)', '[o.Sg] (optional)'],
  'Einsatzort wählen…': ['[O.sg] wählen…', 'Choose [o.a]…'],
  'Neuer Auftrag': ['[A.Neuer]', 'New [a.sg]'],
  'Neuer Kunde': ['[K.Neuer]', 'New [k.sg]'],
  'Neuen Kunden anlegen': ['[K.Neuen] anlegen', 'Add a new [k.sg]'],
  '+ Neuen Kunden anlegen': ['+ [K.Neuen] anlegen', '+ Add a new [k.sg]'],
  'Kunden suchen…': ['[K.obl] suchen…', 'Search [k.pl]…'],
  'Kein Kunde mit diesem Namen.': ['[K.Kein] mit diesem Namen.', 'No [k.sg] with this name.'],
  'Bitte einen Kunden wählen oder neu anlegen.': [
    'Bitte [K.einen] wählen oder neu anlegen.',
    'Please choose [k.a] or add a new one.'
  ],
  'Alles auf einer Seite. Nur Kunde und Datum sind Pflicht.': [
    'Alles auf einer Seite. Nur [K.sg] und Datum sind Pflicht.',
    'Everything on one page. Only [k.sg] and date are required.'
  ],
  'Auftrag speichern': ['[A.sg] speichern', 'Save [a.sg]'],
  'Auftrag gespeichert': ['[A.sg] gespeichert', '[a.Sg] saved'],
  'Auftrag konnte nicht gespeichert werden': [
    '[A.sg] konnte nicht gespeichert werden',
    '[a.Sg] could not be saved'
  ],
  'Auftrag gelöscht': ['[A.sg] gelöscht', '[a.Sg] deleted'],
  'Auftrag konnte nicht gelöscht werden': [
    '[A.sg] konnte nicht gelöscht werden',
    '[a.Sg] could not be deleted'
  ],
  'Auftrag wird geladen…': ['[A.sg] wird geladen…', 'Loading [a.sg]…'],
  'Auftrag nicht gefunden.': ['[A.sg] nicht gefunden.', '[a.Sg] not found.'],
  'Alle Aufträge': ['Alle [A.pl]', 'All [a.pl]'],
  'Zu allen Aufträgen': ['Zu allen [A.plDat]', 'To all [a.pl]'],
  'Auftrag absagen?': ['[A.sg] absagen?', 'Cancel [a.sg]?'],
  'Der Auftrag bleibt mit dem Vermerk „Abgesagt“ erhalten und lässt sich wieder zusagen.': [
    '[A.Der] bleibt mit dem Vermerk „Abgesagt“ erhalten und lässt sich wieder zusagen.',
    'The [a.sg] stays, marked “Cancelled”, and can be confirmed again.'
  ],
  'Auftrag „{{name}}“ löschen?': ['[A.sg] „{{name}}“ löschen?', 'Delete [a.sg] “{{name}}”?'],
  'Dieser Auftrag ist abgesagt.': ['[A.Dieser] ist abgesagt.', 'This [a.sg] is cancelled.'],
  'Auftrag im Ausland': ['[A.sg] im Ausland', '[a.Sg] abroad'],
  'Auftrag wiederholen': ['[A.sg] wiederholen', 'Repeat [a.sg]'],
  '1 Auftrag anlegen': ['1 [A.sg] anlegen', 'Create 1 [a.sg]'],
  '{{count}} Aufträge anlegen': ['{{count}} [A.pl] anlegen', 'Create {{count}} [a.pl]'],
  '1 Auftrag angelegt': ['1 [A.sg] angelegt', '1 [a.sg] created'],
  '{{count}} Aufträge angelegt': ['{{count}} [A.pl] angelegt', '{{count}} [a.pl] created'],
  'Kunde, Ort, Uhrzeit, Positionen und Preis werden übernommen. Jeder Termin wird ein eigener Auftrag.':
    [
      '[K.sg], Ort, Uhrzeit, Positionen und Preis werden übernommen. Für jeden Termin entsteht [A.ein].',
      '[k.Sg], place, times, lines and price are taken over. Every date becomes [a.a] of its own.'
    ],
  'Aufträge heute': ['[A.pl] heute', '[a.Pl] today'],
  'Heute steht kein Auftrag an.': ['Heute steht [A.kein] an.', 'No [a.sg] today.'],
  'Auftrag für heute eintragen': ['[A.sg] für heute eintragen', 'Enter [a.a] for today'],
  'Keine Aufträge in den nächsten 7 Tagen.': [
    'Keine [A.pl] in den nächsten 7 Tagen.',
    'No [a.pl] in the next 7 days.'
  ],
  'Den ersten Kunden anlegen': ['[K.Einen] anlegen', 'Add the first [k.sg]'],
  'Den ersten Auftrag eintragen': ['[A.Einen] eintragen', 'Enter the first [a.sg]'],
  'Letzter Auftrag': ['[W.zuletzt]', '[w.last]'],
  'Nächster Auftrag': ['[W.naechster]', '[w.next]'],
  'Nichts zu tun: keine Zahlung fällig, jeder vergangene Auftrag abgerechnet.': [
    'Nichts zu tun: keine Zahlung fällig, alle vergangenen [A.pl] abgerechnet.',
    'Nothing to do: no payment due, all past [a.pl] billed.'
  ],
  'Noch keine Rechnung. Bookingium füllt sie mit Kunde und Preis vor.': [
    'Noch keine Rechnung. Bookingium füllt sie mit [K.sg] und Preis vor.',
    'No invoice yet. Bookingium fills it in with the [k.sg] and the price.'
  ],

  // Single nouns and labels
  Clubs: ['[O.pl]', '[o.Pl]'],
  Festivals: ['[O.pl]', '[o.Pl]'],
  Club: ['[O.sg]', '[o.Sg]'],
  Festival: ['[O.sg]', '[o.Sg]'],
  Band: ['[K.sg]', '[k.Sg]'],
  Bands: ['[K.pl]', '[k.Pl]'],
  Event: ['[A.sg]', '[a.Sg]'],
  Events: ['[A.pl]', '[a.Pl]'],
  'Club / Festival': ['[O.sg]', '[o.Sg]'],
  'Club/Festival': ['[O.sg]', '[o.Sg]'],
  'Club oder Festival': ['[O.sg]', '[o.Sg]'],
  'Clubs und Festivals': ['[O.pl]', '[o.Pl]'],
  'Clubs / Festivals': ['[O.pl]', '[o.Pl]'],
  'Band / Club / Festival': ['[K.sg] / [O.sg]', '[k.Sg] / [o.sg]'],
  'Club / Festival, Ort': ['[O.sg], Ort', '[o.Sg], city'],
  'Event & Band': ['[A.sg] & [K.sg]', '[a.Sg] & [k.sg]'],
  Eventname: ['[A.compound]name', '[a.Sg] name'],
  'Eventname…': ['[A.compound]name…', '[a.Sg] name…'],
  'Bandname *': ['Name *', 'Name *'],
  Mitglied: ['Ansprechpartner', 'Contact'],
  Mitglieder: ['Ansprechpartner', 'Contacts'],
  'Mitglied in': ['Ansprechpartner bei', 'Contact at'],
  'Technischer Leiter': ['Hauptansprechpartner', 'Main contact'],
  'Technischer Leiter (TL)': ['Hauptansprechpartner', 'Main contact'],
  'Technischer Leiter von': ['Hauptansprechpartner von', 'Main contact of'],
  'Kein TL hinterlegt': ['Kein Hauptansprechpartner hinterlegt', 'No main contact entered'],
  'TL der Band': ['Hauptansprechpartner [K.des]', "[k.Sg]'s main contact"],
  'z. B. Sänger, TL, Booker': ['z. B. Geschäftsführung, Begleitung', 'e.g. management, companion'],
  'Event-Kalender': ['[A.compound]kalender', '[a.Sg] calendar'],
  'Empfänger-Band': ['Empfänger ([K.sg])', 'Recipient ([k.sg])'],
  'Firma der Band': ['Firma [K.des]', "[k.Sg]'s company"],
  'Dokumente der Band': ['Dokumente [K.des]', '[k.Sg] documents'],
  'Shows dieser E-Mail': ['[A.pl] dieser E-Mail', '[a.Pl] of this email'],
  'Nächste Shows': ['Nächste [A.pl]', 'Next [a.pl]'],
  'Nächste Events': ['Nächste [A.pl]', 'Next [a.pl]'],
  'des Festivals': ['[O.des]', 'of the [o.sg]'],
  'des Clubs': ['[O.des]', 'of the [o.sg]'],
  'auf diesem Festival': ['bei [O.diesem]', 'at this [o.sg]'],
  'in diesem Club': ['bei [O.diesem]', 'at this [o.sg]'],
  'den Club bzw. das Festival': ['[O.den]', '[o.the]'],
  'vom Club/Festival': ['[O.vom]', 'from the [o.sg]'],
  'für dieses Event angepasst': ['für [A.diesen] angepasst', 'adjusted for this [a.sg]'],
  'einen anderen Club oder ein anderes Festival': ['[O.einenAnderen]', 'another [o.sg]'],
  'eine andere Band': ['[K.einenAnderen]', 'another [k.sg]'],

  // Lists, filters, search
  'Bands anzeigen': ['[K.pl] anzeigen', 'Show [k.pl]'],
  'Alle Bands': ['Alle [K.pl]', 'All [k.pl]'],
  'Band suchen…': ['[K.obl] suchen…', 'Search [k.pl]…'],
  'Bands suchen…': ['[K.pl] suchen…', 'Search [k.pl]…'],
  'Band wählen…': ['[K.obl] wählen…', 'Choose [k.sg]…'],
  'Band auswählen': ['[K.obl] auswählen', 'Choose [k.sg]'],
  'Band auswählen…': ['[K.obl] auswählen…', 'Choose [k.sg]…'],
  'Alle Events': ['Alle [A.pl]', 'All [a.pl]'],
  'Nach Event filtern': ['Nach [A.sg] filtern', 'Filter by [a.sg]'],
  'Event suchen…': ['[A.sg] suchen…', 'Search [a.sg]…'],
  'Club / Festival auswählen…': ['[O.obl] auswählen…', 'Choose [o.sg]…'],
  'Clubs und Festivals suchen…': ['[O.pl] suchen…', 'Search [o.pl]…'],
  'Bands filtern…': ['[K.pl] filtern…', 'Filter [k.pl]…'],
  'Events filtern…': ['[A.pl] filtern…', 'Filter [a.pl]…'],
  'Clubs öffnen': ['[O.pl] öffnen', 'Open [o.pl]'],
  'Festivals öffnen': ['[O.pl] öffnen', 'Open [o.pl]'],
  'Alle Events und Deal Memos öffnen': ['Alle [A.pl] öffnen', 'Open all [a.pl]'],
  'Einträge: Events': ['Einträge: [A.pl]', 'Entries: [a.pl]'],
  'Einträge: Firmen / Bands / Clubs / Festivals / Hotels / Rechnungen': [
    'Einträge: Firmen / [K.pl] / [O.pl] / Rechnungen',
    'Entries: companies / [k.pl] / [o.pl] / invoices'
  ],
  'Suchen: Firma, Person, Club, Festival, Band, Event…': [
    'Suchen: Firma, Person, [O.sg], [K.sg], [A.sg]…',
    'Search: company, person, [o.sg], [k.sg], [a.sg]…'
  ],
  'Suchen: Name, Event, Firma…': ['Suchen: Name, [A.sg], Firma…', 'Search: name, [a.sg], company…'],
  'Zuordnen: Firmen, Personen, Clubs, Festivals …': [
    'Zuordnen: Firmen, Personen, [O.pl] …',
    'Assign: companies, people, [o.pl] …'
  ],
  'Clubs, Festivals, Medien': ['[W.verteilerSpalte]', '[w.listColumn]'],
  'Nur Clubs und Festivals.': ['Nur [O.pl].', '[o.Pl] only.'],
  'z. B. Clubs Süddeutschland': ['z. B. [K.pl] Süddeutschland', 'e.g. [k.Pl] southern Germany'],
  'Keine Auswahl: alle. Hauptadresse ist die E-Mail des Clubs, Festivals oder Senders; LoPros sind die der Events dort.':
    [
      'Keine Auswahl: alle. Hauptadresse ist die E-Mail [O.des] oder des Senders.',
      'No selection: all. The main address is the email of the [o.sg] or station.'
    ],
  'Keine Genres. Bei Clubs, Festivals, Radio/Medien und Bands eintragen.': [
    'Keine Kategorien. Bei [O.plDat], Medien und [K.plDat] eintragen.',
    'No categories. Enter them for [o.pl], media and [k.pl].'
  ],
  'Genres des Clubs, Festivals oder Senders und der Bands, die dort gespielt haben.': [
    'Kategorien [O.des] oder Senders und der [K.pl] mit [A.plDat] dort.',
    'Categories of the [o.sg] or station and of the [k.pl] with [a.pl] there.'
  ],
  'Empfänger für Rundmails aus Clubs, Festivals und Radio/Medien nach Region, Genre, Größe und Buchungen zusammenstellen.':
    [
      'Empfänger für Rundmails aus [W.verteilerQuellen] nach Region, Größe und [A.plDat] zusammenstellen. Werbung nur mit Einwilligung.',
      'Put together recipients for mailings from [w.listSources] by region, size and [a.pl]. Advertising only with consent.'
    ],

  // Loading, empty and not-found states
  'Events werden geladen…': ['[A.pl] werden geladen…', 'Loading [a.pl]…'],
  'Bands werden geladen…': ['[K.pl] werden geladen…', 'Loading [k.pl]…'],
  'Clubs und Festivals werden geladen…': ['[O.pl] werden geladen…', 'Loading [o.pl]…'],
  'Band wird geladen…': ['[K.sg] wird geladen…', 'Loading [k.sg]…'],
  'Event wird geladen…': ['[A.sg] wird geladen…', 'Loading [a.sg]…'],
  'Anstehende Events werden geladen…': [
    'Anstehende [A.pl] werden geladen…',
    'Loading upcoming [a.pl]…'
  ],
  'Band nicht gefunden.': ['[K.sg] nicht gefunden.', '[k.Sg] not found.'],
  'Event nicht gefunden.': ['[A.sg] nicht gefunden.', '[a.Sg] not found.'],
  'Club oder Festival nicht gefunden.': ['[O.sg] nicht gefunden.', '[o.Sg] not found.'],
  'Keine Band zugewiesen': ['[K.Kein] zugewiesen', 'No [k.sg] assigned'],
  'Kein Club / Festival zugewiesen': ['[O.Kein] zugewiesen', 'No [o.sg] assigned'],
  'Keine Dokumente in der Band.': ['Keine Dokumente [K.beim].', 'No documents for the [k.sg].'],
  'Noch keine Dokumente in den Events der Band.': [
    'Noch keine Dokumente in den [A.plDat] [K.des].',
    "No documents in the [k.sg]'s [a.pl] yet."
  ],
  'Noch keine Events für diese Band.': [
    'Noch keine [A.pl] für [K.diesen].',
    'No [a.pl] for this [k.sg] yet.'
  ],
  'Keine Rechnungen zu Events der Band oder an die Band.': [
    'Keine Rechnungen zu [A.plDat] [K.des] oder an [K.den].',
    "No invoices for the [k.sg]'s [a.pl] or to the [k.sg]."
  ],
  'Keine Events an diesem Tag.': ['Keine [A.pl] an diesem Tag.', 'No [a.pl] on this day.'],
  'Keine Events, Agenturbuchungen, Termine oder Wiedervorlagen für diese Auswahl.': [
    'Keine [A.pl], Termine oder Wiedervorlagen für diese Auswahl.',
    'No [a.pl], appointments or follow-ups for this selection.'
  ],
  'Keine anstehenden Events in den nächsten 7 Tagen.': [
    'Keine anstehenden [A.pl] in den nächsten 7 Tagen.',
    'No upcoming [a.pl] in the next 7 days.'
  ],
  'Keine Events mit dieser Firma als LoPro oder Rechnungsfirma.': [
    'Keine [A.pl] mit dieser Firma als LoPro oder Rechnungsfirma.',
    'No [a.pl] with this company as LoPro or invoicing company.'
  ],
  'Keine Events mit dieser Person als LoPro-Kontakt oder Technischer Leiter.': [
    'Keine [A.pl] mit dieser Person als LoPro-Kontakt oder Hauptansprechpartner.',
    'No [a.pl] with this person as LoPro contact or main contact.'
  ],
  'Noch keine Events {{value}}.': ['Noch keine [A.pl] {{value}}.', 'No [a.pl] {{value}} yet.'],
  'Kein Mitglied einer Band.': ['Bei [K.keinem] Ansprechpartner.', 'Not a contact of any [k.sg].'],
  'Keinem Club und keinem Festival zugeordnet.': [
    '[O.Keinem] zugeordnet.',
    'Not assigned to any [o.sg].'
  ],
  'Für keine Band als Technischer Leiter eingetragen.': [
    'Für [K.keinen] als Hauptansprechpartner eingetragen.',
    'Not entered as main contact for any [k.sg].'
  ],
  'Noch keine Rechnungen mit diesem Event verknüpft.': [
    'Noch keine Rechnungen mit [A.diesem] verknüpft.',
    'No invoices linked to this [a.sg] yet.'
  ],
  'Keine offenen Wiedervorlagen. Auf Events, Bands, Clubs, Festivals, Firmen, Personen und Rechnungen über „Wiedervorlage“ anlegen.':
    [
      'Keine offenen Wiedervorlagen. Auf [A.plDat], [K.plDat], [O.plDat], Firmen, Personen und Rechnungen über „Wiedervorlage“ anlegen.',
      'No open follow-ups. Create them on [a.pl], [k.pl], [o.pl], companies, people and invoices via “Follow-up”.'
    ],

  // Headings and sections
  'Events der Band': ['[A.pl] [K.des]', "[k.Sg]'s [a.pl]"],
  'Rechnungen der Band': ['Rechnungen [K.des]', "[k.Sg]'s invoices"],
  'Events der Firma': ['[A.pl] der Firma', "Company's [a.pl]"],
  'Events der Person': ['[A.pl] der Person', "Person's [a.pl]"],
  'Events {{value}}': ['[A.pl] {{value}}', '[a.Pl] {{value}}'],
  'Bands als Technischer Leiter': ['[K.pl] als Hauptansprechpartner', '[k.Pl] as main contact'],
  'Dokumente aus Events': ['Dokumente aus [A.plDat]', 'Documents from [a.pl]'],
  'Dokumentliste aus Events': ['Dokumentliste aus [A.plDat]', 'Document list from [a.pl]'],
  'Offene Punkte des Events': ['Offene Punkte [A.des]', 'Open points of the [a.sg]'],
  'Rechnungen für dieses Event': ['Rechnungen für [A.diesen]', 'Invoices for this [a.sg]'],
  'Rechnungssteller für dieses Event': [
    'Rechnungssteller für [A.diesen]',
    'Invoicing party for this [a.sg]'
  ],
  'Events nächste 7 Tage': ['[A.pl] nächste 7 Tage', '[a.Pl] next 7 days'],
  'Events diesen Monat': ['[A.pl] diesen Monat', '[a.Pl] this month'],
  'Archivierte Events': ['Archivierte [A.pl]', 'Archived [a.pl]'],
  'Event für die Platzhalter': ['[A.sg] für die Platzhalter', '[a.Sg] for the placeholders'],
  'Event-Verknüpfung (optional)': ['[A.compound]-Verknüpfung (optional)', '[a.Sg] link (optional)'],
  'Keine Event-Verknüpfung': ['Keine [A.compound]-Verknüpfung', 'No [a.sg] link'],
  'Auto (Event/Standard)': ['Auto ([A.sg]/Standard)', 'Auto ([a.sg]/default)'],
  'Ohne Event': ['Ohne [A.obl]', 'Without [a.sg]'],
  'Kein Event: dessen Platzhalter bleiben stehen.': [
    '[A.Kein]: Die Platzhalter bleiben stehen.',
    'No [a.sg]: the placeholders stay as they are.'
  ],
  'Bands und Kontakte verwalten.': [
    '[K.pl] und Kontakte verwalten.',
    'Manage [k.pl] and contacts.'
  ],
  'Shows, Tours und Deal Memos verwalten.': ['[A.pl] verwalten.', 'Manage [a.pl].'],
  'Alle Festivals und ihre Kapazitäten verwalten.': [
    'Alle [O.pl] verwalten.',
    'Manage all [o.pl].'
  ],
  'Alle Clubs, Hallen und ihre Kapazitäten verwalten.': [
    'Alle [O.pl] verwalten.',
    'Manage all [o.pl].'
  ],
  'Details ausfüllen, um eine neue Band anzulegen.': [
    'Details ausfüllen, um [K.einenNeuen] anzulegen.',
    'Fill in the details to create a new [k.sg].'
  ],

  // Actions and buttons
  'Neue Band anlegen': ['[K.Neuen] anlegen', 'Create new [k.sg]'],
  '+ Neue Band': ['+ [K.Neuer]', '+ New [k.sg]'],
  'Band bearbeiten': ['[K.obl] bearbeiten', 'Edit [k.sg]'],
  'Zurück zu den Bands': ['Zurück zu den [K.plDat]', 'Back to [k.pl]'],
  'Zurück zu den Events': ['Zurück zu den [A.plDat]', 'Back to [a.pl]'],
  'Zurück zu den Clubs': ['Zurück zu den [O.plDat]', 'Back to [o.pl]'],
  'Neuen Club / Festival anlegen': ['[O.Neuen] anlegen', 'Create new [o.sg]'],
  'Neues Event anlegen': ['[A.Neuen] anlegen', 'Create new [a.sg]'],
  'Event anlegen': ['[A.obl] anlegen', 'Create [a.sg]'],
  '+ Event anlegen': ['+ [A.obl] anlegen', '+ Create [a.sg]'],
  '+ Neues Event': ['+ [A.Neuer]', '+ New [a.sg]'],
  'Event duplizieren': ['[A.obl] duplizieren', 'Duplicate [a.sg]'],
  'Event öffnen': ['[A.obl] öffnen', 'Open [a.sg]'],
  'Event aus dieser Mail anlegen': [
    '[A.obl] aus dieser Mail anlegen',
    'Create [a.sg] from this mail'
  ],
  'Zur Band hinzufügen': ['[K.Beim] hinzufügen', 'Add to [k.sg]'],
  'Zu Club / Festival hinzufügen': ['[O.Zum] hinzufügen', 'Add to [o.sg]'],
  'Zu den Dokumenten des Events': ['Zu den Dokumenten [A.des]', "To the [a.sg]'s documents"],
  'Neues Datum mit Band, Deal und LoPro dieses Events': [
    'Neues Datum mit [K.sg], Konditionen und LoPro [A.dieses]',
    "New date with this [a.sg]'s [k.sg], terms and LoPro"
  ],
  'Absender als Kontakt vor Ort der Show eintragen': [
    'Absender als Kontakt vor Ort [A.des] eintragen',
    "Enter the sender as the [a.sg]'s on-site contact"
  ],

  // Toasts and confirmations
  'Event aktualisiert': ['[A.sg] aktualisiert', '[a.Sg] updated'],
  'Event "{{name}}" erstellt': ['[A.sg] "{{name}}" erstellt', '[a.Sg] "{{name}}" created'],
  'Event erstellt': ['[A.sg] erstellt', '[a.Sg] created'],
  'Event konnte nicht erstellt werden': [
    '[A.sg] konnte nicht erstellt werden',
    '[a.Sg] could not be created'
  ],
  'Event gelöscht': ['[A.sg] gelöscht', '[a.Sg] deleted'],
  'Event konnte nicht gelöscht werden': [
    '[A.sg] konnte nicht gelöscht werden',
    '[a.Sg] could not be deleted'
  ],
  'Event archiviert': ['[A.sg] archiviert', '[a.Sg] archived'],
  'Event konnte nicht archiviert werden': [
    '[A.sg] konnte nicht archiviert werden',
    '[a.Sg] could not be archived'
  ],
  'Events konnten nicht archiviert werden': [
    '[A.pl] konnten nicht archiviert werden',
    '[a.Pl] could not be archived'
  ],
  'Event wiederhergestellt': ['[A.sg] wiederhergestellt', '[a.Sg] restored'],
  'Event konnte nicht wiederhergestellt werden': [
    '[A.sg] konnte nicht wiederhergestellt werden',
    '[a.Sg] could not be restored'
  ],
  'Event „{{name}}“ löschen?': ['[A.sg] „{{name}}“ löschen?', 'Delete [a.sg] “{{name}}”?'],
  'Event „{{name}}“ archivieren?': ['[A.sg] „{{name}}“ archivieren?', 'Archive [a.sg] “{{name}}”?'],
  'Band "{{name}}" erstellt': ['[K.sg] "{{name}}" erstellt', '[k.Sg] "{{name}}" created'],
  'Band konnte nicht erstellt werden': [
    '[K.sg] konnte nicht erstellt werden',
    '[k.Sg] could not be created'
  ],
  'Club / Festival konnte nicht angelegt werden': [
    '[O.sg] konnte nicht angelegt werden',
    '[o.Sg] could not be created'
  ],
  'Zur Band hinzugefügt': ['[K.Beim] hinzugefügt', 'Added to [k.sg]'],
  'Zu Club / Festival hinzugefügt': ['[O.Zum] hinzugefügt', 'Added to [o.sg]'],
  'Entwurf für dieses Event angelegt': [
    'Entwurf für [A.diesen] angelegt',
    'Draft for this [a.sg] created'
  ],
  'Mail dem Event zugeordnet': ['Mail [A.dem] zugeordnet', 'Mail assigned to the [a.sg]'],
  'Mail konnte dem Event nicht zugeordnet werden': [
    'Mail konnte [A.dem] nicht zugeordnet werden',
    'Mail could not be assigned to the [a.sg]'
  ],
  'Event anlegen geht nicht: die Mail hat keine Message-ID': [
    '[A.obl] anlegen geht nicht: die Mail hat keine Message-ID',
    'Cannot create [a.a]: the mail has no Message-ID'
  ],
  'Bitte eine Empfänger-Band auswählen': [
    'Bitte [K.einen] als Empfänger auswählen',
    'Please choose [k.a] as recipient'
  ],
  'Das Event wird gerade bearbeitet. Ungespeicherte Änderungen gehen verloren.': [
    '[A.Der] wird gerade bearbeitet. Ungespeicherte Änderungen gehen verloren.',
    'The [a.sg] is being edited. Unsaved changes will be lost.'
  ],
  'Das Event verschwindet aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und es lässt sich jederzeit wiederherstellen.':
    [
      '[A.Der] verschwindet aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und [A.er] lässt sich jederzeit wiederherstellen.',
      'The [a.sg] disappears from the lists and the calendar. Invoices, documents and follow-ups are kept, and it can be restored at any time.'
    ],
  'Die Events verschwinden aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und sie lassen sich jederzeit wiederherstellen.':
    [
      'Die [A.pl] verschwinden aus den Listen und dem Kalender. Rechnungen, Dokumente und Wiedervorlagen bleiben erhalten, und sie lassen sich jederzeit wiederherstellen.',
      'The [a.pl] disappear from the lists and the calendar. Invoices, documents and follow-ups are kept, and they can be restored at any time.'
    ],
  'Archivierte Events sind aus den Listen und dem Kalender verschwunden. Rechnungen, Dokumente und Wiedervorlagen sind erhalten.':
    [
      'Archivierte [A.pl] sind aus den Listen und dem Kalender verschwunden. Rechnungen, Dokumente und Wiedervorlagen sind erhalten.',
      'Archived [a.pl] have disappeared from the lists and the calendar. Invoices, documents and follow-ups are kept.'
    ],
  'Der Status jedes ausgewählten Events wird geändert.': [
    'Der Status aller ausgewählten [A.pl] wird geändert.',
    'The status of each selected [a.sg] is changed.'
  ],

  // Forms and hints
  'Zusätzliche Anmerkungen zu diesem Event…': [
    'Zusätzliche Anmerkungen zu [A.diesem]…',
    'Additional notes on this [a.sg]…'
  ],
  'Zusätzliche vertragliche Vereinbarungen für dieses Event…': [
    'Zusätzliche vertragliche Vereinbarungen für [A.diesen]…',
    'Additional contractual agreements for this [a.sg]…'
  ],
  'Die finanzielle Aufteilung oder Gagenvereinbarung für diese Show.': [
    '[W.absprachenHinweis]',
    '[w.agreementsHint]'
  ],
  'Die finanzielle Aufteilung oder Vergütungsvereinbarung für diese Show (optional).': [
    '[W.absprachenHinweis]',
    '[w.agreementsHint]'
  ],
  // Words of a unit and of the agreed terms (W: per edition, see NOUNS)
  Kapazität: ['[W.kapazitaet]', '[w.capacity]'],
  'Kapazität: {{formatCapacity}}': [
    '[W.kapazitaet]: {{formatCapacity}}',
    '[w.capacity]: {{formatCapacity}}'
  ],
  '{{formatCapacity}} Personen': [
    '{{formatCapacity}} [W.personen]',
    '{{formatCapacity}} [w.people]'
  ],
  Veranstalter: ['[W.betreiber]', '[w.operator]'],
  Deal: ['[W.konditionen]', '[w.terms]'],
  Konditionen: ['[W.absprachen]', '[w.agreements]'],
  'Deal-Bedingungen': ['[W.absprachen]', '[w.agreements]'],
  'Keine Konditionen hinterlegt': ['[W.keineAbsprachen]', '[w.noAgreements]'],
  'z. B. 70/30, Pauschale 2.000 €, Garantie 1.500 € + 80 %…': [
    '[W.absprachenBeispiel]',
    '[w.agreementsExample]'
  ],
  'Welche Printmaterialien müssen für diese Show bereitgestellt werden?': [
    'Welche Printmaterialien müssen für [A.diesen] bereitgestellt werden?',
    'Which print materials need to be provided for this [a.sg]?'
  ],
  // Money of a job without a concert contract (contract module hidden)
  'Deal & Vertrag': ['Preis', 'Price'],
  'Vertrag (Gage)': ['Preis und Vorkasse', 'Price and prepayment'],
  'Garantiezahlung (netto, €)': ['Preis (netto, €)', 'Price (net, €)'],
  'Garantiezahlung (netto)': ['Preis (netto)', 'Price (net)'],
  'MwSt.-Satz der Gage': ['MwSt.-Satz', 'VAT rate'],
  'Fällig am (leer = bei Vertragsabschluss)': ['Fällig am', 'Due on'],
  'Mit einer Vorkasse erhält der Vertrag den Abschnitt „Vorkasse“ nach der Abrechnung; ohne entfällt er und die folgenden Punkte rücken auf. Zeilen ohne Betrag werden nicht gespeichert.':
    ['Zeilen ohne Betrag werden nicht gespeichert.', 'Rows without an amount are not saved.'],
  'Erscheint im Auftrittsvertrag als vereinbarte Gage': [
    'Der vereinbarte Preis',
    'The agreed price'
  ],
  '{{bandManagementName}} (Management der Band)': [
    '{{bandManagementName}} (Vertretung [K.des])',
    "{{bandManagementName}} ([k.sg]'s representative)"
  ],
  'Vertritt die Band in diesem Vertrag (Briefkopf, „vertreten durch“, Unterschrift VP1). Nur setzen, wenn es vom Management der Band abweicht.':
    [
      'Vertritt [K.den] bei [A.diesem]. Nur setzen, wenn es von der Vertretung [K.des] abweicht.',
      "Represents the [k.sg] for this [a.sg]. Only set it if it differs from the [k.sg]'s representative."
    ],
  'Vertritt die Band in Auftrittsverträgen (Briefkopf, „vertreten durch“, Unterschrift VP1). Einzelne Events können das überschreiben.':
    [
      'Vertritt [K.den]. Einzelne [A.pl] können das überschreiben.',
      'Represents the [k.sg]. Single [a.pl] can override it.'
    ],
  'Erscheint über der Unterschriftszeile der Band im Auftrittsvertrag.': [
    'Erscheint über der Unterschriftszeile [K.des].',
    "Appears above the [k.sg]'s signature line."
  ],
  'Band, Deal, LoPro, Preise und Notizen sind übernommen. Datum und Club / Festival bitte neu wählen.':
    [
      '[K.sg], Konditionen, LoPro und Notizen sind übernommen. Datum und [O.obl] bitte neu wählen.',
      '[k.Sg], terms, LoPro and notes are taken over. Please choose the date and [o.sg] again.'
    ],
  'Der LoPro (Local Promoter) ist die Person und/oder Firma, die vor Ort für die Show verantwortlich ist.':
    [
      'Der LoPro ist die Person und/oder Firma, die vor Ort für [A.den] verantwortlich ist.',
      'The LoPro is the person and/or company responsible for the [a.sg] on site.'
    ],
  'Wer am Showtag im Club ansprechbar ist – nicht der Veranstalter.': [
    'Wer vor Ort ansprechbar ist.',
    'Who can be reached on site.'
  ],
  'Letzte Show im Club:': ['Zuletzt bei [O.diesem]:', 'Last time at this [o.sg]:'],
  'Die abgerechneten Tickets stehen jetzt auch als Verkaufsmeldung beim Event.': [
    'Die abgerechneten Tickets stehen jetzt auch als Verkaufsmeldung [A.beim].',
    'The tickets settled now also show as a sales report on the [a.sg].'
  ],
  'Die Band hat keinen Managementvertrag. Die Beteiligung wird aus dem Vertrag berechnet (Bands › Managementvertrag).':
    [
      '[K.Der] hat keinen Vertretungsvertrag. Die Beteiligung wird aus dem Vertrag berechnet.',
      'The [k.sg] has no representation contract. The share is calculated from the contract.'
    ],
  'Aus der E-Mail vorausgefüllt – bitte prüfen. Die Mail wird dem Event zugeordnet.': [
    'Aus der E-Mail vorausgefüllt – bitte prüfen. Die Mail wird [A.dem] zugeordnet.',
    'Prefilled from the email – please check. The mail will be assigned to the [a.sg].'
  ],
  'weitere Mitglieder der Band darüber': [
    'weitere Ansprechpartner [K.des] darüber',
    'further contacts of the [k.sg] above'
  ],
  'Eine CSV-Liste mit Clubs, Festivals, Bands, Firmen oder Personen übernehmen.': [
    'Eine CSV-Liste mit [O.plDat], [K.plDat], Firmen oder Personen übernehmen.',
    'Take over a CSV list of [o.pl], [k.pl], companies or people.'
  ],
  ', verwaltet im Dokumente-Tab der Band.': [
    ', verwaltet im Dokumente-Tab [K.des].',
    ", managed in the [k.sg]'s Documents tab."
  ],
  'Zugeordnete Dateien und Dateien der Events, an denen dieser Eintrag beteiligt ist. Sie liegen dort, wo sie abgelegt wurden (Spalte „Quelle“).':
    [
      'Zugeordnete Dateien und Dateien der [A.pl], an denen dieser Eintrag beteiligt ist. Sie liegen dort, wo sie abgelegt wurden (Spalte „Quelle“).',
      'Assigned files and files of the [a.pl] this entry takes part in. They stay where they were filed (column “Source”).'
    ],
  'Die Datei bleibt, wo sie liegt. Zugeordnete Firmen, Personen, Clubs, Festivals, Bands und Events zeigen sie unter „Verträge & Dokumente“.':
    [
      'Die Datei bleibt, wo sie liegt. Zugeordnete Firmen, Personen, [O.pl], [K.pl] und [A.pl] zeigen sie unter „Verträge & Dokumente“.',
      'The file stays where it is. Assigned companies, people, [o.pl], [k.pl] and [a.pl] show it under “Contracts & documents”.'
    ],
  'Es gibt eine Firma mit dem Namen dieses Eintrags. Ist das die Firma des Clubs? Verknüpft stehen ihre Ansprechpartner und Angaben auch hier.':
    [
      'Es gibt eine Firma mit dem Namen dieses Eintrags. Ist das die Firma [O.des]? Verknüpft stehen ihre Ansprechpartner und Angaben auch hier.',
      "There is a company with this entry's name. Is it the [o.sg]'s company? Once linked, its contacts and details show here too."
    ],
  'Tag anklicken, um seine Events, Termine und Wiedervorlagen zu sehen oder dort etwas Neues anzulegen (Doppelklick legt direkt ein Event an).':
    [
      'Tag anklicken, um seine [A.pl], Termine und Wiedervorlagen zu sehen oder dort etwas Neues anzulegen (Doppelklick legt direkt [A.einen] an).',
      'Click a day to see its [a.pl], appointments and follow-ups or to add something new there (double-click creates [a.a] directly).'
    ],
  'Nur Events der Auswahl. Termine, Wiedervorlagen und abonnierte Kalender gehören zu keiner Band und keiner Tour – unter „Kalender“ lassen sie sich dazuwählen.':
    [
      'Nur [A.pl] der Auswahl. Termine, Wiedervorlagen und abonnierte Kalender gehören zu [K.keinem] und keinem Projekt – unter „Kalender“ lassen sie sich dazuwählen.',
      'Only [a.pl] of the selection. Appointments, follow-ups and subscribed calendars belong to no [k.sg] or project – add them under “Calendars”.'
    ],

  // Settings
  '{{events}} Events': ['{{events}} [A.pl]', '{{events}} [a.pl]'],
  'Alle Events als Kalender-Datei (.ics), die Bookingium bei jeder Änderung neu schreibt.': [
    'Alle [A.pl] als Kalender-Datei (.ics), die Bookingium bei jeder Änderung neu schreibt.',
    'All [a.pl] as a calendar file (.ics), which Bookingium rewrites on every change.'
  ],
  'Zuletzt geschrieben {{value}} · {{events}} Events{{value2}}{{value3}}': [
    'Zuletzt geschrieben {{value}} · {{events}} [A.pl]{{value2}}{{value3}}',
    'Last written {{value}} · {{events}} [a.pl]{{value2}}{{value3}}'
  ],
  'Wird beim nächsten Ändern eines Events geschrieben.': [
    'Wird beim nächsten Ändern [A.eines] geschrieben.',
    'Will be written the next time [a.a] changes.'
  ],
  'Stellt Rechnungen aus und vertritt Bands ohne eigenes Management in Verträgen. Ihre Daten, das Logo und die Bankverbindung stehen auf jeder Rechnung.':
    [
      'Stellt Rechnungen aus. Ihre Daten, das Logo und die Bankverbindung stehen auf jeder Rechnung.',
      'Issues invoices. Its details, logo and bank details appear on every invoice.'
    ],
  'Hotel spätestens (Tage vor der Show)': [
    'Hotel spätestens (Tage vor [A.dem])',
    'Hotel at the latest (days before the [a.sg])'
  ],
  'Eine bestätigte Show, die näher liegt und noch kein Hotel hat, steht unter „Offene Punkte“ auf dem Dashboard.':
    [
      'Bestätigte [A.pl], die näher liegen und noch kein Hotel haben, stehen unter „Offene Punkte“ auf dem Dashboard.',
      'Confirmed [a.pl] that are closer and have no hotel yet appear under “Open points” on the dashboard.'
    ],
  'Einträge mit gleichem Namen (bei Firmen ohne Rechtsform, also „Beispiel GmbH“ = „Beispiel“). Zusammenführen übernimmt Events, Rechnungen, Kontakte und Dokumente in einen Eintrag.':
    [
      'Einträge mit gleichem Namen (bei Firmen ohne Rechtsform, also „Beispiel GmbH“ = „Beispiel“). Zusammenführen übernimmt [A.pl], Rechnungen, Kontakte und Dokumente in einen Eintrag.',
      'Entries with the same name (for companies without the legal form, so “Example Ltd” = “Example”). Merging moves [a.pl], invoices, contacts and documents into one entry.'
    ],
  'Jeder Mitarbeiter bekommt einen eigenen Abgleich-Ordner, den dieser Computer nur mit freigegebenen Daten füllt: die für ihn freigegebenen Kontakte, die Events freigegebener Bands mit Club, Veranstalter und Hotel, und was einzeln freigegeben ist. Was er anlegt oder ändert, kommt in die Datenbank der Firma. Rechnungen legt er nur als Entwurf an, löschen kann er nur Eigenes.':
    [
      'Jeder Mitarbeiter bekommt einen eigenen Abgleich-Ordner, den dieser Computer nur mit freigegebenen Daten füllt: die für ihn freigegebenen Kontakte, die [A.pl] freigegebener [K.pl] samt [O.sg], und was einzeln freigegeben ist. Was er anlegt oder ändert, kommt in die Datenbank der Firma. Rechnungen legt er nur als Entwurf an, löschen kann er nur Eigenes.',
      "Each staff member gets a sync folder of their own, which this computer fills with shared data only: the contacts shared with them, the [a.pl] of shared [k.pl] with their [o.sg], and whatever is shared individually. What they create or change goes into the company's database. They create invoices as drafts only and can only delete their own entries."
    ],
  'Das Postfach in Bookingium: E-Mails lesen, durchsuchen, Personen, Events und Rechnungen zuordnen und senden.':
    [
      'Das Postfach in Bookingium: E-Mails lesen, durchsuchen, Personen, [A.pl] und Rechnungen zuordnen und senden.',
      'The mailbox in Bookingium: read and search emails, assign them to people, [a.pl] and invoices, and send.'
    ],
  'z. B. Anfragen Festival': ['z. B. Anfragen [O.sg]', 'e.g. [o.Sg] requests'],
  'Neue E-Mails im Posteingang automatisch verschieben, markieren oder einer Person, Firma, Band, einem Club oder Event zuordnen. Die Regeln eines Kontos laufen nach jedem Abruf in ihrer Reihenfolge; verschoben wird nach der ersten passenden Regel mit Ordner.':
    [
      'Neue E-Mails im Posteingang automatisch verschieben, markieren oder einer Person, Firma, [K.einem], [O.einem] oder [A.einem] zuordnen. Die Regeln eines Kontos laufen nach jedem Abruf in ihrer Reihenfolge; verschoben wird nach der ersten passenden Regel mit Ordner.',
      "Automatically move or flag new emails in the inbox, or assign them to a person, company, [k.sg], [o.sg] or [a.sg]. An account's rules run after every fetch in their order; mail is moved by the first matching rule with a folder."
    ],
  '. Die Werte kommen aus dem Event, das Sie beim Einfügen wählen; ohne Event bleiben dessen Platzhalter stehen.':
    [
      '. Die Werte kommen aus der Auswahl beim Einfügen ([A.sg]); ohne Auswahl bleiben die Platzhalter stehen.',
      '. The values come from the [a.sg] you choose when inserting; without one, the placeholders stay as they are.'
    ],
  'Etwa Bestätigungen oder Absagen. Beim Schreiben fügt „Vorlage einfügen“ sie ein, mit den Daten eines Events in den Platzhaltern.':
    [
      'Etwa Bestätigungen oder Absagen. Beim Schreiben fügt „Vorlage einfügen“ sie ein, mit den Daten [A.eines] in den Platzhaltern.',
      "For instance confirmations or cancellations. While writing, “Insert template” inserts them, with [a.a]'s data in the placeholders."
    ],
  'Dabei: {{others}}. Die Daten dieses Computers werden mit denen der anderen zusammengeführt; Einträge, die es auf beiden gibt (gleiche Band, Person, Firma, gleiches Event, gleiche Rechnungsnummer …), werden erkannt und nur einmal übernommen. Der aktuelle Stand wird vorher gesichert. Bookingium startet dazu neu.':
    [
      'Dabei: {{others}}. Die Daten dieses Computers werden mit denen der anderen zusammengeführt; Einträge, die es auf beiden gibt (gleiche Namen bei [K.plDat], Personen, Firmen und [A.plDat], gleiche Rechnungsnummer …), werden erkannt und nur einmal übernommen. Der aktuelle Stand wird vorher gesichert. Bookingium startet dazu neu.',
      "Taking part: {{others}}. This computer's data is merged with the others'; entries that exist on both (same [k.sg], person, company, [a.sg], invoice number …) are recognised and taken over only once. The current state is backed up first. Bookingium restarts for this."
    ],
  'Standard: wie die Band': ['Standard: wie [K.der]', 'Default: like the [k.sg]'],
  'Standard: wie das Event': ['Standard: wie [A.der]', 'Default: like the [a.sg]'],
  'Freigegeben, mit Events und Booking': ['Freigegeben, mit [A.plDat]', 'Shared, with [a.pl]'],

  // Dashboard, open items, tips
  'Show am {{formatShortDate}} vorbei, Rechnung liegt noch als Entwurf vor': [
    '[A.sg] am {{formatShortDate}} vorbei, Rechnung liegt noch als Entwurf vor',
    '[a.Sg] on {{formatShortDate}} is over, invoice is still a draft'
  ],
  'Show am {{formatShortDate}} vorbei, noch keine Rechnung gestellt': [
    '[A.sg] am {{formatShortDate}} vorbei, noch keine Rechnung gestellt',
    '[a.Sg] on {{formatShortDate}} is over, no invoice issued yet'
  ],
  'Show am {{formatShortDate}}, noch kein Hotel eingetragen': [
    '[A.sg] am {{formatShortDate}}, noch kein Hotel eingetragen',
    '[a.Sg] on {{formatShortDate}}, no hotel entered yet'
  ],
  'Show am {{formatShortDate}}: Advancing {{value}}angeschrieben, noch keine Antwort': [
    '[A.sg] am {{formatShortDate}}: Vorbereitung {{value}}angeschrieben, noch keine Antwort',
    '[a.Sg] on {{formatShortDate}}: preparation {{value}}contacted, no reply yet'
  ],
  'Show am {{formatShortDate}}: Advancing im Austausch, noch nicht abgeschlossen': [
    '[A.sg] am {{formatShortDate}}: Vorbereitung im Austausch, noch nicht abgeschlossen',
    '[a.Sg] on {{formatShortDate}}: preparation in progress, not completed yet'
  ],
  'Show am {{formatShortDate}}: Advancing noch nicht begonnen': [
    '[A.sg] am {{formatShortDate}}: Vorbereitung noch nicht begonnen',
    '[a.Sg] on {{formatShortDate}}: preparation not started yet'
  ],
  'Show am {{formatShortDate}}: letzte Ticketmeldung vom {{formatShortDate2}}': [
    '[A.sg] am {{formatShortDate}}: letzte Ticketmeldung vom {{formatShortDate2}}',
    '[a.Sg] on {{formatShortDate}}: last ticket report of {{formatShortDate2}}'
  ],
  'Show am {{formatShortDate}}: noch keine Ticketmeldung': [
    '[A.sg] am {{formatShortDate}}: noch keine Ticketmeldung',
    '[a.Sg] on {{formatShortDate}}: no ticket report yet'
  ],
  'Die Punkte verschwinden aus den offenen Punkten. Auf der Seite des Events lässt sich jeder Haken wieder entfernen, z. B. wenn doch noch eine Abrechnung kommt.':
    [
      'Die Punkte verschwinden aus den offenen Punkten. Auf der Seite [A.des] lässt sich jeder Haken wieder entfernen, z. B. wenn doch noch eine Abrechnung kommt.',
      'The points leave the open points. Each tick can be removed again on the [a.sg] page, e.g. if a settlement still comes in.'
    ],
  'Nichts offen: alle Verträge zurück, keine Vorkasse fällig, jede vergangene Show abgerechnet, jede Show der nächsten Wochen mit Hotel und keine Wiedervorlage fällig.':
    [
      'Nichts offen: alle Verträge zurück, keine Vorkasse fällig, alle vergangenen [A.pl] abgerechnet und keine Wiedervorlage fällig.',
      'Nothing open: all contracts returned, no advance payment due, every past [a.sg] settled and no follow-up due.'
    ],
  'Der Stand der Show auf einen Blick': [
    'Der Stand [A.des] auf einen Blick',
    "The [a.sg]'s status at a glance"
  ],
  // Advancing and tickets are music only; the fee is the price
  'Die Kacheln oben zeigen Gage, Vertrag, Rechnung, Advancing und Tickets. Ein Klick führt zum Bereich, wo man es ändert. „Bearbeiten“ schaltet alle Bereiche zugleich in den Bearbeitungsmodus, „Alles speichern“ sichert sie gemeinsam.':
    [
      'Die Kacheln oben zeigen Preis, Vertrag und Rechnung. Ein Klick führt zum Bereich, wo man es ändert. „Bearbeiten“ schaltet alle Bereiche zugleich in den Bearbeitungsmodus, „Alles speichern“ sichert sie gemeinsam.',
      'The tiles at the top show price, contract and invoice. A click leads to the section where you change it. “Edit” switches all sections into edit mode at once, “Save all” saves them together.'
    ],
  Gage: ['Preis', 'Price'],
  // The guest pages of the rental edition, the customer pages of the general one
  Gäste: ['[K.pl]', '[k.Pl]'],
  Gast: ['[K.sg]', '[k.Sg]'],
  Buchungen: ['[A.pl]', '[a.Pl]'],
  '1 Gast': ['1 [K.sg]', '1 [k.sg]'],
  '{{count}} Gäste': ['{{count}} [K.pl]', '{{count}} [k.pl]'],
  'Alle Gäste': ['Alle [K.pl]', 'All [k.pl]'],
  'Alle Gäste mit Kontakt und Aufenthalten.': ['[W.listeHinweis]', '[w.listHint]'],
  '+ Neuer Gast': ['+ [K.Neuer]', '+ New [k.sg]'],
  'Neuer Gast': ['[K.Neuer]', 'New [k.sg]'],
  'Gast anlegen': ['[K.sg] anlegen', 'Add [k.sg]'],
  'Gast „{{name}}“ angelegt': ['[K.sg] „{{name}}“ angelegt', '[k.Sg] “{{name}}” added'],
  'Gast konnte nicht angelegt werden': [
    '[K.sg] konnte nicht angelegt werden',
    '[k.Sg] could not be added'
  ],
  'Gast gespeichert': ['[K.sg] gespeichert', '[k.Sg] saved'],
  'Gast konnte nicht gespeichert werden': [
    '[K.sg] konnte nicht gespeichert werden',
    '[k.Sg] could not be saved'
  ],
  'Gast gelöscht': ['[K.sg] gelöscht', '[k.Sg] deleted'],
  'Gast konnte nicht gelöscht werden': [
    '[K.sg] konnte nicht gelöscht werden',
    '[k.Sg] could not be deleted'
  ],
  'Gast nicht gefunden.': ['[K.sg] nicht gefunden.', '[k.Sg] not found.'],
  'Gast wird geladen…': ['[K.sg] wird geladen…', 'Loading [k.sg]…'],
  'Gast „{{name}}“ löschen?': ['[K.sg] „{{name}}“ löschen?', 'Delete [k.sg] “{{name}}”?'],
  'Gäste suchen': ['[K.pl] suchen', 'Search [k.pl]'],
  'Kein Gast passt zur Suche.': ['[K.Kein] passt zur Suche.', 'No [k.sg] matches the search.'],
  'Zu allen Gästen': ['Zu allen [K.plDat]', 'To all [k.pl]'],
  'Zuletzt da': ['[W.zuletzt]', '[w.last]'],
  Aufenthalte: ['[W.aufenthalte]', '[w.stays]'],
  'Noch keine Buchung.': ['Noch [A.kein].', 'No [a.sg] yet.'],
  'Neue Buchung für diesen Gast': ['[A.Neuer] für [K.diesen]', 'New [a.sg] for this [k.sg]'],
  'Ein Gast mit Buchungen kann nicht gelöscht werden.': [
    '[K.Ein] mit [A.plDat] kann nicht gelöscht werden.',
    'A [k.sg] with [a.pl] cannot be deleted.'
  ],
  'Noch keine Gäste. Gäste entstehen auch direkt beim Eintragen einer Buchung.': [
    'Noch keine [K.pl]. [K.pl] entstehen auch direkt beim Eintragen [A.eines].',
    'No [k.pl] yet. [k.Pl] are also added right when entering [a.a].'
  ],
  'Bitte den Namen des Gastes eintragen.': [
    'Bitte den Namen [K.des] eintragen.',
    "Please enter the [k.sg]'s name."
  ],
  'z. B. Familie Muster oder Anna Muster': ['[W.namensBeispiel]', '[w.nameExample]'],
  'z. B. Stammgast, mag die Wohnung im Erdgeschoss': ['[W.notizBeispiel]', '[w.noteExample]'],
  'Zu {{recordName}}. Erscheint am Fälligkeitstag auf dem Dashboard.': [
    'Zu {{recordName}}. Erscheint am Fälligkeitstag auf [W.start].',
    'For {{recordName}}. Appears on [w.start] on the due date.'
  ],
  'Allgemein, ohne Datensatz. Erscheint am Fälligkeitstag auf dem Dashboard.': [
    'Allgemein, ohne Datensatz. Erscheint am Fälligkeitstag auf [W.start].',
    'General, without a record. Appears on [w.start] on the due date.'
  ],
  '„Wiedervorlage“ legt eine Erinnerung zu diesem Eintrag an, sie erscheint am Tag auf dem Dashboard. Ist ein Eintrag doppelt angelegt, führt „…“ › „Zusammenführen“ beide zusammen, mit allen Events, Rechnungen und Dokumenten.':
    [
      '„Wiedervorlage“ legt eine Erinnerung zu diesem Eintrag an, sie erscheint am Tag auf [W.start]. Ist ein Eintrag doppelt angelegt, führt „…“ › „Zusammenführen“ beide zusammen, mit allen [A.plDat], Rechnungen und Dokumenten.',
      '“Follow-up” creates a reminder for this entry; it appears on [w.start] on the day. If an entry exists twice, “…” › “Merge” combines both, with all [a.pl], invoices and documents.'
    ],

  // The tour field of a job is its project; the tours page itself is music only
  Tour: ['Projekt', 'Project'],
  'Touren anzeigen': ['Projekte anzeigen', 'Show projects'],
  'Alle Touren': ['Alle Projekte', 'All projects'],
  'Tour suchen…': ['Projekt suchen…', 'Search projects…'],
  'Noch keine Tour bei einem Event eingetragen.': [
    'Noch kein Projekt bei [A.einem] eingetragen.',
    'No [a.sg] names a project yet.'
  ],
  'Keiner Tour zugeordnet': ['Keinem Projekt zugeordnet', 'Not assigned to a project'],
  'Firma und Management': ['Firma', 'Company'],
  'Deal-Details': ['Details', 'Details'],

  // Import menu
  'Importieren: Tourdaten, Agenturbuchungen, Listen': ['Importieren: Listen', 'Import: lists'],

  // Sperrtermine and the double-booking warning (main app 1.13)
  'Band ist an diesen Tagen nicht verfügbar': [
    '[K.Der] ist an diesen Tagen nicht verfügbar',
    '[k.Sg] is not available on these days'
  ],
  'Sperrtermin: Wer an einem dieser Tage ein Event für die Band anlegt, bekommt eine Warnung.': [
    'Sperrtermin: Wer an einem dieser Tage [A.einen] für [K.den] anlegt, bekommt eine Warnung.',
    'Blocked dates: creating [a.a] for [k.the] on one of these days shows a warning.'
  ],
  'Die Band hat an diesem Tag schon:': [
    '[K.Der] hat an diesem Tag schon:',
    '[k.The] is already booked that day:'
  ],
  'Sperrtermin der Band:': ['Sperrtermin [K.des]:', "[k.Sg]'s blocked date:"],
  'Kein Management (Firma der Band)': [
    'Keine Vertretung (Firma [K.des])',
    "No representative ([k.sg]'s company)"
  ],
  'Die Daten selbst liegen weiterhin vollständig auf diesem Computer. Einzelne Einträge (Events, Verträge, Abrechnungen, Dokumente) lassen sich auf ihrer Seite über das Mitarbeiter-Symbol freigeben oder verbergen.':
    [
      'Die Daten selbst liegen weiterhin vollständig auf diesem Computer. Einzelne Einträge ([A.pl], Rechnungen, Dokumente) lassen sich auf ihrer Seite über das Mitarbeiter-Symbol freigeben oder verbergen.',
      'The data itself is still entirely on this computer. Individual records ([a.pl], invoices, documents) can be shared or hidden on their page with the staff icon.'
    ],

  // Auswertung (main app 1.13)
  // Auswertung around payments (main app 1.16)
  'Shows & Gagen': ['[A.pl] & Umsatz', '[a.Pl] & revenue'],
  'Ø {{fee}} pro Show': ['Ø {{fee}} pro [A.sg]', 'Ø {{fee}} per [a.sg]'],
  'Je Band': ['Je [K.sg]', 'Per [k.sg]'],
  // Verteiler source of the editions (contactList.schema.ts)
  'Gäste und Kunden': ['[K.pl]', '[k.Pl]'],
  // Bank statements (main app 1.15): a bank „Buchung“ is a Kontoumsatz, not a job or a stay
  'Buchungen filtern…': ['Umsätze filtern…', 'Filter transactions…'],
  'Buchung konnte nicht geändert werden': [
    'Umsatz konnte nicht geändert werden',
    'Could not change the transaction'
  ],
  'Buchung konnte nicht zugeordnet werden': [
    'Umsatz konnte nicht zugeordnet werden',
    'Could not match the transaction'
  ],
  '{{added}} neue Buchungen, {{skipped}} schon vorhanden': [
    '{{added}} neue Umsätze, {{skipped}} schon vorhanden',
    '{{added}} new transactions, {{skipped}} already there'
  ],
  '{{count}} Buchungen zugeordnet': [
    '{{count}} Umsätze zugeordnet',
    '{{count}} transactions matched'
  ],
  'Eventbezogene oder eigenständige Rechnungen mit bearbeitbarem Status und Positionen erstellen.':
    [
      'Rechnungen zu [A.einem] oder eigenständig erstellen, mit bearbeitbarem Status und Positionen.',
      'Create invoices for [a.a] or standalone, with editable status and line items.'
    ],
  'Show im Ausland am {{formatShortDate}}: Papiere (A1, Visum, Carnet …) noch offen': [
    '[A.Sg] im Ausland am {{formatShortDate}}: A1-Bescheinigung noch offen',
    '[a.Sg] abroad on {{formatShortDate}}: A1 certificate still open'
  ],
  'MwSt.-Satz der Gage (%)': ['MwSt.-Satz (%)', 'VAT rate (%)'],
  'z. B. Telefonat mit dem Veranstalter': [
    'z. B. Telefonat mit [K.dem]',
    'e.g. phone call with [k.the]'
  ],
  'Bis wann der Veranstalter den Termin hält. Drei Tage vorher steht die Option unter „Offene Punkte“.':
    [
      'Bis wann der Termin vorgemerkt bleibt. Drei Tage vorher steht die Option unter „Offene Punkte“.',
      'Until when the date stays reserved. Three days before, the option shows under “Open items”.'
    ],
  'Gagen (netto)': ['Umsatz (netto)', 'Revenue (net)'],
  'Gagen pro Monat (netto)': ['Umsatz pro Monat (netto)', 'Revenue per month (net)'],
  // Company kind and Verteiler source (main app 1.14.5)
  'Corporate/Galas': ['Firmenkunden', 'Business clients'],
  'Shows, Gagen und Rechnungen eines Jahres je Band': [
    '[A.pl], Umsatz und Rechnungen eines Jahres je [K.sg]',
    '[a.Pl], revenue and invoices of a year per [k.sg]'
  ],
  'Shows, Gagen und Rechnungen eines Jahres, je Band und Monat. Abgesagte Shows zählen nicht, Beträge netto in Euro.':
    [
      '[A.pl], Umsatz und Rechnungen eines Jahres, je [K.sg] und Monat. Stornierte [A.pl] zählen nicht, Beträge netto in Euro.',
      '[a.Pl], revenue and invoices of a year, per [k.sg] and month. Cancelled [a.pl] do not count; amounts are net in euros.'
    ],
  '{{month}}: {{fees}} aus {{count}} Shows': [
    '{{month}}: {{fees}} aus {{count}} [A.pl]',
    '{{month}}: {{fees}} from {{count}} [a.pl]'
  ],
  Shows: ['[A.pl]', '[a.Pl]'],
  'Ohne Band': ['Ohne [K.sg]', 'Without [k.sg]'],
  'In diesem Jahr gibt es noch keine Shows und Rechnungen.': [
    'In diesem Jahr gibt es noch keine [A.pl] und Rechnungen.',
    'No [a.pl] or invoices in this year yet.'
  ]
}

/**
 * Strings that name a music word but read right in every edition, or belong to a part of the
 * app the editions hide from inside a shared component (tours, agency bookings, the booking
 * archive, show folders, the map). The guard test accepts them without an entry.
 */
export const KEPT_AS_IS: ReadonlySet<string> = new Set([
  // Eigene Events (module production): hidden in
  // the general and rental editions
  'Eigenes Event',
  'Eigene Events',
  'Festivals und Konzerte, die ihr selbst veranstaltet',
  'Ihr veranstaltet selbst: Die Rechnung des Acts kommt zu euch, „Rechnung“ und „Gage bezahlt“ hakt ihr im Event unter „Acts & Advancing“ ab. Tickets meldet ihr dort einmal fürs ganze Event.',
  'Gage & Tickets',
  // Reads a concert contract: shown only with the contract module (DocumentTable)
  'Vertrag einlesen: Veranstalter, Ansprechpartner und Deal übernehmen',
  // The rental edition's channel names (Booking.com) - no music noun
  'Provision Booking.com / Airbnb (%)',
  '{{percent}} % bei Booking.com und Airbnb',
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
  'Festival / Club',
  // Foreign artist withholding tax (§50a): shown only with the contract module
  'Der Veranstalter behält {{tax}} Steuer und {{solidarity}} Soli ein ({{rate}} % der Gage) und führt sie ans Bundeszentralamt für Steuern ab. An die Band gehen {{payout}}, außer es liegt eine Freistellungsbescheinigung vor.',
  'Bis 250 € Gage pro Show wird nichts einbehalten.',
  'Der Veranstalter behält dann Steuer von der Gage ein. Die Show zeigt den Betrag unter „Geld“.',
  // The bands-by-day Belegungsplan (module availability): its search entry and tip
  'Welche Band wann gebucht, angefragt oder verhindert ist',
  'Ein rot umrandeter Tag ist doppelt belegt: neben einer bestätigten Show oder einem Sperrtermin steht noch etwas. Sperrtermine legt man als Termin an der Band an („Band ist an diesen Tagen nicht verfügbar“).'
])

// Filled once per edition, language and string: t() runs on every render
const cache = new Map<string, string>()

/** The current edition's text for a German source string, or undefined to use the usual one */
export function editionText(language: Language, german: string): string | undefined {
  const edition = currentEdition()
  if (edition === 'music') return undefined
  const entry = TEMPLATES[german]
  if (!entry) return undefined
  const key = `${edition}\u0000${language}\u0000${german}`
  let text = cache.get(key)
  if (text === undefined) {
    const nouns = NOUNS[edition]
    text = language === 'en' ? fill(entry[1], nouns.en) : fill(entry[0], nouns.de)
    cache.set(key, text)
  }
  return text
}
