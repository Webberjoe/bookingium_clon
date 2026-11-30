// E2E Branchenprofil (clone), rental edition: a phone booking is created with its stay in the
// wizard, its page shows arrival to departure, guests and channel, and a second booking of the
// same unit that shares a night is flagged before it is created.
import { writeFileSync } from 'fs'
import { join } from 'path'
import { test, expect, type Page } from '@playwright/test'
import { createTestUserData, launchApp } from './helpers/launch'

async function startBooking(page: Page, name: string, arrival: string) {
  await page.getByRole('button', { name: '+ Neue Buchung' }).click()
  const wizard = page.getByRole('dialog', { name: 'Neue Buchung anlegen' })
  await expect(wizard).toBeVisible({ timeout: 15_000 })
  await wizard.getByLabel('Buchungsname').fill(name)
  await wizard.getByLabel('Datum').fill(arrival)
  await wizard.getByRole('combobox').filter({ hasText: 'Gast auswählen…' }).click()
  await page.getByRole('option').first().click()
  await wizard.getByRole('combobox').filter({ hasText: 'Unterkunft auswählen…' }).click()
  await page.getByRole('option').first().click()
  await wizard.getByRole('button', { name: 'Weiter' }).click()
  return wizard
}

test('a rental booking keeps its stay and warns about an overlap', async () => {
  const userData = createTestUserData()
  // The edition is a file in the data folder, read before the first window
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'rental' }))
  let h: Awaited<ReturnType<typeof launchApp>> | null = null
  try {
    h = await launchApp({ userData: userData.dir })
    const nav = h.page.getByRole('navigation', { name: 'Hauptnavigation' })
    await nav.getByRole('link', { name: 'Buchungen' }).click({ timeout: 15_000 })

    // A booking taken on the phone, with its stay
    let wizard = await startBooking(h.page, 'Winterwoche Muster', '2031-02-06')
    await wizard.getByLabel('Abreise').fill('2031-02-13')
    await expect(wizard.getByText('Anreise 06.02.2031 · 7 Nächte')).toBeVisible()
    await wizard.getByLabel('Alter der Kinder').fill('4, 9')
    await wizard.getByRole('combobox', { name: 'Kanal' }).click()
    await h.page.getByRole('option', { name: 'Booking.com' }).click()
    await wizard.getByLabel('Buchungsnummer').fill('Beispiel-1')
    await wizard.getByRole('button', { name: 'Weiter' }).click()
    await wizard.getByRole('button', { name: 'Buchung anlegen' }).click()
    await expect(wizard).toBeHidden({ timeout: 15_000 })

    // The wizard opens the new booking: its page shows the stay
    const stay = h.page.locator('section', {
      has: h.page.getByRole('heading', { name: 'Aufenthalt' })
    })
    await expect(stay.getByText('06.02.2031 – 13.02.2031')).toBeVisible({ timeout: 15_000 })
    await expect(stay.getByText('7 Nächte')).toBeVisible()
    await expect(stay.getByText('2 Erwachsene, 2 Kinder (4, 9)')).toBeVisible()
    await expect(stay.getByText('Booking.com')).toBeVisible()
    // Meldeschein and blocking are ticked on the stay
    const registered = stay.getByRole('switch', { name: 'Meldeschein ausgefüllt' })
    await registered.click()
    await expect(registered).toBeChecked()
    await h.page.screenshot({ path: 'test-results/rental-stay-booking.png' })

    // A second booking of the same unit, arriving during the first stay
    await nav.getByRole('link', { name: 'Buchungen' }).click()
    wizard = await startBooking(h.page, 'Überlapp Muster', '2031-02-10')
    await wizard.getByLabel('Abreise').fill('2031-02-12')
    const warning = wizard.getByRole('alert')
    await expect(warning).toContainText('Überschneidung', { timeout: 15_000 })
    await expect(warning).toContainText('Winterwoche Muster')
    await h.page.screenshot({ path: 'test-results/rental-stay-overlap.png' })
  } finally {
    await h?.close()
    userData.cleanup()
  }
})
