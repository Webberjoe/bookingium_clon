// The domain nouns the UI names, in one place (#105). German only, no i18n.
// What derives from here: labels that are just the noun (ROUTES titles, quick
// create, kind labels, export/import labels, CSV headers) and components that
// render one of several nouns (a club or a festival list: VENUE_KIND_TERMS).
// The nouns depend on the edition (edition/edition.ts, Branchenprofil), so a
// sentence that names a business object takes the noun from here too; other text
// stays a plain German literal, so it can be found by searching. AVOIDED_WORDS keeps competing words out (tests/terms_guard.test.ts).
// Pure module: main imports it directly, the renderer by relative path like
// the schemas.

import { currentEdition, isModuleShown, type EditionId } from '../edition/edition'

export type Gender = 'm' | 'f' | 'n'

type NounSpec = {
  singular: string
  plural: string
  gender: Gender
  /** Genitive singular, if not the regular one (masculine/neuter + s) */
  genitive?: string
  /** Accusative and dative singular, for weak nouns ("den Kunden"); the singular otherwise */
  oblique?: string
  /** First part of a compound ("Auftrags" in Auftragsname); the singular otherwise */
  compound?: string
  /** Dative plural, if not the regular one (plural + n, unless it ends in n or s) */
  pluralDative?: string
}

/** Article forms; keys are named after the masculine form of each case */
const ARTICLE_KEYS = [
  'der',
  'den',
  'dem',
  'des',
  'ein',
  'einen',
  'einem',
  'eines',
  'kein',
  'keinen',
  'keinem',
  'diesen',
  'diesem',
  'zum',
  'einenNeuen',
  'Neuer',
  'Neuen'
] as const
type ArticleKey = (typeof ARTICLE_KEYS)[number]

/**
 * One noun with the forms the UI uses. The article keys are named after the
 * masculine form of each case, so they are unambiguous for every gender:
 * `einen` is the accusative with an indefinite article - "einen Club",
 * "eine Firma", "ein Festival", "einen Kunden". Plural articles do not depend on
 * the gender, so sentences write them out: `die ${t.plural}`, `den ${t.pluralDative}`.
 * Article forms are lower case; `capitalize()` starts a sentence with one.
 */
export type Term = Record<ArticleKey, string> & {
  singular: string
  plural: string
  gender: Gender
  /** Genitive singular noun without article: "Clubs", "Firma", "Kunden" */
  genitive: string
  /** Accusative/dative singular noun without article: "Club", "Kunden" */
  oblique: string
  /** First part of a compound: `${t.compound}name` is "Eventname", "Auftragsname" */
  compound: string
  /** Dative plural noun without article: "Clubs", "Verteilern" */
  pluralDative: string
}

// diesen/diesem: demonstrative accusative/dative ("für diesen Kunden", "in diesem Club").
// zum: zu + dative article ("zur Band", "zum Kunden").
// einenNeuen: accusative with adjective ("um eine neue Band anzulegen"). Neuer/Neuen: label
// forms, capitalised ("Neuer Club", "Neuen Club anlegen").
const ARTICLES: Record<Gender, Record<ArticleKey, string>> = {
  m: {
    der: 'der',
    den: 'den',
    dem: 'dem',
    des: 'des',
    ein: 'ein',
    einen: 'einen',
    einem: 'einem',
    eines: 'eines',
    kein: 'kein',
    keinen: 'keinen',
    keinem: 'keinem',
    diesen: 'diesen',
    diesem: 'diesem',
    zum: 'zum',
    einenNeuen: 'einen neuen',
    Neuer: 'Neuer',
    Neuen: 'Neuen'
  },
  f: {
    der: 'die',
    den: 'die',
    dem: 'der',
    des: 'der',
    ein: 'eine',
    einen: 'eine',
    einem: 'einer',
    eines: 'einer',
    kein: 'keine',
    keinen: 'keine',
    keinem: 'keiner',
    diesen: 'diese',
    diesem: 'dieser',
    zum: 'zur',
    einenNeuen: 'eine neue',
    Neuer: 'Neue',
    Neuen: 'Neue'
  },
  n: {
    der: 'das',
    den: 'das',
    dem: 'dem',
    des: 'des',
    ein: 'ein',
    einen: 'ein',
    einem: 'einem',
    eines: 'eines',
    kein: 'kein',
    keinen: 'kein',
    keinem: 'keinem',
    diesen: 'dieses',
    diesem: 'diesem',
    zum: 'zum',
    einenNeuen: 'ein neues',
    Neuer: 'Neues',
    Neuen: 'Neues'
  }
}

/** Which noun form follows each article: nominative, genitive or accusative/dative */
const ARTICLE_CASE: Record<ArticleKey, 'nom' | 'gen' | 'obl'> = {
  der: 'nom',
  ein: 'nom',
  kein: 'nom',
  Neuer: 'nom',
  des: 'gen',
  eines: 'gen',
  den: 'obl',
  dem: 'obl',
  einen: 'obl',
  einem: 'obl',
  keinen: 'obl',
  keinem: 'obl',
  diesen: 'obl',
  diesem: 'obl',
  zum: 'obl',
  einenNeuen: 'obl',
  Neuen: 'obl'
}

function noun(spec: NounSpec): Term {
  const genitive = spec.genitive ?? (spec.gender === 'f' ? spec.singular : `${spec.singular}s`)
  const oblique = spec.oblique ?? spec.singular
  const pluralDative =
    spec.pluralDative ?? (/[ns]$/.test(spec.plural) ? spec.plural : `${spec.plural}n`)
  const forms = { nom: spec.singular, gen: genitive, obl: oblique }
  const a = ARTICLES[spec.gender]
  const articles = Object.fromEntries(
    ARTICLE_KEYS.map((key) => [key, `${a[key]} ${forms[ARTICLE_CASE[key]]}`])
  ) as Record<ArticleKey, string>
  return {
    singular: spec.singular,
    plural: spec.plural,
    gender: spec.gender,
    genitive,
    oblique,
    compound: spec.compound ?? spec.singular,
    pluralDative,
    ...articles
  }
}

/** Every business object the UI names, in the music edition (the app's origin) */
const MUSIC_TERMS = {
  band: noun({ singular: 'Band', plural: 'Bands', gender: 'f' }),
  // A venue of kind 'venue' (#101)
  club: noun({ singular: 'Club', plural: 'Clubs', gender: 'm' }),
  festival: noun({ singular: 'Festival', plural: 'Festivals', gender: 'n' }),
  company: noun({ singular: 'Firma', plural: 'Firmen', gender: 'f' }),
  person: noun({ singular: 'Person', plural: 'Personen', gender: 'f' }),
  event: noun({ singular: 'Event', plural: 'Events', gender: 'n' }),
  invoice: noun({ singular: 'Rechnung', plural: 'Rechnungen', gender: 'f' }),
  contactList: noun({ singular: 'Verteiler', plural: 'Verteiler', gender: 'm' }),
  hotel: noun({ singular: 'Hotel', plural: 'Hotels', gender: 'n' }),
  bank: noun({ singular: 'Bank', plural: 'Banken', gender: 'f' }),
  contract: noun({ singular: 'Vertrag', plural: 'Verträge', gender: 'm' }),
  // A person in a band (band_member)
  bandMember: noun({ singular: 'Mitglied', plural: 'Mitglieder', gender: 'n' })
} as const satisfies Record<string, Term>

export type TermKey = keyof typeof MUSIC_TERMS

/**
 * The general edition: a band is the customer an order (deal memo) is for, a club is the
 * place it happens. "Ort" alone is taken by the address field (PLZ / Ort), hence "Einsatzort".
 */
const GENERAL_TERMS: Readonly<Record<TermKey, Term>> = {
  ...MUSIC_TERMS,
  band: noun({
    singular: 'Kunde',
    plural: 'Kunden',
    gender: 'm',
    genitive: 'Kunden',
    oblique: 'Kunden',
    compound: 'Kunden'
  }),
  club: noun({
    singular: 'Einsatzort',
    plural: 'Einsatzorte',
    gender: 'm',
    compound: 'Einsatzort'
  }),
  event: noun({ singular: 'Auftrag', plural: 'Aufträge', gender: 'm', compound: 'Auftrags' }),
  bandMember: noun({ singular: 'Ansprechpartner', plural: 'Ansprechpartner', gender: 'm' })
}

export const TERMS_BY_EDITION: Readonly<Record<EditionId, Readonly<Record<TermKey, Term>>>> = {
  music: MUSIC_TERMS,
  general: GENERAL_TERMS
}

/**
 * Every business object the UI names, in the current edition (edition/edition.ts). Stored
 * values are not here: they go through label maps. The properties are read when used, so a
 * main-process label built at module scope would keep the edition of startup: build those in a
 * getter or function instead.
 */
export const TERMS: Readonly<Record<TermKey, Term>> = Object.defineProperties(
  {} as Record<TermKey, Term>,
  Object.fromEntries(
    (Object.keys(MUSIC_TERMS) as TermKey[]).map((key) => [
      key,
      { enumerable: true, get: () => TERMS_BY_EDITION[currentEdition()][key] }
    ])
  )
)

const VENUE_TERM = `${MUSIC_TERMS.club.singular} / ${MUSIC_TERMS.festival.singular}`

/**
 * Words that compete with a term, and what to write instead. The guard test
 * fails when one is a whole word in a UI string: case-sensitive, so compounds
 * like "Veranstaltungsort" and the legal text of the contract documents are not
 * affected. docs/UI_LANGUAGE.md has the full glossary.
 */
export const AVOIDED_WORDS: Readonly<Record<string, string>> = {
  // #101 replaced "Spielstätte" with the two venue kinds
  Spielstätte: VENUE_TERM,
  Spielstätten: VENUE_TERM,
  Spielort: VENUE_TERM,
  Spielorte: VENUE_TERM,
  Location: VENUE_TERM,
  Locations: VENUE_TERM,
  Venue: VENUE_TERM,
  Venues: VENUE_TERM,
  Gig: MUSIC_TERMS.event.singular,
  Gigs: MUSIC_TERMS.event.plural,
  Veranstaltung: MUSIC_TERMS.event.singular,
  Veranstaltungen: MUSIC_TERMS.event.plural,
  Künstler: MUSIC_TERMS.band.singular,
  Künstlers: MUSIC_TERMS.band.genitive,
  Unternehmen: MUSIC_TERMS.company.singular,
  Kontaktliste: MUSIC_TERMS.contactList.singular,
  Kontaktlisten: MUSIC_TERMS.contactList.plural,
  Mailingliste: MUSIC_TERMS.contactList.singular,
  Mailinglisten: MUSIC_TERMS.contactList.plural,
  Verteilerliste: MUSIC_TERMS.contactList.singular,
  Verteilerlisten: MUSIC_TERMS.contactList.plural,
  Konzertvertrag: `${MUSIC_TERMS.contract.singular} (Auftrittsvertrag)`,
  Konzertverträge: `${MUSIC_TERMS.contract.plural} (Auftrittsverträge)`,
  Konzertverträgen: `${MUSIC_TERMS.contract.pluralDative} (Auftrittsverträgen)`
}

/**
 * Names of other products, written as their makers write them. They may contain an avoided
 * word (DATEV's "Unternehmen online"), which is why they live here and not inline.
 */
export const PRODUCT_NAMES = {
  datevOnline: 'DATEV Unternehmen online'
} as const

/** Starts a sentence with an article form: capitalize(TERMS.club.der) -> "Der Club" */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * A label map whose values are built when read, so a map at module scope follows the edition
 * in the main process too: liveLabels(() => ({ venue: TERMS.club.singular, … })).
 */
export function liveLabels<K extends string>(build: () => Record<K, string>): Record<K, string> {
  const keys = Object.keys(build()) as K[]
  return Object.defineProperties(
    {} as Record<K, string>,
    Object.fromEntries(keys.map((key) => [key, { enumerable: true, get: () => build()[key] }]))
  )
}

/**
 * The band's responsible person (band.responsible_person_id): "Technischer Leiter" (TL) in the
 * music edition, the customer's main contact otherwise. A role, not a noun with articles: use
 * it as a label or after "als".
 */
export function responsibleRole(): { label: string; short: string } {
  return currentEdition() === 'music'
    ? { label: 'Technischer Leiter', short: 'TL' }
    : { label: 'Hauptansprechpartner', short: 'Hauptansprechpartner' }
}

type ArticleForm = Exclude<keyof Term, 'gender'>

/**
 * Any venue, either kind: both nouns joined while the edition lists festivals on their own
 * ("Club / Festival", "Clubs und Festivals", "keinem Club und keinem Festival"), the club noun
 * alone where clubs and festivals are one list ("Einsatzort", "Einsatzorte").
 */
export function venueKinds(
  clubForm: ArticleForm,
  joiner: string,
  festivalForm: ArticleForm = clubForm
): string {
  const club = TERMS.club[clubForm]
  return isModuleShown('festivals') ? `${club}${joiner}${TERMS.festival[festivalForm]}` : club
}
