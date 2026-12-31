// Branchenprofil (clone): every industry has its own data folder - database, documents, mail,
// backups - so a landlord's guests never turn up as a builder's clients. The folder the app always
// had belongs to the industry that filled it; the others and their sample data live below it in
// "branchen". Which one is open is written to branchen.json; a change restarts the app.

import Database from 'better-sqlite3'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { isEdition, type EditionId } from '../edition/edition'

export type Workspace = { edition: EditionId; sample: boolean }
/** `home`: whose data the main folder holds; null while it is empty and nobody chose */
type State = Workspace & { home: EditionId | null }

const stateFile = (base: string): string => join(base, 'branchen.json')

function readJson(path: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/**
 * Whose data a database holds; null for an empty one. Before this version all industries shared one
 * database. Units make it a rental one even with projects in it: the construction edition was hours
 * old then, and what was tried out there stays in the rental data as a booking.
 */
export function ownerOf(databasePath: string, chosen: EditionId | null): EditionId | null {
  if (!existsSync(databasePath)) return null
  const sqlite = new Database(databasePath, { readonly: true })
  try {
    const filled = (table: string): boolean =>
      sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table) !==
        undefined && sqlite.prepare(`SELECT 1 FROM "${table}" LIMIT 1`).get() !== undefined
    if (chosen === 'general' && filled('rental_job')) return 'general'
    if (filled('rental_unit') || filled('rental_stay')) return 'rental'
    if (['build_task', 'build_cost', 'build_note'].some(filled)) return 'construction'
    // A job of the general edition or a project without a schedule yet
    if (filled('rental_job')) return chosen === 'construction' ? 'construction' : 'general'
    return filled('band') || filled('deal_memo') || filled('company') ? (chosen ?? 'music') : null
  } finally {
    sqlite.close()
  }
}

function readState(base: string): State {
  const stored = readJson(stateFile(base))
  if (isEdition(stored.edition)) {
    return {
      edition: stored.edition,
      sample: stored.sample === true,
      home: isEdition(stored.home) ? stored.home : null
    }
  }
  // Up to 2026.12.12: one database for all, the choice in ui-edition.json
  const { edition } = readJson(join(base, 'ui-edition.json'))
  const chosen = isEdition(edition) ? edition : null
  let owner: EditionId | null
  try {
    owner = ownerOf(join(base, 'data', 'bookingum.db'), chosen)
  } catch (error) {
    // Unreadable: the folder stays with the chosen industry, and opening it says what is wrong
    console.error('Reading whose data the folder holds failed:', error)
    owner = chosen
  }
  return { edition: chosen ?? owner ?? 'music', sample: false, home: owner ?? chosen }
}

function folderOf(base: string, { edition, sample }: Workspace, home: EditionId | null): string {
  if (!sample && (home === null || edition === home)) return base
  return join(base, 'branchen', sample ? `${edition}-beispiel` : edition)
}

let extra = false
/** Another folder than the main one is open: an industry added later, or sample data */
export const isExtraWorkspace = (): boolean => extra

/** The folder and industry to start with; makes the folder of a new one, in the same language */
export function openWorkspace(base: string): Workspace & { folder: string; chosen: boolean } {
  const state = readState(base)
  const folder = folderOf(base, state, state.home)
  extra = folder !== base
  if (extra && !existsSync(folder)) {
    mkdirSync(folder, { recursive: true })
    const language = join(base, 'ui-language.json')
    if (existsSync(language)) copyFileSync(language, join(folder, 'ui-language.json'))
  }
  const chosen = existsSync(stateFile(base)) || existsSync(join(base, 'ui-edition.json'))
  if (chosen) writeState(base, state)
  return { edition: state.edition, sample: state.sample, folder, chosen }
}

/** Remembers the choice; true when it lies in another folder, so the app has to restart */
export function chooseWorkspace(base: string, next: Workspace): boolean {
  const state = readState(base)
  // The first choice on a new computer: the empty main folder becomes that industry's
  const home = state.home ?? (next.sample ? null : next.edition)
  writeState(base, { ...next, home })
  return folderOf(base, next, home) !== folderOf(base, state, state.home)
}

function writeState(base: string, state: State): void {
  mkdirSync(base, { recursive: true })
  writeFileSync(stateFile(base), JSON.stringify(state), 'utf8')
}
