// Branchenprofil (clone): twenty-six months of invoices and receipts, so the Auswertung has something
// to show: a rent that rose, a late payer, a receipt entered twice, a supplier nobody has sorted.
// All receipts share the one file seedSamples writes.

import { eq } from 'drizzle-orm'
import { db } from '../db'
import {
  company,
  invoice,
  invoice_party_snapshot,
  invoice_status_change,
  receipt
} from '../db/schema'
import { addDaysIso } from '../rental/stay'
import { saveInvoice } from '../construction/ConstructionService'
import type { ExpenseKind } from './finance'
import { setExpenseKind } from './FinanceService'

export function seedFinance({
  today,
  projectId,
  client,
  roofCostId
}: {
  today: string
  projectId: number
  client: string
  roofCostId: number
}): void {
  const issuer = db
    .select({ id: company.id })
    .from(company)
    .where(eq(company.is_default_for_invoicing, true))
    .get()
  if (!issuer) return
  const day = (offset: number): string => addDaysIso(today, offset)

  const bill = (
    number: number,
    customer: string,
    offset: number,
    netCents: number,
    /** Days until it was paid; null: still open */
    paidAfter: number | null,
    project: number | null = null
  ): void => {
    const recipient = db
      .insert(invoice_party_snapshot)
      .values({ kind: 'company', legal_name: customer })
      .returning({ id: invoice_party_snapshot.id })
      .get()
    const taxCents = Math.round(netCents * 0.19)
    const { id } = db
      .insert(invoice)
      .values({
        invoice_number: number,
        company_id: issuer.id,
        recipient_snapshot_id: recipient.id,
        deal_memo_id: project,
        issue_date: day(offset),
        due_date: day(offset + 14),
        status: paidAfter === null ? 'issued' : 'paid',
        subtotal_net_cents: netCents,
        subtotal_tax_cents: taxCents,
        total_gross_cents: netCents + taxCents
      })
      .returning({ id: invoice.id })
      .get()
    if (paidAfter !== null) {
      db.insert(invoice_status_change)
        .values({
          invoice_id: id,
          status: 'paid',
          created_at: `${day(offset + paidAfter)} 09:00:00`
        })
        .run()
    }
  }
  const late = 'Hausverwaltung Probe'
  bill(8995, client, -725, 1_450_000, 16)
  bill(8996, 'Gemeinde Musterdorf', -668, 2_150_000, 24)
  bill(8997, 'Familie Muster', -610, 880_000, 8)
  bill(8998, late, -547, 1_340_000, 36)
  bill(8999, client, -483, 2_900_000, 14)
  bill(9001, late, -420, 1_850_000, 41)
  bill(9002, 'Familie Muster', -395, 640_000, 9)
  bill(9003, client, -330, 2_400_000, 13)
  bill(9004, late, -290, 1_200_000, 38)
  bill(9005, 'Gemeinde Musterdorf', -210, 1_730_000, 21)
  bill(9006, client, -118, 4_800_000, 12, projectId)
  bill(9007, 'Familie Muster', -96, 710_000, 7)
  bill(9008, client, -74, 5_200_000, 15, projectId)
  bill(9009, late, -52, 980_000, null)
  bill(9010, client, -9, 3_900_000, null, projectId)

  let count = 0
  const spend = (
    supplier: string,
    offset: number,
    grossCents: number,
    kind?: ExpenseKind,
    reference = `B-${(count += 1)}`
  ): number => {
    const { id } = db
      .insert(receipt)
      .values({
        company_id: issuer.id,
        receipt_date: day(offset),
        amount_cents: grossCents,
        supplier_name: supplier,
        reference,
        file_name: 'beispiel.pdf',
        file_path: 'receipts/beispiel.pdf',
        file_size: 1
      })
      .returning({ id: receipt.id })
      .get()
    if (kind) setExpenseKind({ receiptId: null, companyId: null, name: supplier, kind })
    return id
  }
  for (let month = 0; month < 26; month += 1) {
    const offset = -8 - month * 30
    spend('Büropark Beispiel', offset, month < 6 ? 128_000 : 115_000, 'premises')
    spend('Muster Software', offset - 3, month < 4 ? 8_900 : 6_900, 'software')
    spend('Baustoffe Probe', offset - 11, 380_000 + ((month * 7) % 5) * 64_000, 'material')
    spend('Tankstelle Muster', offset - 5, month < 7 ? 41_500 + month * 900 : 27_400, 'vehicles')
  }
  spend('Versicherung Beispiel', -40, 236_000, 'insurance')
  spend('Versicherung Beispiel', -405, 221_000, 'insurance')
  spend('Werkzeug Probe', -31, 84_900, undefined, 'WP-4711')
  spend('Werkzeug Probe', -28, 84_900, undefined, 'WP-4711')
  spend('Gerüstbau Muster', -44, 612_000)
  const roof = spend('Zimmerei Beispiel', -12, 1_190_000, undefined, 'ZB-118')
  saveInvoice({
    id: null,
    costId: roofCostId,
    receiptId: roof,
    day: day(-12),
    number: 'ZB-118',
    netCents: 1_000_000
  })
}
