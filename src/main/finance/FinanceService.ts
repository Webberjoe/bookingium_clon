// Branchenprofil (clone): reads what the Auswertung sums up (finance.ts) and stores the
// Kostenarten. One table for the clone's editions, outside the main app's numbered migrations.

import type Database from 'better-sqlite3'
import { z } from 'zod'
import { getSqlite } from '../db'
import { nextRowId } from '../sync/ids'
import { ExpenseKind, type FinanceData, type FinanceEntry } from './finance'

export function ensureFinanceTables(sqlite: Database.Database): void {
  // A Kostenart belongs to one receipt or to everything of a supplier (a company or a name)
  sqlite.exec(`
CREATE TABLE IF NOT EXISTS expense_kind (
  id INTEGER PRIMARY KEY NOT NULL,
  receipt_id INTEGER REFERENCES receipt(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES company(id) ON DELETE CASCADE,
  supplier_name TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS expense_kind_receipt_idx ON expense_kind (receipt_id);
CREATE INDEX IF NOT EXISTS expense_kind_company_idx ON expense_kind (company_id);
`)
}

const nameKey = (name: string): string => name.trim().toLocaleLowerCase('de')
const partnerKey = (companyId: number | null, name: string): string =>
  companyId !== null ? `company-${companyId}` : nameKey(name) === '' ? '' : `name-${nameKey(name)}`

type StoredKind = {
  receiptId: number | null
  companyId: number | null
  name: string
  kind: string
}

type InvoiceRow = {
  id: number
  number: number | null
  kind: string
  status: string
  day: string
  dueDate: string | null
  currency: string
  netCents: number
  grossCents: number
  paidCents: number
  bookedDay: string | null
  statusDay: string | null
  companyId: number | null
  /** A customer of the clone's editions, a band of the music one */
  bandId: number | null
  partner: string | null
  projectId: number | null
  project: string | null
}

type ReceiptRow = {
  id: number
  day: string | null
  dueCents: number | null
  currency: string
  companyId: number | null
  partner: string
  reference: string
  paidCents: number
  bookedDay: string | null
  isTravel: number
  projectId: number | null
  project: string | null
}

type BankRow = {
  id: number
  day: string
  cents: number
  currency: string
  partner: string
  purpose: string
  noReceipt: number
}

export function financeData(): FinanceData {
  const sqlite = getSqlite()
  const kinds = sqlite
    .prepare(
      `SELECT receipt_id AS receiptId, company_id AS companyId, supplier_name AS name, kind
       FROM expense_kind ORDER BY id`
    )
    .all() as StoredKind[]
  const ofReceipt = new Map(
    kinds.flatMap(({ receiptId, kind }) => (receiptId === null ? [] : [[receiptId, kind]]))
  )
  const ofPartner = new Map(
    kinds.flatMap(({ receiptId, companyId, name, kind }) =>
      receiptId === null ? [[partnerKey(companyId, name), kind]] : []
    )
  )
  // A Kostenart a newer version added is none here
  const known = (kind: string | undefined): ExpenseKind | null =>
    ExpenseKind.safeParse(kind).data ?? null

  const entries: FinanceEntry[] = []
  let incomplete = 0
  let otherCurrency = 0

  // A Stornorechnung is a negative invoice of its own; the one it cancels counts with it
  const invoices = sqlite
    .prepare(
      `SELECT i.id, i.invoice_number AS number, i.kind, i.status, i.issue_date AS day,
         i.due_date AS dueDate, i.currency, i.subtotal_net_cents AS netCents,
         i.total_gross_cents AS grossCents,
         (SELECT coalesce(sum(pa.amount_cents), 0) FROM payment_allocation pa
          WHERE pa.invoice_id = i.id) AS paidCents,
         (SELECT max(b.booking_date) FROM payment_allocation pa
          JOIN bank_transaction b ON b.id = pa.transaction_id
          WHERE pa.invoice_id = i.id) AS bookedDay,
         (SELECT substr(max(s.created_at), 1, 10) FROM invoice_status_change s
          WHERE s.invoice_id = i.id AND s.status = 'paid') AS statusDay,
         p.source_company_id AS companyId, p.source_band_id AS bandId, p.legal_name AS partner,
         d.id AS projectId, d.name AS project
       FROM invoice i
       LEFT JOIN invoice_party_snapshot p ON p.id = i.recipient_snapshot_id
       LEFT JOIN deal_memo d ON d.id = i.deal_memo_id
       WHERE i.status IN ('issued', 'overdue', 'paid') OR (i.status = 'cancelled'
         AND EXISTS (SELECT 1 FROM invoice c WHERE c.cancels_invoice_id = i.id
           AND c.status != 'draft'))`
    )
    .all() as InvoiceRow[]
  for (const row of invoices) {
    if (row.currency !== 'EUR') {
      otherCurrency += 1
      continue
    }
    const settled = row.status === 'paid' || row.status === 'cancelled' || row.kind !== 'invoice'
    const openCents = settled ? 0 : Math.max(0, row.grossCents - row.paidCents)
    entries.push({
      key: `invoice-${row.id}`,
      source: 'invoice',
      id: row.id,
      direction: 'in',
      day: row.day.slice(0, 10),
      partnerKey:
        row.companyId === null && row.bandId !== null
          ? `band-${row.bandId}`
          : partnerKey(row.companyId, row.partner ?? ''),
      partner: row.partner ?? '',
      partnerCompanyId: row.companyId,
      projectId: row.projectId,
      project: row.project,
      kind: null,
      reference: row.number === null ? '' : String(row.number),
      grossCents: row.grossCents,
      netCents: row.netCents,
      openCents,
      dueDate: row.dueDate,
      paidDay:
        openCents === 0 && row.kind === 'invoice' && row.status !== 'cancelled'
          ? (row.bookedDay ?? row.statusDay)
          : null
    })
  }

  // A trip counts by its report (per diems and kilometres included), before that by its receipts
  const receipts = sqlite
    .prepare(
      `SELECT r.id, r.receipt_date AS day, r.amount_cents AS dueCents, r.currency,
         r.supplier_company_id AS companyId, coalesce(c.name, r.supplier_name) AS partner,
         r.reference,
         (SELECT coalesce(sum(pa.amount_cents), 0) FROM payment_allocation pa
          WHERE pa.receipt_id = r.id) AS paidCents,
         (SELECT max(b.booking_date) FROM payment_allocation pa
          JOIN bank_transaction b ON b.id = pa.transaction_id
          WHERE pa.receipt_id = r.id) AS bookedDay,
         r.trip_id IS NOT NULL OR r.trip_report = 1 AS isTravel,
         d.id AS projectId, d.name AS project
       FROM receipt r
       LEFT JOIN company c ON c.id = r.supplier_company_id
       LEFT JOIN build_invoice bi ON bi.id = (SELECT min(x.id) FROM build_invoice x
         WHERE x.receipt_id = r.id)
       LEFT JOIN build_cost bc ON bc.id = bi.cost_id
       LEFT JOIN deal_memo d ON d.id = bc.project_id
       WHERE r.trip_report = 1 OR r.trip_id IS NULL OR NOT EXISTS (
         SELECT 1 FROM receipt t WHERE t.trip_id = r.trip_id AND t.trip_report = 1)`
    )
    .all() as ReceiptRow[]
  for (const row of receipts) {
    if (row.day === null || row.dueCents === null) {
      incomplete += 1
      continue
    }
    if (row.currency !== 'EUR') {
      otherCurrency += 1
      continue
    }
    const key = partnerKey(row.companyId, row.partner)
    entries.push({
      key: `receipt-${row.id}`,
      source: 'receipt',
      id: row.id,
      direction: 'out',
      day: row.day,
      partnerKey: key,
      partner: row.partner,
      partnerCompanyId: row.companyId,
      projectId: row.projectId,
      project: row.project,
      kind:
        known(ofReceipt.get(row.id)) ??
        known(ofPartner.get(key)) ??
        // A trade's invoice on a building project, a trip's receipt: that says it already
        (row.isTravel ? 'travel' : row.projectId !== null ? 'subcontract' : null),
      reference: row.reference,
      grossCents: row.dueCents,
      netCents: null,
      openCents: Math.max(0, row.dueCents - row.paidCents),
      dueDate: null,
      paidDay: row.bookedDay
    })
  }

  // Bookings paying a receipt or invoice are in the sums with it
  const bookings = sqlite
    .prepare(
      `SELECT b.id, b.booking_date AS day, -b.amount_cents AS cents, b.currency,
         b.counterparty_name AS partner, b.purpose,
         b.ignored = 1 AND b.auto_ignored = 0 AS noReceipt
       FROM bank_transaction b WHERE b.amount_cents < 0
         AND NOT EXISTS (SELECT 1 FROM payment_allocation pa WHERE pa.transaction_id = b.id)`
    )
    .all() as BankRow[]
  const withoutReceipt: FinanceData['withoutReceipt'] = []
  for (const row of bookings) {
    if (row.currency !== 'EUR') {
      otherCurrency += 1
      continue
    }
    if (!row.noReceipt) {
      withoutReceipt.push({ day: row.day, cents: row.cents })
      continue
    }
    const key = partnerKey(null, row.partner)
    entries.push({
      key: `bank-${row.id}`,
      source: 'bank',
      id: row.id,
      direction: 'out',
      day: row.day,
      partnerKey: key,
      partner: row.partner,
      partnerCompanyId: null,
      projectId: null,
      project: null,
      kind: known(ofPartner.get(key)),
      reference: row.purpose,
      grossCents: row.cents,
      netCents: null,
      openCents: 0,
      dueDate: null,
      paidDay: row.day
    })
  }
  entries.sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id)
  return { entries, incomplete, otherCurrency, withoutReceipt }
}

export const SetKindInput = z
  .object({
    receiptId: z.number().int().positive().nullable(),
    companyId: z.number().int().positive().nullable(),
    name: z.string().max(500),
    /** Null: as for the supplier, or not said */
    kind: ExpenseKind.nullable()
  })
  .refine((input) => input.receiptId !== null || input.companyId !== null || input.name.trim(), {
    message: 'Für wen gilt die Kostenart?'
  })
export type SetKindInput = z.infer<typeof SetKindInput>

/** The Kostenart of one receipt, or of everything from a supplier */
export function setExpenseKind(input: SetKindInput): void {
  const sqlite = getSqlite()
  const { receiptId, kind } = input
  const companyId = receiptId === null ? input.companyId : null
  const name = receiptId === null && companyId === null ? nameKey(input.name) : ''
  sqlite.transaction(() => {
    const stored = sqlite
      .prepare(
        `SELECT id FROM expense_kind
         WHERE receipt_id IS ? AND company_id IS ? AND supplier_name = ? ORDER BY id`
      )
      .pluck()
      .all(receiptId, companyId, name) as number[]
    if (kind === null) {
      for (const id of stored) sqlite.prepare('DELETE FROM expense_kind WHERE id = ?').run(id)
    } else if (stored.length > 0) {
      const update = sqlite.prepare('UPDATE expense_kind SET kind = ? WHERE id = ?')
      for (const id of stored) update.run(kind, id)
    } else {
      sqlite
        .prepare(
          `INSERT INTO expense_kind (id, receipt_id, company_id, supplier_name, kind, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(nextRowId(), receiptId, companyId, name, kind, new Date().toISOString())
    }
  })()
}

/** A receipt's own Kostenart; null where the supplier's applies */
export function receiptKind(receiptId: number): ExpenseKind | null {
  const kind = getSqlite()
    .prepare('SELECT kind FROM expense_kind WHERE receipt_id = ? ORDER BY id LIMIT 1')
    .pluck()
    .get(receiptId)
  return ExpenseKind.safeParse(kind).data ?? null
}
