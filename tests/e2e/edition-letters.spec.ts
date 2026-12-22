// E2E Branchenprofil (clone): a booking (rental) and a job (general) offer their letter -
// Buchungsbestätigung, Angebot - as a print page with the guest or customer as recipient, the
// Anreiseinfos / Vorabklärung beside it, and the Verteiler reaches guests or customers.
import { test, expect } from '@playwright/test'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { createTestUserData, launchApp } from './helpers/launch'

const CASES = [
  {
    edition: 'rental',
    letter: 'Buchungsbestätigung',
    mail: 'Anreiseinfos senden',
    source: 'Gäste'
  },
  { edition: 'general', letter: 'Angebot', mail: 'Vorabklärung senden', source: 'Kunden' }
] as const

for (const { edition, letter, mail, source } of CASES) {
  test(`${edition}: letter, preparation mail and Verteiler source`, async () => {
    test.setTimeout(120_000)
    const userData = createTestUserData()
    writeFileSync(join(userData.dir, 'ui-edition.json'), JSON.stringify({ edition }))
    const h = await launchApp({ userData: userData.dir })
    const { page } = h
    try {
      await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible({
        timeout: 20_000
      })
      await page.evaluate(() => {
        location.hash = '#/events'
      })
      await page.locator('main tbody tr').first().click()
      await expect(page.getByRole('button', { name: mail })).toBeVisible()
      // The heading reads 'Gast · Unterkunft' until the guest is loaded
      const heading = await page.locator('main h1').first().innerText()
      const recipient = heading.split(' · ')[0].trim()

      await page.getByRole('button', { name: letter, exact: true }).click()
      // The paged document shows the printed pages as canvases; its sheet stays in the DOM
      await expect(
        page
          .locator('h1')
          .filter({ hasText: edition === 'rental' ? /^Buchungsbestätigung$/ : /^(Angebot|Offer)$/ })
          .first()
      ).toBeAttached()
      if (edition === 'rental') await expect(page.getByText(recipient).first()).toBeAttached()
      await expect(page.getByRole('button', { name: 'Per E-Mail senden' })).toBeVisible()

      await page.evaluate(() => {
        location.hash = '#/contact-lists'
      })
      await page.getByRole('button', { name: 'Filter', exact: true }).click()
      await expect(page.getByText(source, { exact: true }).first()).toBeVisible()
      await expect(page.locator('main')).not.toContainText(/\bLoPro\b/)
    } finally {
      await h.close()
    }
  })
}
