// E2E Branchenprofil (clone), rental edition: a Buchungsbestätigung (PDF) fills a booking with
// portal, dog and Kurbeitrag and is kept with it; read again it updates that booking. The year's
// report takes an entered cost off.
import { writeFileSync } from 'fs'
import { join } from 'path'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { test, expect } from '@playwright/test'
import { createTestUserData, launchApp } from './helpers/launch'

const LETTER = `Haus Beispiel * Beispielgasse 2 * 87541 Musterdorf
Frau
Anna Beispiel
Beispielweg 5
80331 Stuttgart
Musterdorf, 12. November 2030
Buchungsbestätigung
Sehr geehrte Frau Beispiel,
hiermit bestätigen wir die online Buchung über das Portal booking.com
unserer Ferienwohnung „Bergblick“ für 2 Erwachsene und 1 Kind (6 Jahre) und 1 Hund
in der Zeit vom 06.01.2031 (Anreisetag) bis 10.01.2031 (Abreisetag).
Ferienwohnung „Bergblick“ 4 Nächte 636,80 Euro
Aufpreis Hund 50,00 Euro
Kurbeitrag Erwachsene 4 x 3,30 Euro x 2 Personen 26,40 Euro
Kurbeitrag Kind 4 x 2,00 Euro 8,00 Euro
Gesamtpreis der Buchung: 721,20 Euro`

test('a confirmation becomes a booking once, and updates it the second time', async () => {
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'rental' }))
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const sheet = pdf.addPage([595, 842])
  LETTER.split('\n').forEach((line, index) =>
    sheet.drawText(line, { x: 50, y: 780 - index * 18, size: 10, font })
  )
  const path = join(userData.dir, 'Bestaetigung.pdf')
  writeFileSync(path, await pdf.save())

  let h: Awaited<ReturnType<typeof launchApp>> | null = null
  try {
    h = await launchApp({ userData: userData.dir })
    await h.app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [file] })) as never
    }, path)
    const { page } = h
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    const read = async () => {
      await nav.getByRole('link', { name: 'Buchungen' }).click({ timeout: 15_000 })
      await page.getByRole('button', { name: '+ Neue Buchung' }).click()
      const dialog = page.getByRole('dialog', { name: 'Neue Buchung' })
      await dialog.getByRole('button', { name: 'Aus Buchungsbestätigung (PDF)' }).click()
      await expect(dialog.getByLabel('Anreise')).toHaveValue('2031-01-06', { timeout: 15_000 })
      return dialog
    }

    let dialog = await read()
    await expect(dialog.getByRole('radio', { name: 'Booking.com' })).toBeChecked()
    await expect(dialog.getByLabel('davon Aufpreis Haustier')).toHaveValue('50,00')
    await expect(dialog.getByLabel('Kurbeitrag (zusätzlich)')).toHaveValue('34,40')
    await expect(dialog.getByTestId('cost-breakdown')).toContainText('721,20')
    await expect(dialog.getByTestId('cost-breakdown')).toContainText('84,40')
    await page.screenshot({ path: 'test-results/rental-confirmation-dialog.png' })
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })

    await expect(page.getByRole('heading', { name: 'Anna Beispiel', level: 1 })).toBeVisible({
      timeout: 15_000
    })
    await expect(page.getByText('2 Erwachsene, 1 Kind (6), 1 Haustier')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Bestaetigung.pdf' }).first()).toBeVisible()
    await expect(page.getByText('Kurbeitrag und Aufpreis Haustier erhalten')).toBeVisible()
    await page.screenshot({ path: 'test-results/rental-confirmation-booking.png', fullPage: true })
    const url = page.url()

    dialog = await read()
    await expect(
      dialog.getByRole('radio', { name: 'Bestehende Buchung aktualisieren' })
    ).toBeChecked()
    await page.screenshot({ path: 'test-results/rental-confirmation-update.png' })
    await dialog.getByRole('button', { name: 'Buchung aktualisieren', exact: true }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: 'Anna Beispiel', level: 1 })).toBeVisible()
    expect(page.url()).toBe(url)

    // A booking of the old reader: its note offers the completion on the start page
    const refill = page.getByRole('region', { name: 'Frühere Buchungen ergänzen' })
    await nav.getByRole('link', { name: 'Heute' }).click()
    await expect(page.getByRole('heading', { name: 'Heute im Haus' })).toBeVisible()
    await expect(refill).toBeHidden()
    await nav.getByRole('link', { name: 'Buchungen' }).click()
    await page.getByRole('button', { name: '+ Neue Buchung' }).click()
    dialog = page.getByRole('dialog', { name: 'Neue Buchung' })
    await dialog.getByRole('radio', { name: /Talblick/ }).click()
    await dialog.getByLabel('Anreise').fill('2032-02-06')
    await dialog.getByLabel('Abreise').fill('2032-02-10')
    await dialog.getByRole('combobox').filter({ hasText: 'Gast suchen…' }).click()
    await page.getByRole('option', { name: /Anna Beispiel/ }).click()
    await dialog
      .getByLabel('Notiz (optional)')
      .fill('Aus Buchungsbestätigung übernommen. Kurbeitrag laut Bestätigung: 26,40 €')
    await dialog.getByRole('button', { name: 'Buchung speichern' }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await nav.getByRole('link', { name: 'Heute' }).click()
    await expect(refill).toContainText('Anna Beispiel · Talblick')
    await page.screenshot({ path: 'test-results/rental-refill.png' })
    await refill.getByRole('button', { name: 'Aus E-Mails ergänzen' }).click()
    await expect(refill).toContainText('keine passende Bestätigung', { timeout: 15_000 })
    await page.screenshot({ path: 'test-results/rental-refill-done.png' })
    await refill.getByRole('link', { name: 'Anna Beispiel · Talblick' }).click()
    await expect(page.getByTestId('cost-breakdown')).toContainText('26,40')

    await nav.getByRole('link', { name: 'Belegungsplan' }).click()
    await page.getByRole('tab', { name: 'Auswertung' }).click()
    const year = new Date().getFullYear()
    for (let i = year; i < 2031; i++)
      await page.getByRole('button', { name: 'Nächstes Jahr' }).click()
    await page.getByRole('button', { name: '+ Webseitengebühr' }).click()
    await page.getByLabel('Höhe').fill('120')
    await page.getByRole('button', { name: 'Speichern' }).click()
    // 686.80 less 15 % of 636.80, 7 % VAT within and the website
    const profit = page.getByTestId('profit')
    await expect(profit).toContainText('-120,00')
    await expect(profit.locator('tfoot')).toContainText('426,35')
    await page.screenshot({ path: 'test-results/rental-profit.png', fullPage: true })
  } finally {
    await h?.close()
    userData.cleanup()
  }
})
