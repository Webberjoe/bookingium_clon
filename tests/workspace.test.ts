// Branchenprofil (clone): every industry opens its own data folder; what one database held before
// stays with the industry that filled it.
import Database from 'better-sqlite3'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { chooseWorkspace, openWorkspace } from '../src/main/app/workspace'

let base: string
beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'workspace-'))
})
afterEach(() => rmSync(base, { recursive: true, force: true }))

/** A database of the version before, where all industries shared one */
function before(edition: string | null, ...filled: string[]): void {
  mkdirSync(join(base, 'data'))
  const sqlite = new Database(join(base, 'data', 'bookingum.db'))
  for (const table of ['company', 'band', 'rental_unit', 'rental_job', 'build_task']) {
    sqlite.exec(`CREATE TABLE ${table} (id INTEGER)`)
    if (filled.includes(table)) sqlite.exec(`INSERT INTO ${table} VALUES (1)`)
  }
  sqlite.close()
  if (edition) writeFileSync(join(base, 'ui-edition.json'), JSON.stringify({ edition }))
}
const below = (name: string): string => join(base, 'branchen', name)

describe('data of each industry', () => {
  it('leaves rental data behind when the construction edition is chosen', () => {
    before('construction', 'band', 'rental_unit', 'rental_job')
    expect(openWorkspace(base)).toMatchObject({
      edition: 'construction',
      folder: below('construction')
    })
    expect(chooseWorkspace(base, { edition: 'rental', sample: false })).toBe(true)
    expect(openWorkspace(base)).toMatchObject({ edition: 'rental', folder: base })
  })

  it('keeps the folder with the industry that filled it', () => {
    before('construction', 'band', 'rental_job')
    expect(openWorkspace(base).folder).toBe(base)
  })

  it('treats data without a choice as music and opens another industry empty', () => {
    before(null, 'band')
    expect(openWorkspace(base)).toMatchObject({ edition: 'music', folder: base, chosen: false })
    expect(chooseWorkspace(base, { edition: 'general', sample: false })).toBe(true)
    expect(openWorkspace(base).folder).toBe(below('general'))
  })

  it('gives a new computer to the first choice without a restart', () => {
    expect(openWorkspace(base)).toMatchObject({ folder: base, chosen: false })
    expect(existsSync(join(base, 'branchen.json'))).toBe(false)
    expect(chooseWorkspace(base, { edition: 'construction', sample: false })).toBe(false)
    expect(openWorkspace(base)).toMatchObject({ edition: 'construction', folder: base })
  })

  it('opens sample data apart from the own data, in the same language', () => {
    before('construction', 'build_task')
    writeFileSync(join(base, 'ui-language.json'), '{"language":"en"}')
    expect(chooseWorkspace(base, { edition: 'construction', sample: true })).toBe(true)
    const opened = openWorkspace(base)
    expect(opened).toMatchObject({ sample: true, folder: below('construction-beispiel') })
    expect(readFileSync(join(opened.folder, 'ui-language.json'), 'utf8')).toContain('en')
    expect(chooseWorkspace(base, { edition: 'construction', sample: false })).toBe(true)
    expect(openWorkspace(base).folder).toBe(base)
  })
})
