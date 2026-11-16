// E2E: Branchenprofil (Einstellungen › Allgemein › Branche) – switching to the general edition
// reloads the window with its nouns and menu, switching back restores the music edition.
import { test, expect } from '@playwright/test'
import { resolve } from 'path'
import { launchApp, type AppHandle } from './helpers/launch'

const SHOTS = resolve(process.cwd(), 'tests/e2e/__screenshots__')

let h: AppHandle

test.beforeAll(async () => {
  h = await launchApp()
  await h.page.waitForSelector('text=Dashboard', { timeout: 15_000 })
})

test.afterAll(async () => {
  await h.close()
})

test('the edition changes nouns and menu, and back', async () => {
  const { page } = h
  const menu = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(menu.getByRole('link', { name: 'Bands' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Hotels' })).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/edition-music-dashboard.png` }).catch(console.error)

  await page.getByRole('link', { name: 'Einstellungen' }).first().click()
  await expect(page.getByText('Branche', { exact: true })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Musik' })).toBeChecked()
  await page.screenshot({ path: `${SHOTS}/edition-settings.png` }).catch(console.error)

  await page.getByRole('radio', { name: 'Allgemein' }).click()
  await page.getByRole('button', { name: 'Branche wechseln' }).click()

  await expect(menu.getByRole('link', { name: 'Kunden' })).toBeVisible({ timeout: 15_000 })
  await expect(menu.getByRole('link', { name: 'Aufträge' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Einsatzorte' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Hotels' })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Bands' })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Allgemein' })).toBeChecked()
  // No map switch in an edition without the map
  await expect(page.getByText('Karte (experimentell)')).toHaveCount(0)
  await page.screenshot({ path: `${SHOTS}/edition-general-settings.png` }).catch(console.error)

  await menu.getByRole('link', { name: 'Kunden' }).click()
  // Page headings and sentences follow in the next step (hard-coded text to TERMS)
  await expect(page).toHaveURL(/#\/band$/)
  await page.screenshot({ path: `${SHOTS}/edition-general-customers.png` }).catch(console.error)
  await menu.getByRole('link', { name: 'Aufträge' }).click()
  await expect(page).toHaveURL(/#\/events$/)
  await page.screenshot({ path: `${SHOTS}/edition-general-orders.png` }).catch(console.error)

  // Quick create offers the edition's nouns
  await page.getByRole('button', { name: 'Neu anlegen' }).click()
  await expect(page.getByRole('menuitem', { name: 'Kunde', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Hotel', exact: true })).toHaveCount(0)
  await page.screenshot({ path: `${SHOTS}/edition-general-quick-create.png` }).catch(console.error)
  await page.keyboard.press('Escape')

  // And back: the music edition as before
  await page.getByRole('link', { name: 'Einstellungen' }).first().click()
  await page.getByRole('radio', { name: 'Musik' }).click()
  await page.getByRole('button', { name: 'Branche wechseln' }).click()
  await expect(menu.getByRole('link', { name: 'Bands' })).toBeVisible({ timeout: 15_000 })
  await expect(menu.getByRole('link', { name: 'Hotels' })).toBeVisible()
  await expect(page.getByText('Karte (experimentell)')).toBeVisible()
})
