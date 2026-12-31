// E2E Branchenprofil (clone): the construction edition's calendar with its Kalenderwochen, what a
// company and a customer are linked to, and the sample data kept apart from the user's own.
import { test, expect } from '@playwright/test'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { addDays, format, getISOWeek } from 'date-fns'
import { createTestUserData, launchApp } from './helpers/launch'

test('calendar, linked records and sample data of the construction edition', async () => {
  test.setTimeout(120_000)
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'construction' }))
  let h = await launchApp({ userData: userData.dir })
  const nav = () => h.page.getByRole('navigation', { name: 'Hauptnavigation' })
  const shot = async (name: string): Promise<void> => {
    await h.page.waitForTimeout(400)
    await h.page.screenshot({ path: `test-results/samples-${name}.png` })
  }
  const size = (width: number, height: number) =>
    h.app.evaluate(
      ({ BrowserWindow }, to) => BrowserWindow.getAllWindows()[0].setSize(to[0], to[1]),
      [width, height]
    )
  try {
    await size(1500, 1000)
    const { page } = h
    await nav().getByRole('link', { name: 'Kalender' }).click({ timeout: 20_000 })
    const grid = page.getByTestId('calendar-grid')
    const today = new Date()
    const week = grid.getByRole('button', { name: `Kalenderwoche ${getISOWeek(today)}` })
    await expect(week).toBeVisible()
    await expect(grid.getByRole('button', { name: /Beginn: |Ende: / }).first()).toBeVisible()
    await shot('month')

    // The arrow keys move the day, also over the end of a month
    await grid.locator('[aria-current="date"]').focus()
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowDown')
    const later = format(addDays(today, 35), 'yyyy-MM-dd')
    await expect(grid.locator(`[data-day="${later}"]`)).toBeFocused()
    await page.getByRole('button', { name: 'Heute', exact: true }).click()

    await week.click()
    await expect(page.getByRole('heading', { name: `KW ${getISOWeek(today)}` })).toBeVisible()
    await shot('week')
    await page.getByRole('tab', { name: 'Liste' }).click()
    await shot('list')
    await page.getByRole('tab', { name: 'Monat' }).click()

    // One project: its work as bars and its appointments, nobody else's
    await page.getByRole('combobox', { name: 'Projekte anzeigen' }).click()
    await page.getByRole('option', { name: 'Mehrfamilienhaus Lindenhof' }).click()
    await page.keyboard.press('Escape')
    await expect(
      grid.getByRole('button', { name: /Dachstuhl und Eindeckung/ }).first()
    ).toBeVisible()
    await expect(grid.getByRole('button', { name: /Bauhof/ })).toHaveCount(0)
    await shot('project')
    await size(800, 700)
    await shot('narrow')
    const wider = await page
      .getByRole('main')
      .last()
      .evaluate((main) => main.scrollWidth - main.clientWidth)
    expect(wider).toBeLessThanOrEqual(0)
    await size(1500, 1000)
    await page.getByRole('button', { name: 'Filter zurücksetzen' }).click()
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await shot('dark')
    await page.evaluate(() => document.documentElement.classList.remove('dark'))

    // A company: its projects, its Beleg and a note written here
    await nav().getByRole('link', { name: 'Firmen' }).click()
    await page.getByText('Fensterbau Beispiel').first().click()
    await page.getByRole('tab', { name: /Projekte und Notizen/ }).click()
    await expect(
      page.getByRole('link', { name: 'Mehrfamilienhaus Lindenhof' }).first()
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'FB-207' })).toBeVisible()
    await page.getByRole('button', { name: 'Neue Notiz' }).click()
    const note = page.getByRole('dialog', { name: 'Neue Notiz' })
    await note.getByLabel('Überschrift').fill('Preise nachfragen')
    await shot('note')
    await note.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('button', { name: 'Preise nachfragen' })).toBeVisible()
    await shot('company')

    // Its Beleg is offered at the project's costs and entered with day and number
    await page.getByRole('link', { name: 'Mehrfamilienhaus Lindenhof' }).first().click()
    await shot('people')
    await page.getByRole('tab', { name: 'Kosten' }).click()
    const open = page.getByRole('region', { name: 'Belege von Beteiligten' })
    await expect(open).toContainText('FB-207')
    await shot('receipts')
    await open.getByRole('button', { name: 'Bei „Fenster“ eintragen' }).click()
    const invoice = page.getByRole('dialog', { name: 'Rechnung eintragen' })
    await expect(invoice.getByLabel('Rechnungsnummer')).toHaveValue('FB-207')
    await invoice.getByLabel('Betrag netto').fill('12.000')
    await invoice.getByRole('button', { name: 'Speichern' }).click()
    // Back in the cost line's window, which lists it
    await expect(page.getByRole('dialog', { name: 'Fenster' })).toContainText('FB-207')
    await page.keyboard.press('Escape')
    await expect(open).not.toContainText('FB-207')

    // The note is in the list of all notes, with the company as a link
    await nav().getByRole('link', { name: 'Notizen', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Fensterbau Beispiel' }).first()).toBeVisible()
    await nav().getByRole('link', { name: 'Auftraggeber', exact: true }).click()
    await page.getByText('Hausverwaltung Probe').first().click()
    await expect(page.getByRole('heading', { name: 'Rechnungen', exact: true })).toBeVisible()
    await expect(page.getByText('Zahlt oft spät, Abschläge früher stellen')).toBeVisible()
    await page.waitForTimeout(400)
    await page.screenshot({ path: 'test-results/samples-customer.png', fullPage: true })
    await nav().getByRole('link', { name: 'Heute' }).click()
    await shot('today')
    await nav().getByRole('link', { name: 'Projekte' }).click()
    await shot('projects')

    // Sample data: another folder, marked on every page, and back
    const switched = async (button: string): Promise<void> => {
      const closed = h.app.waitForEvent('close')
      await h.page.getByRole('button', { name: button }).first().click()
      await closed
      h = await launchApp({ userData: userData.dir })
    }
    await nav().getByRole('link', { name: 'Einstellungen' }).click()
    await shot('settings')
    await switched('Beispieldaten öffnen')
    await size(1500, 1000)
    await expect(h.page.getByText('Beispieldaten: alles hier ist erfunden.')).toBeVisible({
      timeout: 20_000
    })
    await nav().getByRole('link', { name: 'Notizen', exact: true }).click()
    await expect(h.page.getByText('Rahmenvertrag Gerüst verlängern')).toBeVisible()
    await expect(h.page.getByText('Preise nachfragen')).toHaveCount(0)
    await shot('sample-bar')
    await switched('Zurück zu meinen Daten')
    await nav().getByRole('link', { name: 'Notizen', exact: true }).click({ timeout: 20_000 })
    await expect(h.page.getByText('Preise nachfragen')).toBeVisible()
  } finally {
    await h.close().catch(() => {})
    userData.cleanup()
  }
})
