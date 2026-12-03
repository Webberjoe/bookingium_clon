import type { ContractData } from '../../../../main/api/schemas/contract.schema'
import { PagedDocument } from '../print/PagedDocument'
import type { DocumentLang } from '../print/DocumentLanguageSelect'
import { AddressLines } from './concertContractParts'
import { contractDeposits } from './contractSections'
import { formatMoney } from '../../../../main/invoice/money'

// The offer (Angebot) sent before a contract: the show's terms, how long they stand, and that
// the contract follows on confirmation. A letter to a third party, so it keeps its own
// language and is not translated with the UI.

/** Without an option date an offer stands this long */
export const OFFER_VALID_DAYS = 14

const TEXT = {
  de: {
    title: 'Angebot',
    greeting: (name: string) => (name ? `Guten Tag ${name},` : 'Sehr geehrte Damen und Herren,'),
    intro: 'vielen Dank für Ihre Anfrage. Gern bieten wir Ihnen folgenden Auftritt an:',
    artist: 'Künstler',
    date: 'Datum',
    venue: 'Spielort',
    capacity: 'Kapazität',
    time: 'Auftrittszeit',
    duration: 'Spieldauer',
    fee: 'Gage',
    net: 'netto',
    vat: (rate: string) => `zzgl. ${rate} % USt.`,
    gross: 'brutto',
    deal: 'Deal',
    deposits: 'Vorkasse',
    onSigning: 'bei Vertragsunterzeichnung',
    due: (date: string) => `fällig am ${date}`,
    special: 'Besondere Vereinbarungen',
    validUntil: (date: string) => `Dieses Angebot gilt bis zum ${date}.`,
    contract:
      'Nach Ihrer Bestätigung erhalten Sie von uns den Konzertvertrag. Für Rückfragen sind wir gern für Sie da.',
    closing: 'Mit freundlichen Grüßen',
    locale: 'de-DE'
  },
  en: {
    title: 'Offer',
    greeting: (name: string) => (name ? `Dear ${name},` : 'Dear Sir or Madam,'),
    intro: 'thank you for your request. We are pleased to offer you the following show:',
    artist: 'Artist',
    date: 'Date',
    venue: 'Venue',
    capacity: 'Capacity',
    time: 'Show time',
    duration: 'Set length',
    fee: 'Fee',
    net: 'net',
    vat: (rate: string) => `plus ${rate} % VAT`,
    gross: 'gross',
    deal: 'Deal',
    deposits: 'Deposit',
    onSigning: 'on signing the contract',
    due: (date: string) => `due on ${date}`,
    special: 'Special agreements',
    validUntil: (date: string) => `This offer is valid until ${date}.`,
    contract:
      'Once you confirm, we will send you the performance contract. Please let us know if you have any questions.',
    closing: 'Kind regards',
    locale: 'en-GB'
  }
} as const

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-'
  const [year, month, day] = iso.split('-')
  return year && month && day ? `${day}.${month}.${year}` : iso
}

/** The day `days` after `from` as YYYY-MM-DD (local calendar) */
export function offerValidUntil(optionUntil: string | null, from: Date = new Date()): string {
  if (optionUntil) return optionUntil
  return isoOf(new Date(from.getFullYear(), from.getMonth(), from.getDate() + OFFER_VALID_DAYS))
}

export function OfferDocument({
  data,
  lang = 'de',
  letterheadUrl
}: {
  data: ContractData
  lang?: DocumentLang
  letterheadUrl?: string
}) {
  const text = TEXT[lang]
  const { dealMemo, band, artist, representative, promoter, venue } = data
  const sender = representative ?? artist
  const money = (value: number) => formatMoney(value, 'EUR', text.locale)
  const fee = dealMemo.guaranteeAmount
  const rate = dealMemo.guaranteeVatRate
  const vat = fee !== null && rate ? (fee * rate) / 100 : 0
  const rateText = rate ? new Intl.NumberFormat(text.locale).format(rate) : ''
  const deposits = contractDeposits(dealMemo)
  const today = new Date()

  const rows: Array<[string, string]> = [
    [text.artist, band?.name ?? artist?.name ?? '-'],
    [text.date, formatDate(dealMemo.date)],
    [text.venue, [venue?.name, venue?.city].filter(Boolean).join(', ') || '-']
  ]
  if (venue?.capacity) rows.push([text.capacity, venue.capacity.toLocaleString(text.locale)])
  if (dealMemo.performanceTime) rows.push([text.time, dealMemo.performanceTime])
  if (dealMemo.performanceDuration) rows.push([text.duration, dealMemo.performanceDuration])
  if (fee !== null) {
    rows.push([
      text.fee,
      rate
        ? `${money(fee)} ${text.net} ${text.vat(rateText)} = ${money(fee + vat)} ${text.gross}`
        : `${money(fee)} ${text.net}`
    ])
  }
  if (dealMemo.deal) rows.push([text.deal, dealMemo.deal])
  if (deposits.length > 0) {
    rows.push([
      text.deposits,
      deposits
        .map(
          (deposit) =>
            `${money(deposit.amount)} ${deposit.dueDate ? text.due(formatDate(deposit.dueDate)) : text.onSigning}`
        )
        .join('; ')
    ])
  }

  return (
    <PagedDocument>
      <div className="text-[10pt] leading-relaxed">
        {letterheadUrl && (
          <img
            src={letterheadUrl}
            alt=""
            className="mb-4 ml-auto max-h-[20mm] max-w-[60mm] object-contain"
          />
        )}
        {sender && (
          <p className="mb-6 text-[8pt] text-neutral-600">
            {[
              sender.name,
              `${sender.street} ${sender.streetNumber}`.trim(),
              `${sender.zipCode} ${sender.city}`.trim()
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        <div className="mb-8 min-h-[25mm]">{promoter && <AddressLines party={promoter} />}</div>
        <p className="mb-6 text-right">
          {sender?.city ? `${sender.city}, ` : ''}
          {formatDate(isoOf(today))}
        </p>

        <h1 className="mb-6 text-[14pt] font-bold">
          {text.title}: {band?.name ?? artist?.name ?? ''} – {formatDate(dealMemo.date)}
        </h1>

        <p className="mb-3">{text.greeting(promoter?.representative ?? '')}</p>
        <p className="mb-4">{text.intro}</p>

        <table className="mb-6 w-full border-collapse">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-neutral-300 align-top">
                <th className="w-[40mm] py-1.5 pr-4 text-left font-semibold">{label}</th>
                <td className="py-1.5">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {dealMemo.contractNotes && (
          <div className="mb-6">
            <h2 className="mb-1 font-semibold">{text.special}</h2>
            <p className="whitespace-pre-line">{dealMemo.contractNotes}</p>
          </div>
        )}

        <p className="mb-2 font-semibold">
          {text.validUntil(formatDate(offerValidUntil(dealMemo.optionUntil, today)))}
        </p>
        <p className="mb-8">{text.contract}</p>

        <p>{text.closing}</p>
        <p className="mt-6">{sender?.representative || sender?.name || ''}</p>
        {representative && band && <p className="text-neutral-600">{representative.name}</p>}
      </div>
    </PagedDocument>
  )
}

function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
