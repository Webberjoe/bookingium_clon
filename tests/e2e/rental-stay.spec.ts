// E2E Branchenprofil (clone), rental edition: a booking is entered with its stay on one screen,
// its page shows arrival to departure, guests and channel, the Meldeschein is ticked there, and
// a second booking of the same unit that shares a night is flagged before it is saved.
import { writeFileSync } from 'fs'
import { join } from 'path'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createTestUserData, launchApp } from './helpers/launch'

async function startBooking(page: Page, arrival: string, departure: string): Promise<Locator> {
  await page.getByRole('button', { name: '+ Neue Buchung' }).click()
  const dialog = page.getByRole('dialog', { name: 'Neue Buchung' })
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await dialog.getByRole('radio', { name: 'Bergblick' }).click()
  await dialog.getByLabel('Anreise').fill(arrival)
  await dialog.getByLabel('Abreise').fill(departure)
  return dialog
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

    // A booking from Booking.com, with two children
    let dialog = await startBooking(h.page, '2031-02-06', '2031-02-13')
    await expect(dialog.getByText('7 Nächte')).toBeVisible()
    await dialog.getByRole('button', { name: 'Kinder: mehr' }).click()
    await dialog.getByRole('button', { name: 'Kinder: mehr' }).click()
    await dialog.getByLabel('Alter von Kind 1').fill('4')
    await dialog.getByLabel('Alter von Kind 2').fill('9')
    await dialog.getByRole('radio', { name: 'Booking.com' }).click()
    await dialog.getByLabel('Buchungsnummer (falls vorhanden)').fill('Beispiel-1')
    await dialog.getByRole('combobox').filter({ hasText: 'Gast suchen…' }).click()
    await h.page.getByRole('option', { name: /Anna Beispiel/ }).click()
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })

    // The new booking opens: its page shows the stay
    await expect(h.page.getByRole('heading', { name: 'Anna Beispiel', level: 1 })).toBeVisible({
      timeout: 15_000
    })
    const stay = h.page.locator('section', {
      has: h.page.getByRole('heading', { name: 'Aufenthalt' })
    })
    await expect(stay.getByText('06.02.2031 – 13.02.2031')).toBeVisible()
    await expect(stay.getByText('7 Nächte')).toBeVisible()
    await expect(stay.getByText('2 Erwachsene, 2 Kinder (4, 9)')).toBeVisible()
    await expect(stay.getByText('Booking.com')).toBeVisible()
    // The Meldeschein is ticked in the to-do list
    const registered = h.page.getByRole('checkbox', { name: /Meldeschein ausgefüllt/ })
    await registered.check()
    await expect(registered).toBeChecked()
    await h.page.screenshot({ path: 'test-results/rental-stay-booking.png' })

    // A second booking of the same unit, arriving during the first stay
    await nav.getByRole('link', { name: 'Buchungen' }).click()
    dialog = await startBooking(h.page, '2031-02-10', '2031-02-12')
    const warning = dialog.getByRole('alert').filter({ hasText: 'schon belegt' })
    await expect(warning).toBeVisible({ timeout: 15_000 })
    await expect(warning).toContainText('Anna Beispiel')
    await h.page.screenshot({ path: 'test-results/rental-stay-overlap.png' })

    // Entered as a direct booking next to it: the confirmation says how to pay
    await dialog.getByLabel('Anreise').fill('2031-02-13')
    await dialog.getByLabel('Abreise').fill('2031-02-16')
    await dialog.getByRole('radio', { name: 'Direkt' }).click()
    await dialog.getByRole('combobox').filter({ hasText: 'Gast suchen…' }).click()
    await h.page.getByRole('option', { name: /Anna Beispiel/ }).click()
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await h.page.getByRole('button', { name: 'Buchungsbestätigung' }).click()
    await expect(h.page.getByTestId('letter-payment')).toContainText('IBAN')
    await expect(h.page.getByTestId('payment-qr')).toHaveCount(1)
    // The screen shows the real print pages: one of them
    await expect(h.page.getByText(/A4 · 1 Seite /)).toBeVisible({ timeout: 15_000 })
    await expect(h.page.locator('[data-testid="print-pages"] canvas').first()).toBeVisible({
      timeout: 15_000
    })
    await h.page.screenshot({ path: 'test-results/rental-letter-payment.png', fullPage: true })
    await h.page.getByRole('button', { name: 'Zurück', exact: true }).click()

    // Cancelled with a fee: it stays, and the fee is still to be billed
    await h.page.getByRole('button', { name: 'Weitere Aktionen' }).click()
    await h.page.getByRole('menuitem', { name: 'Stornieren…' }).click()
    const cancel = h.page.getByRole('dialog', { name: 'Buchung stornieren?' })
    await cancel.getByLabel('Stornogebühr (€, inkl. MwSt.)').fill('120')
    await h.page.screenshot({ path: 'test-results/rental-cancel.png' })
    await cancel.getByRole('button', { name: 'Stornieren' }).click()
    await expect(h.page.getByText('Diese Buchung ist storniert.')).toBeVisible()
    await nav.getByRole('link', { name: 'Heute' }).click()
    await expect(h.page.getByText(/Stornogebühr 120,00\s€ noch nicht/)).toBeVisible()
  } finally {
    await h?.close()
    userData.cleanup()
  }
})
