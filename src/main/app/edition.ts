// Branchenprofil (edition/edition.ts): the industry this computer is set up for and its data folder
// (workspace.ts). The renderer reads it synchronously before its first module runs.

import { app, BrowserWindow, ipcMain } from 'electron'
import { currentEdition, isEdition, setEdition } from '../edition/edition'
import { chooseWorkspace, openWorkspace } from './workspace'

let sample = false

/** Sample data is open: made up, kept apart from the industry's own data */
export const isSampleData = (): boolean => sample

/**
 * Call once userData is set, before anything reads it: moves userData to the industry's own folder.
 */
export function setUpEdition(): void {
  const base = app.getPath('userData')
  const workspace = openWorkspace(base)
  let { chosen } = workspace
  sample = workspace.sample
  app.setPath('userData', workspace.folder)
  setEdition(workspace.edition)

  ipcMain.on('edition:get', (event) => {
    event.returnValue = currentEdition()
  })
  ipcMain.on('edition:isSample', (event) => {
    event.returnValue = sample
  })

  // Whether anyone chose an industry on this computer yet (the first-start assistant asks)
  ipcMain.on('edition:isStored', (event) => {
    event.returnValue = chosen
  })

  // Stores the choice. Other data needs a restart; the first choice only a reload, like the language
  ipcMain.handle('edition:set', (event, edition: unknown, withSample: unknown) => {
    if (!isEdition(edition)) throw new Error(`Unknown edition: ${String(edition)}`)
    if (chooseWorkspace(base, { edition, sample: withSample === true })) {
      // An e2e run starts the app again itself: it could not follow the new process
      if (process.env.BOOKINGIUM_E2E_BACKGROUND === undefined) app.relaunch()
      app.quit()
      return
    }
    chosen = true
    setEdition(edition)
    BrowserWindow.fromWebContents(event.sender)?.webContents.reload()
  })
}
