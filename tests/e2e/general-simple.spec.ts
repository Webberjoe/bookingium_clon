// E2E Branchenprofil (clone): the simple general edition and the menu choice. The menu shows the
// main pages; a job is entered on one screen with a new customer; the customer page lists it;
// E-Mail can be put into the main menu in Einstellungen. And a rental unit can be described.
import { test, expect } from '@playwright/test'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { createTestUserData, launchApp } from './helpers/launch'

const inDays = (days: number): string => {
  const day = new Date()
  day.setDate(day.getDate() + days)
  return day.toISOString().slice(0, 10)
}

test('a job on one screen, the customer page and the menu choice', async () => {
  test.setTimeout(120_000)
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'general' }))
  const h = await launchApp({ userData: userData.dir })
  const { page } = h
  try {
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await expect(nav.getByRole('link', { name: 'Heute' })).toBeVisible({ timeout: 20_000 })
    for (const name of ['Kalender', 'Aufträge', 'Kunden', 'Rechnungen', 'Einsatzorte']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
    }
    await expect(nav.getByRole('link', { name: 'E-Mail' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Aufträge heute' })).toBeVisible()

    // A job with a customer added on the way
    await page.getByRole('button', { name: 'Neuer Auftrag' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Neuer Auftrag' })
    await dialog.getByRole('button', { name: '+ Neuen Kunden anlegen' }).click()
    const customer = page.getByRole('dialog', { name: 'Neuer Kunde' })
    await customer.getByLabel('Name *').fill('Muster Veranstaltungen')
    await customer.getByLabel('Ort').fill('Ulm')
    await customer.getByRole('button', { name: 'Kunde anlegen' }).click()
    await dialog.getByLabel('Worum geht es? (optional)').fill('Bühnentechnik Stadtfest')
    await dialog.getByLabel('Datum').fill(inDays(3))
    await dialog.getByLabel('Preis (optional)').fill('1.200')
    await dialog.getByRole('button', { name: 'Auftrag speichern' }).click()
    await expect(page.getByRole('heading', { name: 'Bühnentechnik Stadtfest' })).toBeVisible({
      timeout: 15_000
    })

    // The job's own page: what, when, where, customer and price on one page, no tabs
    await expect(page.getByRole('tab')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Kunde', exact: true })).toBeVisible()
    await expect(page.locator('dd', { hasText: '1.200,00' })).toBeVisible()
    const jobSection = page.locator('section', {
      has: page.getByRole('heading', { name: 'Auftrag', exact: true })
    })
    await expect(jobSection.getByText('kein Ort eingetragen')).toBeVisible()
    await jobSection.getByRole('button', { name: 'Ändern' }).click()
    await jobSection.getByLabel('Bezeichnung').fill('Bühnentechnik Stadtfest Ulm')
    await jobSection.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('heading', { name: 'Bühnentechnik Stadtfest Ulm' })).toBeVisible()

    // Two offer lines: the typed price is the first one, and the sum becomes the price
    const lines = page.locator('section', {
      has: page.getByRole('heading', { name: 'Positionen', exact: true })
    })
    await lines.getByRole('button', { name: 'Ändern' }).click()
    await expect(lines.getByLabel('Position 1: Einzelpreis')).toHaveValue('1200,00')
    await lines.getByRole('button', { name: 'Position hinzufügen' }).click()
    await lines.getByLabel('Position 2: Bezeichnung').fill('Techniker vor Ort')
    await lines.getByLabel('Position 2: Menge').fill('2,5')
    await lines.getByLabel('Position 2: Einzelpreis').fill('60')
    await expect(lines.getByText('Summe netto: 1.350,00')).toBeVisible()
    await page.screenshot({ path: 'test-results/general-lines.png', fullPage: true })
    await lines.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.locator('dd', { hasText: '1.350,00' })).toBeVisible()

    // Two days with times, then once more four weeks in a row
    await jobSection.getByRole('button', { name: 'Ändern' }).click()
    await jobSection.getByLabel('Letzter Tag (optional)').fill(inDays(4))
    await jobSection.getByLabel('Beginn (optional)').fill('09:00')
    await jobSection.getByRole('button', { name: 'Speichern' }).click()
    await expect(jobSection.getByText(/, 09:00/)).toBeVisible()
    await page.screenshot({ path: 'test-results/general-job.png', fullPage: true })
    await page.getByRole('button', { name: 'Weitere Aktionen' }).click()
    await page.getByRole('menuitem', { name: 'Wiederholen…' }).click()
    const repeat = page.getByRole('dialog', { name: 'Auftrag wiederholen' })
    await repeat.getByLabel('Bis').fill(inDays(3 + 28))
    await expect(repeat.getByRole('checkbox')).toHaveCount(4)
    await repeat.getByRole('checkbox').last().uncheck()
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'test-results/general-repeat.png' })
    await repeat.getByRole('button', { name: '3 Aufträge anlegen' }).click()
    await expect(page.getByText('3 Aufträge angelegt')).toBeVisible()

    await page.getByRole('button', { name: 'Angebot', exact: true }).click()
    await expect(page.getByTestId('letter-items')).toContainText('2,5 Stunden')
    await expect(page.locator('[data-testid="print-pages"] canvas').first()).toBeVisible({
      timeout: 15_000
    })
    await page.screenshot({ path: 'test-results/general-offer.png', fullPage: true })
    await page.getByRole('button', { name: 'Zurück', exact: true }).click()

    // The customer page lists it
    await nav.getByRole('link', { name: 'Kunden', exact: true }).click()
    await page.getByRole('button', { name: 'Muster Veranstaltungen' }).click()
    await expect(page.getByText('Ulm')).toBeVisible()
    await expect(
      page.getByRole('link', { name: /Bühnentechnik Stadtfest|Muster/ }).first()
    ).toBeVisible()

    // E-Mail into the main menu
    await nav.getByRole('link', { name: 'Einstellungen' }).click()
    await page.getByRole('switch', { name: 'E-Mail im Menü' }).click()
    await expect(nav.getByRole('link', { name: 'E-Mail' })).toBeVisible()
    await page.getByRole('button', { name: 'Vorschlag wiederherstellen' }).click()
    await expect(nav.getByRole('link', { name: 'E-Mail' })).toHaveCount(0)
  } finally {
    await h.close()
    userData.cleanup()
  }
})

test('a rental unit is described and the booking window shows it', async () => {
  test.setTimeout(120_000)
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'rental' }))
  const h = await launchApp({ userData: userData.dir })
  const { page } = h
  try {
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await nav.getByRole('link', { name: 'Unterkünfte' }).click({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Talblick' }).click()
    // The unit's own window: no company, genres or territory, but size, rooms and equipment
    await page.getByRole('button', { name: 'Bearbeiten' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Unterkunft bearbeiten' })
    await expect(dialog.getByText('Genre')).toHaveCount(0)
    await expect(dialog.getByText('Firma')).toHaveCount(0)
    await dialog.getByLabel('Größe (m²)').fill('42')
    await dialog.getByLabel('Schlafzimmer').fill('1')
    await dialog.getByLabel('Betten').fill('2')
    await dialog.getByRole('button', { name: 'Sauna' }).click()
    await dialog.getByRole('radio', { name: 'Alpenrose' }).click()
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    const description = page.locator('section', {
      has: page.getByRole('heading', { name: 'Beschreibung' })
    })
    await expect(description.getByText('42 m²')).toBeVisible()
    await expect(description.getByText('Sauna')).toBeVisible()
    // The picked colour on the unit's dot
    await expect(page.locator('h1 span[aria-hidden]').first()).toHaveCSS(
      'background-color',
      'rgb(163, 58, 98)'
    )

    // A new unit from the list
    await nav.getByRole('link', { name: 'Unterkünfte' }).click()
    await page.getByRole('button', { name: '+ Neue Unterkunft' }).click()
    const create = page.getByRole('dialog', { name: 'Neue Unterkunft' })
    await create.getByLabel('Name *').fill('Gipfelstube')
    await create.getByRole('radio', { name: 'Zimmer' }).click()
    await create.getByLabel('Gäste insgesamt').fill('2')
    await create.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('heading', { name: 'Gipfelstube', level: 1 })).toBeVisible()
    await expect(page.getByText(/Zimmer, 2 Gäste/)).toBeVisible()

    await nav.getByRole('link', { name: 'Heute' }).click()
    await page.getByRole('button', { name: 'Neue Buchung' }).first().click()
    await expect(
      page.getByRole('dialog', { name: 'Neue Buchung' }).getByRole('radio', { name: /Talblick/ })
    ).toContainText('42 m²')
  } finally {
    await h.close()
    userData.cleanup()
  }
})
