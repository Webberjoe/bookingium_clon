import { ipcMain } from 'electron'
import { currentEdition } from '../edition/edition'

/**
 * The edition (Branchenprofil) for the preload, synchronous: every window needs it before its
 * first app module runs, on each load - a change of the setting reloads the window.
 */
export function registerEditionIpc(): void {
  ipcMain.on('edition:get', (event) => {
    event.returnValue = currentEdition()
  })
}
