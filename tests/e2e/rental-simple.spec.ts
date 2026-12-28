// E2E Branchenprofil (clone): the simple rental edition. The menu shows the main pages only; a
// booking is entered on one screen with a new guest; its page shows what is to do; no page
// speaks of bands, shows or deals; and an empty computer starts with the setup assistant.
import { test, expect, type Page } from '@playwright/test'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { createTestUserData, launchApp } from './helpers/launch'

const MUSIC_WORDS =
  /\b(LoPro|Band|Bands|Show|Shows|Event|Events|Deal|Club|Festival|Tour|Gagen?|Acts?|Veranstalter)\b/

async function expectNoMusicWords(page: Page): Promise<void> {
  const text = await page.locator('main').innerText()
  expect(text.match(MUSIC_WORDS)?.[0] ?? null).toBeNull()
}

const inDays = (days: number): string => {
  const day = new Date()
  day.setDate(day.getDate() + days)
  return day.toISOString().slice(0, 10)
}

test('a booking on one screen, its to-dos, and pages without music words', async () => {
  test.setTimeout(120_000)
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'rental' }))
  const h = await launchApp({ userData: userData.dir })
  const { page } = h
  try {
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await expect(nav.getByRole('link', { name: 'Heute' })).toBeVisible({ timeout: 20_000 })
    for (const name of ['Belegungsplan', 'Buchungen', 'Gäste', 'Rechnungen', 'Unterkünfte']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
    }
    // The rest waits under "Weitere Bereiche"
    await expect(nav.getByRole('link', { name: 'Kalender' })).toHaveCount(0)
    await nav.getByRole('button', { name: 'Weitere Bereiche' }).click()
    await expect(nav.getByRole('link', { name: 'Kalender' })).toBeVisible()

    // The start page: today's arrival from the demo data
    await nav.getByRole('link', { name: 'Heute' }).click()
    await expect(page.getByRole('heading', { name: 'Heute im Haus' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Familie Muster/ }).first()).toBeVisible()
    await expectNoMusicWords(page)

    // A booking on one screen, with a guest added on the way
    await page.getByRole('button', { name: 'Neue Buchung' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Neue Buchung' })
    await dialog.getByRole('radio', { name: 'Talblick' }).click()
    await dialog.getByLabel('Anreise').fill(inDays(40))
    await dialog.getByLabel('Abreise').fill(inDays(43))
    await expect(dialog.getByText('3 Nächte')).toBeVisible()
    await dialog.getByRole('radio', { name: 'Booking.com' }).click()
    await expect(dialog.getByText(/Laut Preisliste: 240,00/)).toBeVisible()
    await dialog.getByRole('button', { name: '+ Neuen Gast anlegen' }).click()
    const guestDialog = page.getByRole('dialog', { name: 'Neuer Gast' })
    await guestDialog.getByLabel('Name *').fill('Familie Probe')
    await guestDialog.getByLabel('Ort').fill('Augsburg')
    await guestDialog.getByRole('button', { name: 'Gast anlegen' }).click()
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()

    // Its page: who, where, when, and what is to do
    await expect(page.getByRole('heading', { name: 'Familie Probe', level: 1 })).toBeVisible({
      timeout: 15_000
    })
    await expect(page.getByText('Bezahlt über Booking.com')).toBeVisible()
    await expect(page.getByTestId('cost-breakdown')).toContainText('240,00 €')
    const arrival = page.getByRole('checkbox', { name: /Ankunftszeit vereinbart/ })
    await arrival.check()
    await expect(arrival).toBeChecked()
    await expectNoMusicWords(page)

    for (const name of ['Belegungsplan', 'Buchungen', 'Gäste']) {
      await nav.getByRole('link', { name, exact: true }).click()
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
      await expectNoMusicWords(page)
    }
    await page.getByRole('button', { name: 'Familie Probe' }).click()
    await expect(page.getByText('Augsburg')).toBeVisible()
    await expectNoMusicWords(page)
  } finally {
    await h.close()
    userData.cleanup()
  }
})

test('an empty computer starts with the industry and the setup of the house', async () => {
  test.setTimeout(120_000)
  const userData = createTestUserData()
  process.env.BOOKINGIUM_NO_SEED = '1'
  const h = await launchApp({ userData: userData.dir })
  delete process.env.BOOKINGIUM_NO_SEED
  const { page } = h
  try {
    const welcome = page.getByRole('dialog', { name: 'Willkommen bei Bookingium' })
    await expect(welcome).toBeVisible({ timeout: 20_000 })
    await welcome.getByRole('radio', { name: /Vermietung/ }).click()
    await welcome.getByRole('button', { name: 'Weiter', exact: true }).click()

    // The window reloads in the rental edition and asks for the house
    const host = page.getByRole('dialog', { name: 'Ihre Daten für die Rechnungen' })
    await expect(host).toBeVisible({ timeout: 20_000 })
    await host.getByLabel('Name *').fill('Haus Beispiel')
    await host.getByRole('button', { name: 'Weiter', exact: true }).click()
    const units = page.getByRole('dialog', { name: 'Ihre Ferienwohnungen und Zimmer' })
    await units.getByLabel('Name').fill('Bergblick')
    await units.getByLabel('Höchstens Gäste').fill('4')
    await units.getByLabel('Preis pro Person und Nacht (€)').fill('35')
    await units.getByRole('button', { name: 'Weiter', exact: true }).click()
    const channels = page.getByRole('dialog', { name: 'Wo werden Sie gebucht?' })
    await channels.getByRole('checkbox', { name: 'Booking.com' }).check()
    await channels.getByRole('button', { name: 'Fertig' }).click()

    // Done: the start page shows the last first step, the first booking
    await expect(page.getByText('Erste Schritte')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Die erste Buchung eintragen')).toBeVisible()
    await page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('link', { name: 'Unterkünfte' })
      .click()
    await expect(page.getByText('Bergblick')).toBeVisible()
  } finally {
    await h.close()
    userData.cleanup()
  }
})
