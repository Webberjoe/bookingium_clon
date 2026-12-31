// E2E Branchenprofil (clone): the construction edition - the start page's projects, schedule,
// costs, people and notes of a project, and a note linked to a Vorgang found from both sides.
import { test, expect } from '@playwright/test'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { createTestUserData, launchApp } from './helpers/launch'

test('a building project with schedule, costs, people and linked notes', async () => {
  test.setTimeout(120_000)
  const userData = createTestUserData()
  writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition: 'construction' }))
  const h = await launchApp({ userData: userData.dir })
  const { page } = h
  const shot = async (name: string): Promise<void> => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: `test-results/construction-${name}.png` })
  }
  const size = (width: number, height: number) =>
    h.app.evaluate(
      ({ BrowserWindow }, to) => BrowserWindow.getAllWindows()[0].setSize(to[0], to[1]),
      [width, height]
    )
  try {
    await size(1400, 960)
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    await expect(nav.getByRole('link', { name: 'Heute' })).toBeVisible({ timeout: 20_000 })
    for (const name of ['Projekte', 'Notizen', 'Organisation', 'Auftraggeber', 'Baustellen']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
    }
    const projects = page.getByRole('region', { name: 'Laufende Projekte' })
    await expect(projects.getByText('über Budget')).toBeVisible()
    await shot('today')

    await projects.getByRole('link', { name: 'Mehrfamilienhaus Lindenhof' }).click()
    await expect(page.getByRole('heading', { name: 'Auftraggeber', exact: true })).toBeVisible()
    await shot('project')

    // Schedule: a task's window, a new to-do about it
    await page.getByRole('tab', { name: 'Termine' }).click()
    await expect(page.getByTestId('progress-line')).toBeAttached()
    await shot('schedule')
    // In the smallest window the page itself does not scroll sideways
    await size(800, 700)
    await shot('schedule-narrow')
    const wider = await page
      .getByRole('main')
      .last()
      .evaluate((main) => main.scrollWidth - main.clientWidth)
    expect(wider).toBeLessThanOrEqual(0)
    await size(1400, 960)
    await page.getByRole('radio', { name: 'Rahmenterminplan' }).click()
    await expect(page.getByText('3 Vorgänge').first()).toBeVisible()
    await shot('phases')
    await page.getByRole('radio', { name: 'Alle Vorgänge' }).click()
    await page.getByRole('button', { name: /Dachstuhl und Eindeckung/ }).click()
    await expect(page.getByRole('dialog').getByText('Baubesprechung')).toBeVisible()
    await shot('task')
    await page.getByRole('dialog').getByRole('button', { name: 'Neue Notiz' }).click()
    const dialog = page.getByRole('dialog', { name: 'Neue Notiz' })
    await dialog.getByLabel('Überschrift').fill('Kran bestellen')
    await dialog.getByLabel('Ist zu erledigen').check()
    await shot('note')
    await dialog.getByRole('button', { name: 'Speichern' }).click()
    await expect(dialog).toHaveCount(0)

    // A new task
    await page.getByRole('button', { name: 'Vorgang', exact: true }).click()
    const task = page.getByRole('dialog', { name: 'Neuer Vorgang' })
    await task.getByLabel('Vorgang', { exact: true }).fill('Blitzschutz')
    await task.getByRole('button', { name: 'Speichern' }).click()
    await expect(task.getByRole('alert')).toContainText('geplante Ende')
    await task.getByLabel('Soll: Ende').fill('2099-01-01')
    await task.getByLabel('Soll: Beginn').fill('2098-12-01')
    await task.getByRole('button', { name: 'Abbrechen' }).click()

    await page.getByRole('tab', { name: 'Kosten' }).click()
    await expect(page.getByTestId('cost-forecast')).toBeVisible()
    await shot('costs')
    await page.getByRole('button', { name: 'Innenausbau' }).click()
    const cost = page.getByRole('dialog', { name: 'Innenausbau' })
    await cost.getByLabel('Auftragssumme').fill('225.000')
    await cost.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('row', { name: /Innenausbau/ })).toContainText('+15.000')

    await page.getByRole('tab', { name: 'Organisation' }).click()
    await expect(page.getByText('in Verzug').first()).toBeVisible()
    await shot('people')
    await page.getByRole('button', { name: 'Stelle unter Atelier Probe hinzufügen' }).click()
    const place = page.getByRole('dialog', { name: 'Neue Stelle' })
    await place.getByLabel('Person oder Firma').fill('Brandschutz Muster')
    await place.getByRole('button', { name: 'Speichern' }).click()
    await expect(page.getByRole('button', { name: /^Brandschutz Muster/ })).toBeVisible()

    // The to-do about the task, found from the notes; its link opens the task
    await page.getByRole('tab', { name: 'Notizen' }).click()
    await shot('notes')
    await page.getByRole('radio', { name: 'Zu erledigen' }).click()
    // click, not check: the box changes once the answer is back
    await page.getByLabel('„Kran bestellen“ erledigt').click()
    await expect(page.getByRole('region', { name: 'Erledigt' })).toContainText('Kran bestellen')
    await page.getByRole('button', { name: 'Dachstuhl und Eindeckung' }).first().click()
    await expect(page.getByRole('dialog', { name: 'Dachstuhl und Eindeckung' })).toBeVisible()
    await page.keyboard.press('Escape')

    await nav.getByRole('link', { name: 'Notizen', exact: true }).click()
    await page.getByRole('radio', { name: 'Nach Projekt' }).click()
    await expect(page.getByRole('region', { name: 'Kein Projekt' })).toBeVisible()
    await shot('all-notes')
    await nav.getByRole('link', { name: 'Organisation', exact: true }).click()
    await expect(page.getByRole('button', { name: /Kim Beispiel/ }).first()).toBeVisible()
    await shot('company')

    // Dark: the same pages in the other set of colours
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await nav.getByRole('link', { name: 'Heute' }).click()
    await projects.getByRole('link', { name: 'Mehrfamilienhaus Lindenhof' }).click()
    await page.getByRole('tab', { name: 'Termine' }).click()
    await expect(page.getByTestId('progress-line')).toBeAttached()
    await shot('schedule-dark')
    await page.getByRole('tab', { name: 'Kosten' }).click()
    await expect(page.getByTestId('cost-forecast')).toBeVisible()
    await shot('costs-dark')
  } finally {
    await h.close()
    userData.cleanup()
  }
})
