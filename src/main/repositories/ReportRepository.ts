import { injectable } from 'tsyringe'
import { and, eq, inArray, like, ne, sql } from 'drizzle-orm'
import { db } from '../db'
import { schema } from '../db/schema'
import { invoicePaidCents } from './BankStatementRepository'

/** Statuses an invoice is on record with: issued, overdue or paid (not a draft) */
const ON_RECORD = ['issued', 'overdue', 'paid']

/** The year report's raw rows; amounts in cents */
@injectable()
export class ReportRepository {
  /** Shows of the year that are not cancelled, archived ones included (they took place) */
  showsOfYear(year: number) {
    return db
      .select({
        bandId: schema.deal_memo.band_id,
        bandName: schema.band.name,
        date: schema.deal_memo.date,
        status: schema.deal_memo.status,
        feeCents: schema.deal_memo.guarantee_cents
      })
      .from(schema.deal_memo)
      .leftJoin(schema.band, eq(schema.deal_memo.band_id, schema.band.id))
      .where(
        and(like(schema.deal_memo.date, `${year}-%`), ne(schema.deal_memo.status, 'cancelled'))
      )
      .all()
  }

  /**
   * Invoices issued in the year with their net and whether paid; a Stornorechnung carries its
   * negative amount, so the sums net out. The band is the linked event's; paidGrossCents is
   * what bank bookings paid of it (Kontoauszüge).
   */
  invoicesOfYear(year: number) {
    return db
      .select({
        id: schema.invoice.id,
        number: schema.invoice.invoice_number,
        recipient: schema.invoice_party_snapshot.legal_name,
        issueDate: schema.invoice.issue_date,
        dueDate: schema.invoice.due_date,
        paidGrossCents: invoicePaidCents,
        bandId: schema.deal_memo.band_id,
        bandName: schema.band.name,
        status: schema.invoice.status,
        currency: schema.invoice.currency,
        netCents: schema.invoice.subtotal_net_cents,
        grossCents: schema.invoice.total_gross_cents
      })
      .from(schema.invoice)
      .leftJoin(
        schema.invoice_party_snapshot,
        eq(schema.invoice_party_snapshot.id, schema.invoice.recipient_snapshot_id)
      )
      .leftJoin(schema.deal_memo, eq(schema.invoice.deal_memo_id, schema.deal_memo.id))
      .leftJoin(schema.band, eq(schema.deal_memo.band_id, schema.band.id))
      .where(
        and(like(schema.invoice.issue_date, `${year}-%`), inArray(schema.invoice.status, ON_RECORD))
      )
      .all()
  }

  /** The years anything happened in, newest first */
  years(): number[] {
    const rows = db
      .select({ year: sql<string>`substr(${schema.deal_memo.date}, 1, 4)` })
      .from(schema.deal_memo)
      .union(
        db
          .select({ year: sql<string>`substr(${schema.invoice.issue_date}, 1, 4)` })
          .from(schema.invoice)
      )
      .all()
    return rows
      .map((row) => Number(row.year))
      .filter((year) => Number.isInteger(year) && year > 1900)
      .sort((a, b) => b - a)
  }
}
