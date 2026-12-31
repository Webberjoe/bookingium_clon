// E2E Branchenprofil (clone): the Auswertung - from the overview to one receipt, sorting a
// supplier, the filter, and the file it exports.
import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { createTestUserData, launchApp } from './helpers/launch'

test('income and expenses with filter, Kostenart and export', async () => {
  test.setTimeout(90_000)
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'construction' }))
  const h = await launchApp({ userData: userData.dir })
  const { page } = h
  const shot = async (name: string): Promise<void> => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: `test-results/finance-${name}.png` })
  }
  const size = (width: number, height: number) =>
    h.app.evaluate(
      ({ BrowserWindow }, to) => BrowserWindow.getAllWindows()[0].setSize(to[0], to[1]),
      [width, height]
    )
  try {
    await size(1500, 1300)
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await nav.getByRole('link', { name: 'Auswertung' }).click({ timeout: 20_000 })
    // Twelve months back, so the day the test runs on does not matter
    await page.getByRole('combobox', { name: 'Zeitraum' }).click()
    await page.getByRole('option', { name: 'Letzte 12 Monate' }).click()
    await expect(page.getByTestId('finance-months').getByRole('listitem')).toHaveCount(12)
    const hints = page.getByRole('region', { name: 'Hier lohnt ein Blick' })
    await expect(hints).toContainText('Hausverwaltung Probe: 11.662 € überfällig')
    await expect(hints).toContainText('Werkzeug Probe: vielleicht doppelt')
    await expect(hints).toContainText('Büropark Beispiel ist teurer geworden')
    await shot('overview')

    // A hint leads to its entries; the Kostenart chosen there sorts the supplier
    await hints.getByRole('button', { name: /noch ohne Kostenart/ }).click()
    await page.getByRole('button', { name: /^Noch ohne Kostenart/ }).click()
    await shot('unsorted')
    await page.getByRole('combobox', { name: 'Kostenart für alles von Werkzeug Probe' }).click()
    await page.getByRole('option', { name: 'Geräte und Werkzeug' }).click()
    await expect(
      page.getByRole('combobox', { name: 'Kostenart für alles von Werkzeug Probe' })
    ).toHaveCount(0)
    await page.getByRole('button', { name: 'Filter aufheben' }).click()
    const tools = page.getByRole('button', { name: /^Geräte und Werkzeug/ })
    await expect(tools).toContainText('1.698 €')
    await tools.click()
    await shot('expenses')

    // To the receipt and back to the same view
    await page.getByRole('link', { name: 'Werkzeug Probe' }).first().click()
    const receipt = page.getByRole('dialog')
    await expect(receipt.getByText('Wie beim Lieferanten')).toBeVisible()
    await shot('receipt')
    await page.keyboard.press('Escape')
    await page.goBack()
    await expect(tools).toBeVisible()

    await page.getByRole('tab', { name: 'Einnahmen' }).click()
    await expect(page.getByRole('button', { name: /^Wohnbau Muster GmbH/ })).toBeVisible()
    await shot('income')
    const path = join(userData.dir, 'auswertung.csv')
    await h.app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = (async () => ({ canceled: false, filePath })) as never
    }, path)
    await page.getByRole('button', { name: 'Einzelposten exportieren' }).click()
    await expect(page.getByText(/exportiert/)).toBeVisible()
    const csv = readFileSync(path, 'utf8')
    expect(csv).toContain('Hausverwaltung Probe')
    expect(csv).not.toContain('Werkzeug Probe')

    await page.getByRole('tab', { name: 'Projekte' }).click()
    await expect(page.getByRole('heading', { name: 'Auswertung' })).toBeVisible()
    await shot('projects')

    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await page.getByRole('tab', { name: 'Übersicht' }).click()
    await expect(page.getByTestId('finance-months')).toBeVisible()
    await shot('dark')
    await size(900, 1300)
    await shot('narrow')
  } finally {
    await h.close()
    userData.cleanup()
  }
})
