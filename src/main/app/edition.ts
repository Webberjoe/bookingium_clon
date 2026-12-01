// Branchenprofil (edition/edition.ts), kept per computer in <userData>/ui-edition.json like the
// UI language (app/language.ts). The renderer reads it synchronously before its first module runs.

import { app, BrowserWindow, ipcMain } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import {
  currentEdition,
  DEFAULT_EDITION,
  isEdition,
  setEdition,
  type EditionId
} from '../edition/edition'

function editionFile(): string {
  return join(app.getPath('userData'), 'ui-edition.json')
}

function readStoredEdition(): EditionId {
  try {
    const stored: unknown = JSON.parse(readFileSync(editionFile(), 'utf8'))?.edition
    return isEdition(stored) ? stored : DEFAULT_EDITION
  } catch {
    // No file yet (or unreadable): the default edition
    return DEFAULT_EDITION
  }
}

/** Call once userData is set, before any window loads */
export function setUpEdition(): void {
  setEdition(readStoredEdition())

  ipcMain.on('edition:get', (event) => {
    event.returnValue = currentEdition()
  })

  // Whether anyone chose an industry on this computer yet (the first-start assistant asks)
  ipcMain.on('edition:isStored', (event) => {
    event.returnValue = existsSync(editionFile())
  })

  // Stores the choice and reloads the window that asked, like the language
  ipcMain.handle('edition:set', (event, edition: unknown) => {
    if (!isEdition(edition)) throw new Error(`Unknown edition: ${String(edition)}`)
    writeFileSync(editionFile(), JSON.stringify({ edition }), 'utf8')
    setEdition(edition)
    BrowserWindow.fromWebContents(event.sender)?.webContents.reload()
  })
}
