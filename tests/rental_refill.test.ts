// Branchenprofil (clone): bookings imported by the old reader are completed from the letters in the
// mailbox. Only gaps are filled; no booking is added, removed or overwritten.
import 'reflect-metadata'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'

const letters = vi.hoisted(() => new Map<number, string>())
vi.mock('../src/main/einvoice/pdfText', () => ({
  pdfText: async (bytes: Uint8Array) => letters.get(bytes[0]) ?? ''
}))

import { mailClient } from '../src/main/mailclient/MailClientService'
import { createBooking } from '../src/main/rental/RentalBookingService'
import {
  refillBookings,
  refillCandidates,
  taxFromNotes
} from '../src/main/rental/confirmationRefill'
import { getStay, setPrice } from '../src/main/rental/RentalStayService'
import { createGuest } from '../src/main/rental/RentalGuestService'
import { EMPTY_GUEST, ensureRentalTables } from '../src/main/rental/stay'
import { setEdition } from '../src/main/edition/edition'

setupTestDb()

const letter = (
  name: string,
  from: string,
  until: string
) => `Haus Beispiel * Beispielgasse 2 * 87541 Musterdorf
Frau
${name}
Beispielweg 5
80331 Stuttgart
Buchungsbestätigung
hiermit bestätigen wir die online Buchung über das Portal booking.com
unserer Ferienwohnung „Bergblick“ für 2 Erwachsene und 1 Hund
in der Zeit vom ${from} (Anreisetag) bis ${until} (Abreisetag).
Ferienwohnung „Bergblick“ 4 Nächte 400,00 Euro
Aufpreis Hund 50,00 Euro
Kurbeitrag Erwachsene 26,40 Euro
Gesamtpreis der Buchung: 476,40 Euro`

describe('completing earlier imports', () => {
  let unit: number
  beforeAll(() => {
    setEdition('rental')
    const { sqlite } = getTestDb()
    ensureRentalTables(sqlite)
    unit = Number(
      sqlite.prepare("INSERT INTO venue (name) VALUES ('Bergblick')").run().lastInsertRowid
    )
  })
  afterEach(() => vi.restoreAllMocks())

  async function imported(name: string, arrival: string, departure: string, notes: string) {
    const guest = await createGuest({ ...EMPTY_GUEST, name })
    const { id } = await createBooking({
      venueId: unit,
      arrival,
      guestId: guest.id,
      status: 'confirmed',
      priceCents: 45000,
      notes,
      stay: { departure, adults: 2, childrenAges: [], pets: 0, channel: 'feratel', channelRef: '' }
    })
    return id
  }

  /** One mail per letter; the search returns them all, as for guests of the same name */
  function mailbox(...texts: string[]) {
    letters.clear()
    texts.forEach((text, index) => letters.set(index + 1, text))
    vi.spyOn(mailClient, 'call').mockImplementation(async (method, args) => {
      const id = args[0] as number
      if (method === 'listAccounts') return [{ id: 'acc' }]
      if (method === 'search') return { items: texts.map((_, index) => ({ id: index + 1 })) }
      if (method === 'getMessage' || method === 'completeMessage') {
        const attachments = [{ partId: '2', filename: 'Brief.pdf' }]
        return { complete: true, messageId: `<${id}@example.test>`, attachments }
      }
      if (method === 'getAttachment') return new Uint8Array([id])
      throw new Error(method)
    })
  }

  it('reads the Kurbeitrag from the old note in both languages', () => {
    const note = 'Aus Buchungsbestätigung übernommen. Kurbeitrag laut Bestätigung: 1.034,40 €'
    expect(taxFromNotes(note)).toBe(103440)
    expect(taxFromNotes('Visitor tax as confirmed: €34.40')).toBe(3440)
    expect(taxFromNotes('Aus Buchungsbestätigung übernommen.')).toBeNull()
  })

  it('fills the gaps from the right letter and keeps what was entered', async () => {
    const note = 'Aus Buchungsbestätigung übernommen. Babybett'
    const plain = await imported('Anna Beispiel', '2031-01-06', '2031-01-10', note)
    const agreed = await imported('Berta Beispiel', '2031-02-06', '2031-02-10', note)
    setPrice(agreed, 43000, { taxCents: 1000 })
    const moved = await imported('Carla Beispiel', '2031-03-06', '2031-03-12', note)
    const noMail = await imported(
      'Dora Beispiel',
      '2031-04-06',
      '2031-04-10',
      'Aus Buchungsbestätigung übernommen. Kurbeitrag laut Bestätigung: 26,40 €'
    )
    const byHand = await imported('Emil Beispiel', '2031-05-06', '2031-05-10', 'per Telefon')
    mailbox(
      'Rechnung Nr. 12',
      letter('Berta Beispiel', '06.02.2031', '10.02.2031'),
      letter('Anna Beispiel', '06.01.2031', '10.01.2031'),
      letter('Carla Beispiel', '06.03.2031', '10.03.2031'),
      letter('Emil Beispiel', '06.05.2031', '10.05.2031')
    )
    const { sqlite } = getTestDb()
    const memos = () => sqlite.prepare('SELECT id, name, date, notes FROM deal_memo').all()
    const before = memos()
    expect(refillCandidates().map((row) => row.id)).toEqual([plain, agreed, moved, noMail])

    const result = await refillBookings()
    expect(result).toMatchObject({ updated: 3, differing: [moved] })
    expect(memos()).toEqual(before)
    expect(getStay(plain)).toMatchObject({
      channel: 'booking_com',
      pets: 1,
      grossCents: 45000,
      petFeeCents: 5000,
      taxCents: 2640
    })
    // Another price and Kurbeitrag agreed since: both stay
    expect(getStay(agreed)).toMatchObject({
      channel: 'booking_com',
      grossCents: 43000,
      petFeeCents: null,
      taxCents: 1000
    })
    expect(getStay(moved)).toMatchObject({ channel: 'feratel', departure: '2031-03-12', pets: 0 })
    expect(getStay(noMail)).toMatchObject({ channel: 'feratel', taxCents: 2640 })
    expect(getStay(byHand)).toMatchObject({ channel: 'feratel', pets: 0, taxCents: null })
    // Those with their letter are done, the others stay on the list
    expect(refillCandidates().map((row) => row.id)).toEqual([moved, noMail])
  })

  it('says when the mailbox cannot be read, and changes nothing by it', async () => {
    vi.spyOn(mailClient, 'call').mockRejectedValue(new Error('worker down'))
    expect(await refillBookings()).toEqual({ updated: 0, mailError: true, differing: [] })
  })
})
