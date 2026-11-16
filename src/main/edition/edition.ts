// Branchenprofil ("Ausgabe"): which industry the app is set up for. An edition only changes
// what the UI names and shows - the nouns (api/terms.ts) and the modules in the menu - never the
// data model, so switching back shows everything again. Pure module: main imports it directly,
// the renderer by relative path.
//
// Main sets the edition from the stored setting at startup and on every change. The renderer
// reads it once per page load from `globalThis.bookingiumEdition`, which the preload exposes
// before any app module runs; a change reloads the window. So module-scope labels in the
// renderer (ROUTES titles, label maps) are computed with the right edition.

import { z } from 'zod'

export const EditionId = z.enum(['music', 'general'])
export type EditionId = z.infer<typeof EditionId>

/** Pages an edition can leave out of the menu, the search and the Alt+number shortcuts */
export const EditionModule = z.enum([
  'hotels',
  'map',
  // Festivals as a list of their own; without, clubs and festivals are one list (Einsatzorte)
  'festivals',
  // The concert contract (Auftrittsvertrag): print, mail, settings
  'contract',
  // Tagesablauf of an event
  'itinerary',
  // Agenturbuchungen: shows other agencies booked
  'agency',
  // Management contracts and shares of a band
  'management'
])
export type EditionModule = z.infer<typeof EditionModule>

/**
 * Fields of an event (deal memo) an edition can leave out of forms and pages; the columns stay
 * and keep what they hold. loPro: local promoter person and company. ticketPrices: VVK/AK.
 * posters: Plakate. representation: "vertreten durch" (management) for the concert contract.
 * contractNotes: Sondervereinbarungen of the concert contract.
 */
export const EditionField = z.enum([
  'loPro',
  'ticketPrices',
  'posters',
  'representation',
  'contractNotes'
])
export type EditionField = z.infer<typeof EditionField>

export type EditionInfo = {
  id: EditionId
  /** Name in Einstellungen › Allgemein › Branche */
  label: string
  /** One line under the name */
  description: string
  /** Modules this edition leaves out; their data stays */
  hiddenModules: readonly EditionModule[]
  /** Event fields this edition leaves out; their data stays */
  hiddenFields: readonly EditionField[]
}

export const EDITIONS: Readonly<Record<EditionId, EditionInfo>> = {
  music: {
    id: 'music',
    label: 'Musik',
    description: 'Booking und Bandmanagement: Bands, Clubs, Festivals, Auftrittsverträge.',
    hiddenModules: [],
    hiddenFields: []
  },
  general: {
    id: 'general',
    label: 'Allgemein',
    description: 'Aufträge für Kunden, z. B. Agentur, Veranstaltungstechnik, Handwerk, Beratung.',
    hiddenModules: ['hotels', 'map', 'festivals', 'contract', 'itinerary', 'agency', 'management'],
    hiddenFields: ['loPro', 'ticketPrices', 'posters', 'representation', 'contractNotes']
  }
}

export const DEFAULT_EDITION: EditionId = 'music'

/** The global the preload sets for the renderer */
export const EDITION_GLOBAL = 'bookingiumEdition'

/** An unknown or missing value is the default edition */
export function parseEdition(value: unknown): EditionId {
  const parsed = EditionId.safeParse(value)
  return parsed.success ? parsed.data : DEFAULT_EDITION
}

let current: EditionId = parseEdition((globalThis as Record<string, unknown>)[EDITION_GLOBAL])

export function currentEdition(): EditionId {
  return current
}

/** Main: at startup and when the setting changes. Tests: to check another edition. */
export function setEdition(edition: EditionId): void {
  current = edition
}

export function isModuleShown(module: EditionModule, edition: EditionId = current): boolean {
  return !EDITIONS[edition].hiddenModules.includes(module)
}

export function isFieldShown(field: EditionField, edition: EditionId = current): boolean {
  return !EDITIONS[edition].hiddenFields.includes(field)
}

/**
 * A text (or any value) that differs per edition as a whole, where swapping the noun is not
 * enough: byEdition({ music: 'Shows, Tours und Deal Memos verwalten.', general: '…' })
 */
export function byEdition<T>(values: Readonly<Record<EditionId, T>>): T {
  return values[current]
}
