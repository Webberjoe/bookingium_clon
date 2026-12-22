import { TransferQr } from '../invoice/PaymentQr'
import { PagedDocument } from '../print/PagedDocument'
import {
  letterContent,
  type EditionLetter,
  type LetterKind,
  type LetterLang
} from '../../../../main/rental/letterText'

const shortDate = (iso: string, lang: LetterLang): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })

/**
 * Branchenprofil (clone): a Buchungsbestätigung (rental) or Angebot / Auftragsbestätigung
 * (general) as a letter from the invoicing company. Its texts are letterText.ts's, in the
 * letter's own language.
 */
export function EditionLetterDocument({
  letter,
  kind,
  lang,
  letterheadUrl
}: {
  letter: EditionLetter
  kind: LetterKind
  lang: LetterLang
  letterheadUrl?: string
}) {
  const content = letterContent(letter, kind, lang)
  const host = letter.host
  const city = host?.lines[1]?.replace(/^\S*\d\S*\s+/, '') ?? ''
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
        {host && (
          <p className="mb-6 text-[8pt] text-neutral-600">
            {[host.name, ...host.lines.slice(0, 2)].join(' · ')}
          </p>
        )}
        <div className="mb-4 min-h-[25mm]">
          {letter.recipient && (
            <>
              <p>{letter.recipient.name}</p>
              {letter.recipient.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </>
          )}
        </div>
        <p className="mb-6 text-right">
          {city ? `${city}, ` : ''}
          {shortDate(letter.today, lang)}
        </p>

        <h1 className="mb-6 text-[14pt] font-bold">{content.title}</h1>
        <p className="mb-3">{content.greeting}</p>
        <p className="mb-4">{content.intro}</p>

        <table className="mb-6 w-full border-collapse">
          <tbody>
            {content.facts.map(([label, value]) => (
              <tr key={label} className="border-b border-neutral-300 align-top">
                <th className="w-[40mm] py-1.5 pr-4 text-left font-semibold">{label}</th>
                <td className="py-1.5">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {content.items.length > 0 && (
          <table className="mb-2 w-full border-collapse" data-testid="letter-items">
            <thead>
              <tr className="border-b border-neutral-400 text-left">
                <th className="py-1.5 pr-4">{lang === 'de' ? 'Position' : 'Item'}</th>
                <th className="py-1.5 pr-4 text-right">{lang === 'de' ? 'Menge' : 'Quantity'}</th>
                <th className="py-1.5 pr-4 text-right">
                  {lang === 'de' ? 'Einzelpreis' : 'Unit price'}
                </th>
                <th className="py-1.5 text-right">{lang === 'de' ? 'Betrag' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody>
              {content.items.map((item, index) => (
                <tr
                  key={index}
                  className="break-inside-avoid border-b border-neutral-300 align-top tabular-nums"
                >
                  <td className="whitespace-pre-line py-1.5 pr-4">{item.description}</td>
                  <td className="whitespace-nowrap py-1.5 pr-4 text-right">{item.quantity}</td>
                  <td className="whitespace-nowrap py-1.5 pr-4 text-right">{item.price}</td>
                  <td className="whitespace-nowrap py-1.5 text-right">{item.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {content.price.length > 0 && (
          <table className="mb-6 ml-auto w-[100mm] border-collapse">
            <tbody>
              {content.price.map(([label, amount, bold]) => (
                <tr key={label} className={bold ? 'border-t border-neutral-400 font-semibold' : ''}>
                  <td className="py-1 pr-4">{label}</td>
                  <td className="py-1 text-right tabular-nums">{amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {content.payment && (
          <div
            className="mb-6 flex items-center justify-between gap-6"
            data-testid="letter-payment"
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[9pt]">
              <dt className="text-neutral-600">{lang === 'de' ? 'Empfänger' : 'Payee'}</dt>
              <dd>{content.payment.name}</dd>
              <dt className="text-neutral-600">IBAN</dt>
              <dd className="tabular-nums">
                {content.payment.iban.replace(/(.{4})(?=.)/g, '$1 ')}
              </dd>
              <dt className="text-neutral-600">
                {lang === 'de' ? 'Verwendungszweck' : 'Reference'}
              </dt>
              <dd>{content.payment.reference}</dd>
            </dl>
            <TransferQr payment={content.payment} lang={lang} />
          </div>
        )}

        {content.notes.map((note) => (
          <p key={note} className="mb-2">
            {note}
          </p>
        ))}
        {/* The end of the letter stays together: no page with a lone footer */}
        <div className="break-inside-avoid">
          <p className="mb-5">{content.closing}</p>

          <p>{lang === 'de' ? 'Mit freundlichen Grüßen' : 'Kind regards'}</p>
          <p className="mt-4">{host?.name ?? ''}</p>
          {host && (host.email || host.phone || host.vatId) && (
            <p className="mt-6 border-t border-neutral-300 pt-2 text-[8pt] text-neutral-600">
              {[
                host.phone,
                host.email,
                host.vatId && (lang === 'de' ? `USt-IdNr. ${host.vatId}` : `VAT ID ${host.vatId}`)
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
      </div>
    </PagedDocument>
  )
}
