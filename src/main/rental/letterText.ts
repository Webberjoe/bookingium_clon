// Branchenprofil (clone): the letters and mails the rental and general editions send instead of
// the concert contract and the advancing mail - a Buchungsbestätigung and Anreiseinfos to a
// guest, an Angebot, an Auftragsbestätigung and a Vorabklärung to a customer. A letter to a
// third party keeps its own language (de/en) and is not translated with the UI, like the offer.
// Pure: the renderer imports it for the print page, main for the mails.

import { formatMoney } from '../invoice/money'
import { jobLineCents, type JobDetails, type JobLine } from './job'
import { isValidIban, normalizeIban, type EpcPayment } from '../payment/epcQr'

export type LetterKind = 'confirmation' | 'offer' | 'order'
export type LetterLang = 'de' | 'en'

export type LetterParty = {
  name: string
  /** Street, then zip and city, then country; empty lines left out */
  lines: string[]
  email: string
  phone: string
  vatId: string
  /** As entered, for the letter's language */
  country: string
}

/** What a letter or mail of a booking or job says, gathered in main (LetterService.ts) */
export type EditionLetter = {
  edition: 'rental' | 'general'
  dealMemoId: number
  name: string
  status: string
  /** Arrival or the job's date (ISO) */
  date: string
  /** Rental: departure (ISO); null for a job */
  departure: string | null
  nights: number | null
  /** General: last day, times and offer lines */
  job: JobDetails | null
  place: { name: string; lines: string[] } | null
  checkInFrom: string
  checkOutUntil: string
  adults: number
  children: number
  pets: number
  /** The channel's booking number, '' for none */
  channelRef: string
  /** Net price; null while none is entered */
  netCents: number | null
  /** What the guest pays, to the cent (rental); null: net plus VAT */
  grossCents: number | null
  vatRate: number
  /** Why no VAT is charged (small business), '' otherwise */
  taxNote: string
  /** Kurbeitrag, collected on top; null for none */
  touristTaxCents: number | null
  deposits: Array<{ amountCents: number; dueDate: string | null }>
  arrivalInfo: string
  /** The payment is ticked as received */
  paid: boolean
  /** The host's account, null without one */
  bank: { accountHolder: string; iban: string; bic: string } | null
  host: LetterParty | null
  recipient: LetterParty | null
  logoPath: string | null
  /** Today (ISO), the letter's date */
  today: string
}

/** Days an offer of the general edition stands */
export const OFFER_VALID_DAYS = 14

const LOCALE: Record<LetterLang, string> = { de: 'de-DE', en: 'en-GB' }

/** ", ab 16 Uhr" from "16 Uhr" or "ab 16 Uhr" as the host typed it; '' without a time */
function timeAfter(word: string, time: string): string {
  const bare = time.replace(/^(ab|bis|from|until)\s+/i, '').trim()
  return bare ? `, ${word} ${bare}` : ''
}

export function letterDate(iso: string | null, lang: LetterLang): string {
  if (!iso) return ''
  return new Date(`${iso}T12:00:00`).toLocaleDateString(LOCALE[lang], {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

function plainDate(iso: string, lang: LetterLang): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(LOCALE[lang], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

function addDays(iso: string, days: number): string {
  const day = new Date(`${iso}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

const money = (cents: number, lang: LetterLang): string =>
  formatMoney(cents / 100, 'EUR', LOCALE[lang])

export function grossCents(
  letter: Pick<EditionLetter, 'netCents' | 'grossCents' | 'vatRate'>
): number | null {
  if (letter.grossCents !== null) return letter.grossCents
  return letter.netCents === null
    ? null
    : Math.round((letter.netCents * (100 + letter.vatRate)) / 100)
}

const TITLES: Record<LetterKind, Record<LetterLang, string>> = {
  confirmation: { de: 'Buchungsbestätigung', en: 'Booking confirmation' },
  offer: { de: 'Angebot', en: 'Offer' },
  order: { de: 'Auftragsbestätigung', en: 'Order confirmation' }
}

export function letterTitle(kind: LetterKind, lang: LetterLang): string {
  return TITLES[kind][lang]
}

/** Which letters a booking or job offers: a booking its confirmation, a job offer and order */
export function letterKindsOf(edition: EditionLetter['edition']): LetterKind[] {
  return edition === 'rental' ? ['confirmation'] : ['offer', 'order']
}

function guestsText(letter: EditionLetter, lang: LetterLang): string {
  const de = lang === 'de'
  const parts = [
    de
      ? `${letter.adults} ${letter.adults === 1 ? 'Erwachsener' : 'Erwachsene'}`
      : `${letter.adults} ${letter.adults === 1 ? 'adult' : 'adults'}`
  ]
  if (letter.children > 0)
    parts.push(
      de
        ? `${letter.children} ${letter.children === 1 ? 'Kind' : 'Kinder'}`
        : `${letter.children} ${letter.children === 1 ? 'child' : 'children'}`
    )
  if (letter.pets > 0)
    parts.push(
      de
        ? `${letter.pets} ${letter.pets === 1 ? 'Haustier' : 'Haustiere'}`
        : `${letter.pets} ${letter.pets === 1 ? 'pet' : 'pets'}`
    )
  return parts.join(', ')
}

function greeting(letter: EditionLetter, lang: LetterLang): string {
  const name = letter.recipient?.name.trim() ?? ''
  if (lang === 'en') return name ? `Dear ${name},` : 'Dear Sir or Madam,'
  return name ? `Guten Tag ${name},` : 'Sehr geehrte Damen und Herren,'
}

const UNITS: Record<JobLine['unit'], Record<LetterLang, [string, string]>> = {
  service: { de: ['pauschal', 'pauschal'], en: ['lump sum', 'lump sum'] },
  piece: { de: ['Stück', 'Stück'], en: ['piece', 'pieces'] },
  hour: { de: ['Stunde', 'Stunden'], en: ['hour', 'hours'] },
  day: { de: ['Tag', 'Tage'], en: ['day', 'days'] },
  month: { de: ['Monat', 'Monate'], en: ['month', 'months'] },
  km: { de: ['km', 'km'], en: ['km', 'km'] }
}

/** "2,5 Stunden", "pauschal" */
function quantityText({ quantity, unit }: JobLine, lang: LetterLang): string {
  const word = UNITS[unit][lang][quantity === 1 ? 0 : 1]
  if (unit === 'service' && quantity === 1) return word
  return `${quantity.toLocaleString(LOCALE[lang], { maximumFractionDigits: 3 })} ${word}`
}

/** "Fr., 10.05.2027 – So., 12.05.2027, 09:00 – 17:00 Uhr" */
function jobDate(letter: EditionLetter, lang: LetterLang): string {
  const { endDate = null, startTime = '', endTime = '' } = letter.job ?? {}
  const days = [letterDate(letter.date, lang), letterDate(endDate, lang)].filter(Boolean)
  const times = [startTime, endTime].filter(Boolean).join(' – ')
  const clock = times && (lang === 'de' ? `, ${times} Uhr` : `, ${times}`)
  return days.join(' – ') + clock
}

/** The first open payment as a transfer; the reference names booking, guest and arrival */
function paymentOf(letter: EditionLetter, whole: boolean): EpcPayment | null {
  const { bank, deposits, host } = letter
  if (!bank || !host || letter.paid || deposits.length === 0 || !isValidIban(bank.iban)) return null
  const guest = letter.recipient?.name ?? ''
  return {
    name: bank.accountHolder || host.name,
    iban: normalizeIban(bank.iban),
    bic: bank.bic,
    amountCents: deposits[0].amountCents + (whole ? (letter.touristTaxCents ?? 0) : 0),
    reference: `Buchung ${letter.dealMemoId} ${guest} ${plainDate(letter.date, 'de')}`
  }
}

export type LetterContent = {
  title: string
  greeting: string
  intro: string
  /** Label and value of each fact, in order */
  facts: Array<[string, string]>
  /** The offer's lines (general), none for a single price */
  items: Array<{ description: string; quantity: string; price: string; amount: string }>
  /** Price lines: label, amount, bold */
  price: Array<[string, string, boolean]>
  /** The transfer the letter asks for: a guest who pays the house, and has not yet */
  payment: EpcPayment | null
  /** Paragraphs after the price */
  notes: string[]
  closing: string
  /** e.g. "Buchungsbestaetigung_Familie Muster_2026-12-24", without .pdf */
  fileName: string
}

/** The letter as the print page shows it */
export function letterContent(
  letter: EditionLetter,
  kind: LetterKind,
  lang: LetterLang
): LetterContent {
  const de = lang === 'de'
  const facts: Array<[string, string]> = []
  const place = letter.place
    ? [letter.place.name, ...letter.place.lines].filter(Boolean).join(', ')
    : ''
  if (kind === 'confirmation') {
    if (place) facts.push([de ? 'Unterkunft' : 'Accommodation', place])
    const from = timeAfter(de ? 'ab' : 'from', letter.checkInFrom)
    const until = timeAfter(de ? 'bis' : 'until', letter.checkOutUntil)
    facts.push([de ? 'Anreise' : 'Arrival', letterDate(letter.date, lang) + from])
    if (letter.departure)
      facts.push([de ? 'Abreise' : 'Departure', letterDate(letter.departure, lang) + until])
    if (letter.nights !== null) facts.push([de ? 'Nächte' : 'Nights', String(letter.nights)])
    facts.push([de ? 'Gäste' : 'Guests', guestsText(letter, lang)])
    if (letter.channelRef) facts.push([de ? 'Buchungsnummer' : 'Booking number', letter.channelRef])
  } else {
    facts.push([de ? 'Leistung' : 'Service', letter.name])
    facts.push([de ? 'Termin' : 'Date', jobDate(letter, lang)])
    if (place) facts.push([de ? 'Ort' : 'Place', place])
  }

  const price: Array<[string, string, boolean]> = []
  const gross = grossCents(letter)
  if (letter.netCents !== null && gross !== null) {
    const rate = String(letter.vatRate).replace('.', de ? ',' : '.')
    if (kind === 'confirmation') {
      price.push([
        letter.vatRate === 0
          ? de
            ? 'Preis'
            : 'Price'
          : de
            ? `Preis (inkl. ${rate} % MwSt.)`
            : `Price (incl. ${rate} % VAT)`,
        money(gross, lang),
        true
      ])
      if (letter.touristTaxCents)
        price.push([
          de ? 'zzgl. Kurbeitrag' : 'plus tourist tax',
          money(letter.touristTaxCents, lang),
          false
        ])
    } else if (letter.vatRate === 0) {
      price.push([de ? 'Gesamt' : 'Total', money(gross, lang), true])
    } else {
      price.push([de ? 'Preis netto' : 'Net price', money(letter.netCents, lang), false])
      price.push([
        de ? `zzgl. ${rate} % USt.` : `plus ${rate} % VAT`,
        money(gross - letter.netCents, lang),
        false
      ])
      price.push([de ? 'Gesamt brutto' : 'Total gross', money(gross, lang), true])
    }
  }
  // Rental: one payment of the whole price, with the Kurbeitrag; no Anzahlung
  const whole =
    kind === 'confirmation' &&
    letter.deposits.length === 1 &&
    letter.deposits[0].amountCents === gross
  for (const [index, deposit] of letter.deposits.entries()) {
    const label = whole
      ? de
        ? 'Zu zahlen'
        : 'Amount due'
      : letter.deposits.length === 1
        ? de
          ? 'Anzahlung'
          : 'Deposit'
        : de
          ? `${index + 1}. Anzahlung`
          : `Deposit ${index + 1}`
    const due = deposit.dueDate
      ? de
        ? ` (fällig am ${plainDate(deposit.dueDate, lang)})`
        : ` (due on ${plainDate(deposit.dueDate, lang)})`
      : ''
    const amount = deposit.amountCents + (whole ? (letter.touristTaxCents ?? 0) : 0)
    price.push([label + due, money(amount, lang), whole])
  }

  const notes: string[] = letter.taxNote && letter.netCents !== null ? [letter.taxNote] : []
  let intro: string
  let closing: string
  if (kind === 'confirmation') {
    intro = de
      ? 'vielen Dank für Ihre Buchung. Hiermit bestätigen wir Ihren Aufenthalt:'
      : 'thank you for your booking. We hereby confirm your stay:'
    notes.push(
      de
        ? 'Einige Tage vor Ihrer Anreise schicken wir Ihnen die Anreiseinfos.'
        : 'A few days before your arrival we will send you the arrival information.'
    )
    closing = de ? 'Wir freuen uns auf Ihren Besuch.' : 'We look forward to welcoming you.'
  } else if (kind === 'offer') {
    intro = de
      ? 'vielen Dank für Ihre Anfrage. Gern bieten wir Ihnen an:'
      : 'thank you for your request. We are pleased to offer you:'
    notes.push(
      de
        ? `Dieses Angebot gilt bis zum ${plainDate(addDays(letter.today, OFFER_VALID_DAYS), lang)}.`
        : `This offer is valid until ${plainDate(addDays(letter.today, OFFER_VALID_DAYS), lang)}.`
    )
    closing = de
      ? 'Für Rückfragen sind wir gern für Sie da.'
      : 'Please let us know if you have any questions.'
  } else {
    intro = de
      ? 'vielen Dank für Ihren Auftrag. Hiermit bestätigen wir:'
      : 'thank you for your order. We hereby confirm:'
    closing = de ? 'Wir freuen uns auf die Zusammenarbeit.' : 'We look forward to working with you.'
  }

  const fileTitle = TITLES[kind][lang].replace('ä', 'ae').replace(' ', '_')
  return {
    title: TITLES[kind][lang],
    greeting: greeting(letter, lang),
    intro,
    facts,
    items: (letter.job?.lines ?? []).map((line) => ({
      description: line.description,
      quantity: quantityText(line, lang),
      price: money(line.unitPriceCents, lang),
      amount: money(jobLineCents(line), lang)
    })),
    price,
    payment: kind === 'confirmation' ? paymentOf(letter, whole) : null,
    notes,
    closing,
    fileName: [fileTitle, letter.recipient?.name || letter.name, letter.date]
      .filter(Boolean)
      .join('_')
  }
}

export type LetterMail = { to: string; subject: string; body: string }

const signOff = (letter: EditionLetter, lang: LetterLang): string =>
  `${lang === 'de' ? 'Viele Grüße' : 'Kind regards'}\n${letter.host?.name ?? ''}`.trim()

/** The mail a letter's PDF goes out with */
export function letterMail(letter: EditionLetter, kind: LetterKind, lang: LetterLang): LetterMail {
  const de = lang === 'de'
  const title = TITLES[kind][lang]
  const when =
    letter.departure !== null
      ? `${plainDate(letter.date, lang)} – ${plainDate(letter.departure, lang)}`
      : plainDate(letter.date, lang)
  const what = kind === 'confirmation' ? (letter.place?.name ?? letter.name) : letter.name
  const text: Record<LetterKind, string> = {
    confirmation: de
      ? 'anbei erhalten Sie die Bestätigung Ihrer Buchung. Wir freuen uns auf Ihren Besuch.'
      : 'please find attached the confirmation of your booking. We look forward to welcoming you.',
    offer: de
      ? 'anbei erhalten Sie unser Angebot. Für Rückfragen sind wir gern für Sie da.'
      : 'please find attached our offer. Please let us know if you have any questions.',
    order: de
      ? 'anbei erhalten Sie die Bestätigung Ihres Auftrags. Vielen Dank für Ihr Vertrauen.'
      : 'please find attached the confirmation of your order. Thank you for your trust.'
  }
  return {
    to: letter.recipient?.email ?? '',
    subject: `${title}: ${what}, ${when}`,
    body: `${greeting(letter, lang)}\n\n${text[kind]}\n\n${signOff(letter, lang)}\n`
  }
}

/**
 * Rental: the Anreiseinfos before arrival - dates and times, the unit's text (way, keys, WLAN),
 * and the question when the guests will arrive. General: the Vorabklärung of a job - what,
 * when, where, and what is still to settle.
 */
export function preparationMail(letter: EditionLetter, lang: LetterLang): LetterMail {
  const de = lang === 'de'
  const lines: string[] = [greeting(letter, lang), '']
  if (letter.edition === 'rental') {
    lines.push(
      de
        ? `bald ist es so weit: Ihre Anreise ist am ${letterDate(letter.date, lang)}${timeAfter('ab', letter.checkInFrom)}.`
        : `your arrival is coming up on ${letterDate(letter.date, lang)}${timeAfter('from', letter.checkInFrom)}.`
    )
    if (letter.departure)
      lines.push(
        de
          ? `Abreise ist am ${letterDate(letter.departure, lang)}${timeAfter('bis', letter.checkOutUntil)}.`
          : `Departure is on ${letterDate(letter.departure, lang)}${timeAfter('until', letter.checkOutUntil)}.`
      )
    if (letter.place) {
      lines.push('', de ? 'Unterkunft:' : 'Accommodation:', letter.place.name)
      lines.push(...letter.place.lines)
    }
    if (letter.arrivalInfo) lines.push('', letter.arrivalInfo)
    lines.push(
      '',
      de
        ? 'Bitte geben Sie uns kurz Bescheid, wann Sie ungefähr ankommen.'
        : 'Please let us know roughly when you will arrive.'
    )
  } else {
    lines.push(
      de
        ? `zur Vorbereitung von „${letter.name}“ am ${jobDate(letter, lang)} möchten wir die letzten Punkte mit Ihnen abstimmen:`
        : `to prepare “${letter.name}” on ${jobDate(letter, lang)}, we would like to settle the last points with you:`,
      ''
    )
    if (letter.place)
      lines.push(
        (de ? 'Ort: ' : 'Place: ') +
          [letter.place.name, ...letter.place.lines].filter(Boolean).join(', ')
      )
    lines.push(
      de ? '- Uhrzeit und Ansprechpartner vor Ort' : '- Time and contact person on site',
      de ? '- Zugang, Parken, Anlieferung' : '- Access, parking, delivery',
      de ? '- Besondere Wünsche oder Änderungen' : '- Special requests or changes',
      '',
      de
        ? 'Eine kurze Antwort genügt, wir melden uns dann.'
        : 'A short reply is enough; we will get back to you.'
    )
  }
  const title =
    letter.edition === 'rental'
      ? de
        ? 'Anreiseinfos'
        : 'Arrival information'
      : de
        ? 'Vorabklärung'
        : 'Preparation'
  const what = letter.edition === 'rental' ? (letter.place?.name ?? letter.name) : letter.name
  return {
    to: letter.recipient?.email ?? '',
    subject: `${title}: ${what}, ${plainDate(letter.date, lang)}`,
    body: `${lines.join('\n')}\n\n${signOff(letter, lang)}\n`
  }
}

// Countries whose recipients get German
const GERMAN_SPEAKING =
  /^(de|at|ch|li|deutschland|österreich|oesterreich|schweiz|liechtenstein|germany|austria|switzerland)$/i

/** German for a German-speaking or empty country, else English */
export function letterLangOf(country: string | null | undefined): LetterLang {
  const value = (country ?? '').trim()
  return !value || GERMAN_SPEAKING.test(value) ? 'de' : 'en'
}
