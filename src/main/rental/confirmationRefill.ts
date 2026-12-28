// Branchenprofil (clone), rental edition: bookings imported before 2026.12.11 lack what the reader
// did not know then (portal, pets, Kurbeitrag, the letter itself). They are completed from the
// letters still in the mailbox; only gaps are filled, nothing entered since is overwritten.

import { getSqlite } from '../db'
import { mailClient } from '../mailclient/MailClientService'
import type { AccountSummary, MessageDetail, SearchResult } from '../mailclient/core/types'
import type { ReceiptSource } from '../api/schemas/receipt.schema'
import { readSourceFile } from '../api/sourceFiles'
import { pdfText } from '../einvoice/pdfText'
import { keepOriginal, matchConfirmation, type ConfirmationMatch } from './RentalBookingService'
import { getStay, saveStay, setPrice } from './RentalStayService'

export type RefillCandidate = { id: number; name: string; arrival: string }
export type RefillResult = {
  updated: number
  /** The mailbox could not be read (completely): another try may find more */
  mailError: boolean
  /** Bookings whose letter says other dates or guests than stored; left as they are */
  differing: number[]
}

/** Imported by the old reader (its note tells) and without the letter so far */
export function refillCandidates(): RefillCandidate[] {
  return getSqlite()
    .prepare(
      `SELECT d.id, d.name, d.date AS arrival FROM deal_memo d
       JOIN rental_stay s ON s.deal_memo_id = d.id
       WHERE d.status != 'cancelled'
         AND (d.notes LIKE '%Aus Buchungsbestätigung übernommen.%'
              OR d.notes LIKE '%Taken over from a booking confirmation.%')
         AND NOT EXISTS (SELECT 1 FROM document o WHERE o.owner_type = 'event'
              AND o.owner_id = d.id AND o.document_type = 'booking_confirmation')
       ORDER BY d.date`
    )
    .all() as RefillCandidate[]
}

/** The Kurbeitrag the old reader wrote into the notes ("34,40 €", "€34.40"), in cents */
export function taxFromNotes(notes: string): number | null {
  const amount =
    /(?:Kurbeitrag laut Bestätigung|Visitor tax as confirmed): *([^\n]*\d[.,]\d\d)/.exec(notes)
  return amount ? Number(amount[1].replace(/\D/g, '')) : null
}

/** Fills the gaps of a stored stay; false when the letter tells of another stay */
export function fillFromLetter(dealMemoId: number, letter: ConfirmationMatch): boolean {
  const stay = getStay(dealMemoId)!
  if (
    stay.departure !== letter.departure ||
    stay.adults !== letter.adults ||
    stay.childrenAges.length !== letter.childrenAges.length
  ) {
    return false
  }
  getSqlite().transaction(() => {
    saveStay(dealMemoId, {
      departure: stay.departure,
      adults: stay.adults,
      childrenAges: stay.childrenAges,
      pets: stay.pets || letter.pets,
      // The old reader always put the tourism portal
      channel: stay.channel === 'feratel' ? (letter.channel ?? stay.channel) : stay.channel,
      channelRef: stay.channelRef
    })
    const gross = stay.grossCents ?? letter.priceCents
    setPrice(dealMemoId, gross, {
      ...(stay.taxCents === null ? { taxCents: letter.taxCents } : {}),
      // Part of the letter's price, so not of another one agreed since
      ...(stay.petFeeCents === null && gross === letter.priceCents
        ? { petFeeCents: letter.petFeeCents }
        : {})
    })
  })()
  return true
}

type Found = { letter: ConfirmationMatch; source: ReceiptSource }

/** The newest letter of a booking among one account's mails that name the guest */
async function findLetter(
  booking: RefillCandidate,
  accountId: string,
  onError: () => void
): Promise<Found | null> {
  const guest = getSqlite()
    .prepare('SELECT b.name FROM deal_memo d JOIN band b ON b.id = d.band_id WHERE d.id = ?')
    .get(booking.id) as { name: string }
  // shortcut: the 20 newest mails with an attachment, raise it if regular guests are missed
  const filters = { query: guest.name.trim().split(/\s+/).pop(), hasAttachment: true, limit: 20 }
  const { items } = (await mailClient.call('search', [filters, accountId])) as SearchResult
  for (const item of items) {
    try {
      let mail = (await mailClient.call('getMessage', [item.id, accountId])) as MessageDetail
      if (!mail.complete) {
        mail = (await mailClient.call('completeMessage', [item.id, accountId])) as MessageDetail
      }
      for (const part of mail.attachments) {
        if (!/\.pdf$/i.test(part.filename)) continue
        const source: ReceiptSource = {
          kind: 'attachment',
          accountId,
          messageId: item.id,
          partId: part.partId,
          storeMessageId: mail.messageId
        }
        const { bytes } = await readSourceFile(source, ['pdf'], '')
        // Any other PDF, or a broken one, is not the letter
        const letter = matchConfirmation(await pdfText(bytes).catch(() => ''))
        if (letter?.duplicate?.sameGuest && letter.duplicate.id === booking.id) {
          return { letter, source }
        }
      }
    } catch (error) {
      console.error('Buchungsbestätigung in einer E-Mail nicht lesbar:', error)
      onError()
    }
  }
  return null
}

/** Completes the bookings imported before, from their mails and else from their notes */
export async function refillBookings(): Promise<RefillResult> {
  const result: RefillResult = { updated: 0, mailError: false, differing: [] }
  const failed = (): void => void (result.mailError = true)
  const accounts = await (mailClient.call('listAccounts', []) as Promise<AccountSummary[]>).catch(
    () => {
      failed()
      return []
    }
  )
  for (const booking of refillCandidates()) {
    let found: Found | null = null
    for (const account of accounts) {
      found ??= await findLetter(booking, account.id, failed).catch(() => {
        failed()
        return null
      })
    }
    if (found && fillFromLetter(booking.id, found.letter)) {
      if (!(await keepOriginal(booking.id, found.source))) failed()
      result.updated++
      continue
    }
    if (found) result.differing.push(booking.id)
    const { notes } = getSqlite()
      .prepare('SELECT notes FROM deal_memo WHERE id = ?')
      .get(booking.id) as { notes: string | null }
    const tax = taxFromNotes(notes ?? '')
    const stay = getStay(booking.id)!
    if (tax !== null && stay.taxCents === null) {
      setPrice(booking.id, stay.grossCents, { taxCents: tax })
      result.updated++
    }
  }
  return result
}
