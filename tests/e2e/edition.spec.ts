// E2E: Branchenprofil (Einstellungen › Allgemein › Branche) – switching to the general edition
// reloads the window with its nouns and menu, switching back restores the music edition.
import { test, expect } from '@playwright/test'
import { execFileSync } from 'child_process'
import { mkdirSync, writeFileSync } from 'fs'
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

  // A festival, to find it again among the places of the general edition
  await menu.getByRole('link', { name: 'Festivals' }).click()
  await page.getByRole('button', { name: '+ Neues Festival' }).click()
  await page.getByLabel('Name').fill('Edition Testfestival')
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Edition Testfestival' })).toBeVisible()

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
  await expect(menu.getByRole('link', { name: 'Festivals' })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Allgemein' })).toBeChecked()
  // No map switch in an edition without the map
  await expect(page.getByText('Karte (experimentell)')).toHaveCount(0)
  await page.screenshot({ path: `${SHOTS}/edition-general-settings.png` }).catch(console.error)

  await menu.getByRole('link', { name: 'Kunden' }).click()
  await expect(page.getByRole('heading', { name: 'Kunden', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Neuer Kunde' })).toBeVisible()
  await expect(page.getByPlaceholder('Kunden filtern…')).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/edition-general-customers.png` }).catch(console.error)

  // Clubs and festivals are one list of places
  await menu.getByRole('link', { name: 'Einsatzorte' }).click()
  await expect(page.getByRole('heading', { name: 'Einsatzorte', level: 1 })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Edition Testfestival' })).toBeVisible()
  await expect(page.getByText('3 Einsatzorte')).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/edition-general-places.png` }).catch(console.error)
  await menu.getByRole('link', { name: 'Kunden' }).click()

  // A customer's page: tabs and tables in the edition's nouns
  await page.getByRole('row').nth(1).click()
  await expect(page.getByRole('tab', { name: /Aufträge/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /Ansprechpartner/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Alle Kunden' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /Managementverträge/ })).toHaveCount(0)
  await expect(page.getByText('Management (vertreten durch)')).toHaveCount(0)
  await page.screenshot({ path: `${SHOTS}/edition-general-customer.png` }).catch(console.error)

  await menu.getByRole('link', { name: 'Aufträge' }).click()
  await expect(page.getByRole('heading', { name: 'Aufträge', level: 1 })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /Kunde/ })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /Einsatzort/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agenturbuchungen' })).toHaveCount(0)
  await page.screenshot({ path: `${SHOTS}/edition-general-orders.png` }).catch(console.error)

  // The wizard for a new order
  await page.getByRole('button', { name: '+ Neuer Auftrag' }).click()
  const wizard = page.getByRole('dialog', { name: 'Neuen Auftrag anlegen' })
  await expect(wizard).toBeVisible()
  await expect(wizard.getByText('Auftrag & Kunde')).toBeVisible()
  // No local promoter step: the order's details follow directly
  await expect(wizard.getByText('LoPro')).toHaveCount(0)
  await expect(wizard.getByText(/^Details/)).toBeVisible()
  await expect(wizard.getByLabel(/Auftragsname/)).toBeVisible()
  // Let the dialog finish its opening animation for the screenshot
  await expect(wizard).toHaveCSS('opacity', '1')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/edition-general-wizard.png` }).catch(console.error)
  await page.keyboard.press('Escape')
  await expect(wizard).toHaveCount(0)

  // An order: no local promoter, no ticket prices or posters; the fee is an Honorar
  await page.getByRole('row').nth(1).click()
  await expect(page.getByRole('tab', { name: 'Übersicht' })).toBeVisible()
  await expect(page.getByText('Lokale Veranstalter (Local Promoter)')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Vertrag', exact: true })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Tagesablauf' })).toHaveCount(0)
  await page.getByRole('tab', { name: /Finanzen/ }).click()
  await expect(page.getByText('Honorar (netto)')).toBeVisible()
  await expect(page.getByText('Ticketpreise')).toHaveCount(0)
  await expect(page.getByText('Plakate')).toHaveCount(0)
  await expect(page.getByText('Vertreten durch (Management)')).toHaveCount(0)
  await page
    .screenshot({ path: `${SHOTS}/edition-general-order-financials.png` })
    .catch(console.error)

  // An invoice's print output names the customer and the order (the PDF is the check)
  await page.evaluate(() => {
    location.hash = '#/invoices/1/print'
  })
  await page.waitForURL(/invoices\/1\/print/)
  await page.waitForTimeout(1500)
  const pdf = await h.printPageToPdf()
  mkdirSync(SHOTS, { recursive: true })
  const pdfPath = `${SHOTS}/edition-general-invoice.pdf`
  writeFileSync(pdfPath, pdf)
  // pdf-text.mjs prints the start of each page; its letters come spaced, so compare without
  const text = execFileSync(process.execPath, ['tests/e2e/helpers/pdf-text.mjs', pdfPath], {
    encoding: 'utf8'
  }).replace(/\s+/g, '')
  expect(text).toContain('Customer')
  expect(text).not.toContain('Artist')
  await page.evaluate(() => {
    location.hash = '#/'
  })

  await menu.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByText('Anstehende Aufträge (7 Tage)')).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/edition-general-dashboard.png` }).catch(console.error)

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
  await menu.getByRole('link', { name: 'Bands' }).click()
  await expect(page.getByRole('heading', { name: 'Bands', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Neue Band' })).toBeVisible()
})
