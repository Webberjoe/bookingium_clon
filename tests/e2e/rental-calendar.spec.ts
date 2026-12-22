// E2E Branchenprofil (clone), rental edition: a night taken on a portal shows up as missing here
// and is entered with its dates; a blocked period shows in the plan, and booking over it asks.
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { test, expect } from '@playwright/test'
import { createTestUserData, launchApp } from './helpers/launch'

const inDays = (days: number): string => {
  const day = new Date()
  day.setDate(day.getDate() + days)
  return day.toISOString().slice(0, 10)
}

test('a portal’s nights and a blocked period', async () => {
  test.setTimeout(120_000)
  const [from, until] = [inDays(200), inDays(203)]
  let booked = true
  const server = createServer((_request, response) =>
    response.end(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        ...(booked
          ? [
              'BEGIN:VEVENT',
              'UID:1@portal.example.test',
              `DTSTART;VALUE=DATE:${from.replaceAll('-', '')}`,
              `DTEND;VALUE=DATE:${until.replaceAll('-', '')}`,
              'SUMMARY:CLOSED - Not available',
              'END:VEVENT'
            ]
          : []),
        'END:VCALENDAR'
      ].join('\r\n')
    )
  )
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready))
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'rental' }))
  const h = await launchApp({ userData: userData.dir })
  const { page } = h
  try {
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await nav.getByRole('link', { name: 'Unterkünfte' }).click({ timeout: 20_000 })
    await page.getByRole('main').getByText('Bergblick').first().click()

    const section = page.locator('section', {
      has: page.getByRole('heading', { name: 'Sperrzeiten und Portale' })
    })
    await section.getByRole('button', { name: 'Booking.com' }).click()
    await section
      .getByLabel(/Kalender-Adresse/)
      .fill(`http://127.0.0.1:${(server.address() as AddressInfo).port}/a.ics`)
    await section.getByRole('button', { name: 'Verbinden' }).click()
    await expect(section.getByText(/Zuletzt gelesen/)).toBeVisible({ timeout: 15_000 })

    await section.getByRole('button', { name: 'Sperrzeit eintragen' }).click()
    const block = page.getByRole('dialog', { name: 'Sperrzeit eintragen' })
    await block.getByLabel('Gesperrt ab').fill(inDays(210))
    await block.getByLabel('Wieder frei ab').fill(inDays(215))
    await block.getByLabel('Grund (optional)').fill('Renovierung')
    await block.getByRole('button', { name: 'Speichern' }).click()
    await expect(section.getByText('Renovierung')).toBeVisible()
    await section.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'test-results/rental-calendar-unit.png' })

    // The portal's nights are reported on the start page, and entered with their dates
    await nav.getByRole('link', { name: 'Heute' }).click()
    const gaps = page.locator('section', {
      has: page.getByRole('heading', { name: /Auf den Portalen belegt/ })
    })
    await expect(gaps.getByText('Bergblick')).toBeVisible()
    await page.screenshot({ path: 'test-results/rental-calendar-gaps.png' })
    await gaps.getByRole('button', { name: 'Buchung eintragen' }).click()
    const dialog = page.getByRole('dialog', { name: 'Neue Buchung' })
    await expect(dialog.getByLabel('Anreise')).toHaveValue(from)
    await expect(dialog.getByLabel('Abreise')).toHaveValue(until)
    await expect(dialog.getByRole('radio', { name: 'Booking.com' })).toBeChecked()

    // Moved over the blocked period, saving asks first
    await dialog.getByLabel('Anreise').fill(inDays(212))
    await dialog.getByLabel('Abreise').fill(inDays(217))
    await expect(dialog.getByRole('alert')).toContainText('Sperrzeit: Renovierung')
    await dialog.getByRole('combobox').filter({ hasText: 'Gast suchen…' }).click()
    await page.getByRole('option', { name: /Anna Beispiel/ }).click()
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()
    const question = page.getByRole('dialog', { name: 'Doppelt belegen?' })
    await question.getByRole('button', { name: 'Abbrechen' }).click()

    await dialog.getByLabel('Anreise').fill(from)
    await dialog.getByLabel('Abreise').fill(until)
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()
    await expect(page.getByRole('heading', { name: 'Anna Beispiel', level: 1 })).toBeVisible({
      timeout: 15_000
    })
    await nav.getByRole('link', { name: 'Heute' }).click()
    await expect(page.getByRole('heading', { name: 'Heute im Haus' })).toBeVisible()
    await expect(gaps).toHaveCount(0)

    // The portal lists it no more: reported, and nothing is cancelled by itself
    const unitPage = async (): Promise<void> => {
      await nav.getByRole('link', { name: 'Unterkünfte' }).click()
      await page.getByRole('main').getByText('Bergblick').first().click()
      await section.getByRole('button', { name: 'Jetzt abgleichen' }).click()
      await page.waitForTimeout(1000)
    }
    await unitPage()
    booked = false
    await unitPage()
    await nav.getByRole('link', { name: 'Heute' }).click()
    const losses = page.locator('section', {
      has: page.getByRole('heading', { name: 'Auf dem Portal nicht mehr belegt' })
    })
    await expect(losses.getByText(/Anna Beispiel/)).toBeVisible()
    await losses.screenshot({ path: 'test-results/rental-losses.png' })
    await losses.getByRole('button', { name: 'Buchung gilt weiter' }).click()
    await expect(losses).toHaveCount(0)

    // Who leaves when, to tick and to pass on; and the year in numbers
    await nav.getByRole('link', { name: 'Belegungsplan' }).click()
    await page.getByRole('tab', { name: 'Putzplan' }).click()
    const cleaned = page.getByRole('main').getByRole('checkbox').first()
    await cleaned.click()
    await expect(cleaned).toBeChecked()
    await page.screenshot({ path: 'test-results/rental-cleaning.png', fullPage: true })
    await page.getByRole('tab', { name: 'Auswertung' }).click()
    await expect(page.getByRole('heading', { name: 'Kurbeitrag je Monat' })).toBeVisible()
    await page.screenshot({ path: 'test-results/rental-report.png', fullPage: true })
  } finally {
    await h.close()
    server.close()
    userData.cleanup()
  }
})
