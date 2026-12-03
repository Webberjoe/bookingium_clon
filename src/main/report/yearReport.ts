// The year report (Auswertung): shows, fees and invoiced amounts per band and month.
// Pure, so it is unit-tested without a database. Amounts in euros; invoices in another currency
// are counted, not summed.
import { fromCents } from '../einvoice/amounts'
import type { YearReportDto } from '../api/schemas/report.schema'

interface ShowRow {
  bandId: number
  bandName: string | null
  date: string
  status: string
  feeCents: number | null
}

interface InvoiceRow {
  bandId: number | null
  bandName: string | null
  status: string
  currency: string
  netCents: number
}

type BandTotals = YearReportDto['bands'][number]

export function yearReport(year: number, shows: ShowRow[], invoices: InvoiceRow[]): YearReportDto {
  const bands = new Map<
    string,
    BandTotals & { feeCents: number; invoicedCents: number; paidCents: number }
  >()
  const band = (id: number | null, name: string | null) => {
    const key = String(id ?? 'none')
    let entry = bands.get(key)
    if (!entry) {
      entry = {
        bandId: id,
        bandName: name ?? '',
        shows: 0,
        confirmed: 0,
        fees: 0,
        invoiced: 0,
        paid: 0,
        feeCents: 0,
        invoicedCents: 0,
        paidCents: 0
      }
      bands.set(key, entry)
    }
    return entry
  }
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    shows: 0,
    feeCents: 0
  }))

  for (const show of shows) {
    const entry = band(show.bandId, show.bandName)
    entry.shows += 1
    if (show.status === 'confirmed') entry.confirmed += 1
    entry.feeCents += show.feeCents ?? 0
    const month = months[Number(show.date.slice(5, 7)) - 1]
    if (month) {
      month.shows += 1
      month.feeCents += show.feeCents ?? 0
    }
  }

  let otherCurrency = 0
  let openCents = 0
  for (const invoice of invoices) {
    if (invoice.currency !== 'EUR') {
      otherCurrency += 1
      continue
    }
    const entry = band(invoice.bandId, invoice.bandName)
    entry.invoicedCents += invoice.netCents
    if (invoice.status === 'paid') entry.paidCents += invoice.netCents
    else openCents += invoice.netCents
  }

  const rows = [...bands.values()]
    .map(({ feeCents, invoicedCents, paidCents, ...rest }) => ({
      ...rest,
      fees: fromCents(feeCents),
      invoiced: fromCents(invoicedCents),
      paid: fromCents(paidCents)
    }))
    // Bands by fees, the rows without a band last
    .sort((a, b) => (a.bandId === null ? 1 : b.bandId === null ? -1 : b.fees - a.fees))

  const sum = (pick: (row: BandTotals) => number) =>
    Math.round(rows.reduce((total, row) => total + pick(row) * 100, 0)) / 100
  return {
    year,
    shows: rows.reduce((total, row) => total + row.shows, 0),
    confirmed: rows.reduce((total, row) => total + row.confirmed, 0),
    fees: sum((row) => row.fees),
    invoiced: sum((row) => row.invoiced),
    paid: sum((row) => row.paid),
    open: fromCents(openCents),
    otherCurrencyInvoices: otherCurrency,
    bands: rows,
    months: months.map((month) => ({
      month: month.month,
      shows: month.shows,
      fees: fromCents(month.feeCents)
    }))
  }
}
