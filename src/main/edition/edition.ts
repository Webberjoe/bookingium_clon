// Branchenprofil ("Branche"): which industry the app is set up for. An edition only changes what
// the UI names and shows - the wording (edition/dictionary.ts through t(), the nouns in
// api/terms.ts) and the modules - never the data model, so switching back shows everything again.
// Pure module: main imports it directly, the renderer by relative path.
//
// Kept per computer like the UI language (app/edition.ts). The renderer sets it once per window
// load in i18nSetup.ts, before any page module runs, and a change reloads the window, so
// module-scope labels (ROUTES titles, label maps) are built with the right edition.

import { z } from 'zod'

export const EditionId = z.enum(['music', 'general', 'rental', 'construction'])
export type EditionId = z.infer<typeof EditionId>

/** Parts of the app an edition can leave out; their data stays */
export const EditionModule = z.enum([
  'hotels',
  'map',
  // Festivals as a list of their own; without, clubs and festivals are one list (Einsatzorte)
  'festivals',
  // The concert contract (Auftrittsvertrag): print, mail
  'contract',
  // Tagesablauf of an event
  'itinerary',
  // Agenturbuchungen: shows other agencies booked, and their import
  'agency',
  // Management contracts and shares of a band
  'management',
  // Tours, tour dates import, show folders, the booking archive import
  'tours',
  // Releases and label copies
  'releases',
  // A band's marketing plan and its agreements (Bandübernahme, Verlag)
  'marketing',
  // Advancing a show with the venue (tab, status tile, open point)
  'advancing',
  // The settlement of a show with the promoter (ticket sales, costs, splits)
  'settlement',
  // The Belegungsplan as a page of its own (rental: one row per unit)
  'occupancy',
  // The main app's Belegungsplan: bands by day with options, agency bookings and Sperrtermine
  'availability',
  // Eigene Events (Eigenveranstaltung): festivals and concerts the agency runs itself, with acts,
  // timetable, passes, shifts and budget (main app 1.14)
  'production',
  // Building projects: organisation chart, schedule, costs and linked notes
  'construction'
])
export type EditionModule = z.infer<typeof EditionModule>

/**
 * Fields of an event (deal memo) an edition can leave out of forms and pages; the columns stay
 * and keep what they hold. ticketPrices: VVK/AK and ticket sales. posters: Plakate. project: the
 * tour field (Projekt in general). bandProfile: genre and founding year of a band.
 */
export const EditionField = z.enum([
  'ticketPrices',
  'posters',
  'project',
  'bandProfile',
  // Genres of clubs, festivals, media and bands, and the Verteiler filter by them
  'genres'
])
export type EditionField = z.infer<typeof EditionField>

export type EditionInfo = {
  id: EditionId
  hiddenModules: readonly EditionModule[]
  hiddenFields: readonly EditionField[]
  /**
   * The menu's main pages in this order, without group headings; every other page waits under
   * "Weitere Bereiche", closed until opened. Undefined: the full grouped menu.
   */
  mainRoutes?: readonly string[]
}

export const EDITIONS: Readonly<Record<EditionId, EditionInfo>> = {
  music: {
    id: 'music',
    hiddenModules: ['occupancy', 'construction'],
    hiddenFields: []
  },
  general: {
    id: 'general',
    hiddenModules: [
      'hotels',
      'map',
      'festivals',
      'contract',
      'itinerary',
      'agency',
      'management',
      'tours',
      'releases',
      'marketing',
      'advancing',
      'occupancy',
      'availability',
      // A promoter's settlement of ticket sales: no jobs have one
      'settlement',
      'production',
      'construction'
    ],
    hiddenFields: ['ticketPrices', 'posters', 'bandProfile', 'genres'],
    // Heute, Kalender, Aufträge, Kunden, Rechnungen, Auswertung, Einsatzorte, Einstellungen
    mainRoutes: [
      '/',
      '/calendar',
      '/events',
      '/band',
      '/invoices',
      '/reports',
      '/clubs',
      '/settings'
    ]
  },
  // Ferienwohnungen und Unterkünfte: Gäste buchen eine Unterkunft für einen Zeitraum
  rental: {
    id: 'rental',
    hiddenModules: [
      'hotels',
      'map',
      'festivals',
      'contract',
      'itinerary',
      'agency',
      'management',
      'tours',
      'releases',
      'marketing',
      'advancing',
      'settlement',
      'availability',
      'production',
      'construction'
    ],
    hiddenFields: ['ticketPrices', 'posters', 'project', 'bandProfile', 'genres'],
    // Heute, Belegungsplan, Buchungen, Gäste, Rechnungen, Auswertung, Unterkünfte, Einstellungen
    mainRoutes: [
      '/',
      '/occupancy',
      '/events',
      '/band',
      '/invoices',
      '/reports',
      '/clubs',
      '/settings'
    ]
  },
  // Bauprojekte: the general edition's jobs as projects, plus the module construction
  construction: {
    id: 'construction',
    hiddenModules: [
      'hotels',
      'map',
      'festivals',
      'contract',
      'itinerary',
      'agency',
      'management',
      'tours',
      'releases',
      'marketing',
      'advancing',
      'occupancy',
      'availability',
      'settlement',
      'production'
    ],
    // project: the tour field; here the job itself is the project
    hiddenFields: ['ticketPrices', 'posters', 'project', 'bandProfile', 'genres'],
    // Heute, Kalender, Projekte, Notizen, Organisation, Auftraggeber, Rechnungen, Auswertung, Baustellen
    mainRoutes: [
      '/',
      '/calendar',
      '/events',
      '/notes',
      '/organisation',
      '/band',
      '/companies',
      '/invoices',
      '/reports',
      '/clubs',
      '/settings'
    ]
  }
}

export const DEFAULT_EDITION: EditionId = 'music'

export function isEdition(value: unknown): value is EditionId {
  return EditionId.safeParse(value).success
}

let current: EditionId = DEFAULT_EDITION

export function currentEdition(): EditionId {
  return current
}

/** Main: at startup and when the choice changes. Renderer: in i18nSetup.ts. Tests. */
export function setEdition(edition: EditionId): void {
  current = edition
}

/** The editions built on jobs (rental_job): general, and construction with its projects */
export function isJobEdition(edition: EditionId = current): boolean {
  return edition === 'general' || edition === 'construction'
}

export function isModuleShown(module: EditionModule, edition: EditionId = current): boolean {
  return !EDITIONS[edition].hiddenModules.includes(module)
}

/** The menu's main pages of the edition, undefined for the full grouped menu */
export function mainRoutes(edition: EditionId = current): readonly string[] | undefined {
  return EDITIONS[edition].mainRoutes
}

export function isFieldShown(field: EditionField, edition: EditionId = current): boolean {
  return !EDITIONS[edition].hiddenFields.includes(field)
}
