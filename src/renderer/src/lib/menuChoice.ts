// Branchenprofil (clone): which pages stand in the main menu, chosen per computer in Einstellungen
// (like the edition). Nothing stored: the edition's own main pages. The settings page always
// stays, so the choice can be changed back.

import { useSyncExternalStore } from 'react'
import { mainRoutes } from '../../../main/edition/edition'

const KEY = 'menu-main-routes'
const EVENT = 'menu-main-routes-changed'
export const SETTINGS_PATH = '/settings'

function read(): string | null {
  return localStorage.getItem(KEY)
}

/** The chosen main pages; the edition's own while nothing is chosen; undefined without a split */
export function chosenMainRoutes(stored: string | null = read()): readonly string[] | undefined {
  const defaults = mainRoutes()
  if (!defaults) return undefined
  if (stored === null) return defaults
  try {
    const paths: unknown = JSON.parse(stored)
    if (!Array.isArray(paths)) return defaults
    const chosen = paths.filter((path): path is string => typeof path === 'string')
    return [...chosen.filter((path) => path !== SETTINGS_PATH), SETTINGS_PATH]
  } catch {
    return defaults
  }
}

/** Stores the main pages (in the given order); null goes back to the edition's own */
export function setMainRoutes(paths: readonly string[] | null): void {
  if (paths === null) localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, JSON.stringify(paths))
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

/** The main pages, updating when the choice changes */
export function useMainRoutes(): readonly string[] | undefined {
  const stored = useSyncExternalStore(subscribe, read)
  return chosenMainRoutes(stored)
}
