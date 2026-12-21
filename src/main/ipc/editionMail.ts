// Branchenprofil (clone): the mails of the rental and general editions, opened in bookingum's
// compose window like a contract's (documentMail.ts): a Buchungsbestätigung, Angebot or
// Auftragsbestätigung with its PDF (printed from the page that asks), and the Anreiseinfos or
// Vorabklärung without one. Recipient and text come from the stored booking, not the renderer.
import { ipcMain } from 'electron'
import { basename } from 'path'
import { container } from 'tsyringe'
import { letterOf } from '../rental/LetterService'
import {
  letterContent,
  letterMail,
  preparationMail,
  type LetterKind,
  type LetterLang
} from '../rental/letterText'
import { AdvancingService } from '../services/AdvancingService'
import { DealMemoService } from '../services/DealMemoService'
import { localIsoDate } from '../services/OpenItemsService'
import { SettingsService } from '../services/SettingsService'
import { documentSender } from '../mail/documentSender'
import { saveEmailPdf } from '../mail/emailPdf'
import { documentPdf } from './print'
import { openComposeWindow } from './documentMail'
import { failure } from './handlerUtils'

const KINDS: readonly LetterKind[] = ['confirmation', 'offer', 'order']

export function registerEditionMailIpc(): void {
  ipcMain.handle(
    'edition:letterEmail',
    async (
      event,
      { eventId, kind, lang }: { eventId: number; kind: LetterKind; lang: LetterLang }
    ) => {
      try {
        const letter = letterOf(eventId)
        if (!letter || !KINDS.includes(kind)) return { success: false, error: 'Nicht gefunden' }
        const language: LetterLang = lang === 'en' ? 'en' : 'de'
        const sender = documentSender(container.resolve(SettingsService).get())
        if ('error' in sender) return { success: false, ...sender }
        const name = letterContent(letter, kind, language).fileName
        const { pdf } = await documentPdf(event.sender, name)
        const pdfPath = await saveEmailPdf({ pdf, fileName: name, fallbackName: 'Bestaetigung' })
        const composed = await openComposeWindow({
          draft: letterMail(letter, kind, language),
          compose: {
            contract: 'letter',
            accountId: sender.account.id,
            pdfPath,
            fileName: basename(pdfPath)
          },
          record: { type: 'event', id: eventId }
        })
        // A confirmation that went out is noted where a sent contract is
        if (composed.sent && kind !== 'offer') {
          await container
            .resolve(DealMemoService)
            .updateDealMemo({ id: eventId, contractSentAt: localIsoDate() })
        }
        return { success: true, sent: composed.sent }
      } catch (error) {
        console.error('Error creating letter email:', error)
        return failure(error)
      }
    }
  )

  ipcMain.handle(
    'edition:preparationEmail',
    async (_event, { eventId, lang }: { eventId: number; lang: LetterLang }) => {
      try {
        const letter = letterOf(eventId)
        if (!letter) return { success: false, error: 'Nicht gefunden' }
        const sender = documentSender(container.resolve(SettingsService).get())
        if ('error' in sender) return { success: false, ...sender }
        const composed = await openComposeWindow({
          draft: preparationMail(letter, lang === 'en' ? 'en' : 'de'),
          compose: { advancingEventId: eventId, accountId: sender.account.id },
          record: { type: 'event', id: eventId }
        })
        // Tracked like an advancing mail: "angeschrieben" from today
        if (composed.sent) container.resolve(AdvancingService).markContacted(eventId)
        return { success: true, sent: composed.sent }
      } catch (error) {
        console.error('Error creating preparation email:', error)
        return failure(error)
      }
    }
  )
}
