// E2E Branchenprofil (clone): switching to the general and the rental edition in Einstellungen › Allgemein
// opens its own data with the general wording (Kunden, Aufträge, Einsatzorte) and without the
// music modules, the choice survives a restart, and switching back shows the music app again.
import { test, expect } from '@playwright/test'
import { createTestUserData, launchApp } from './helpers/launch'

test('switches to the general edition and back', async () => {
  const userData = createTestUserData()
  try {
    let h = await launchApp({ userData: userData.dir })
    const nav = (): ReturnType<typeof h.page.getByRole> =>
      h.page.getByRole('navigation', { name: 'Hauptnavigation' })

    // Every industry has its own data folder, so the app closes and starts again with it. Here the
    // test starts it: it could not follow the new process
    const switchTo = async (): Promise<void> => {
      const closed = h.app.waitForEvent('close')
      await h.page.getByRole('dialog').getByRole('button', { name: 'Branche wechseln' }).click()
      await closed
      h = await launchApp({ userData: userData.dir })
    }

    await expect(nav().getByRole('link', { name: 'Bands' })).toBeVisible({ timeout: 15_000 })
    await nav().getByRole('link', { name: 'Einstellungen' }).click()
    await h.page.getByRole('radio', { name: 'Allgemein' }).click()
    await switchTo()

    // The general wording, without the music pages
    await expect(nav().getByRole('link', { name: 'Kunden' })).toBeVisible({ timeout: 15_000 })
    await expect(nav().getByRole('link', { name: 'Aufträge' })).toBeVisible()
    await expect(nav().getByRole('link', { name: 'Einsatzorte' })).toBeVisible()
    for (const hidden of ['Bands', 'Events', 'Festivals', 'Hotels', 'Touren', 'Releases']) {
      await expect(nav().getByRole('link', { name: hidden, exact: true })).toHaveCount(0)
    }

    // A page speaks the general wording too, from t() and from TERMS
    await nav().getByRole('link', { name: 'Aufträge' }).click()
    await expect(h.page.getByText('Aufträge verwalten.', { exact: true })).toBeVisible({
      timeout: 15_000
    })
    await expect(h.page.getByRole('button', { name: /Agenturbuchungen/ })).toHaveCount(0)
    await h.page.screenshot({ path: 'test-results/edition-general-events.png' })

    // Still the general edition after a restart on the same data folder
    await h.close()
    h = await launchApp({ userData: userData.dir })
    await expect(nav().getByRole('link', { name: 'Kunden' })).toBeVisible({ timeout: 15_000 })

    // The rental edition: guests, bookings, properties
    await nav().getByRole('link', { name: 'Einstellungen' }).click()
    await h.page.getByRole('radio', { name: 'Vermietung' }).click()
    await switchTo()
    await expect(nav().getByRole('link', { name: 'Gäste' })).toBeVisible({ timeout: 15_000 })
    await expect(nav().getByRole('link', { name: 'Buchungen' })).toBeVisible()
    await expect(nav().getByRole('link', { name: 'Unterkünfte' })).toBeVisible()
    await nav().getByRole('link', { name: 'Buchungen' }).click()
    await expect(h.page.getByRole('button', { name: '+ Neue Buchung' })).toBeVisible({
      timeout: 15_000
    })
    await h.page.screenshot({ path: 'test-results/edition-rental-bookings.png' })

    // And back to music
    await nav().getByRole('link', { name: 'Einstellungen' }).click()
    await h.page.getByRole('radio', { name: 'Musik' }).click()
    await switchTo()
    await expect(nav().getByRole('link', { name: 'Bands' })).toBeVisible({ timeout: 15_000 })
    await h.close()
  } finally {
    userData.cleanup()
  }
})
