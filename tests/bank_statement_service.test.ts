// Bank statements stored and assigned: re-import, partial payments, invoice status, receipts
import 'reflect-metadata'
import { describe, it, expect } from 'vitest'
import { container } from 'tsyringe'
import { eq } from 'drizzle-orm'
import { CompanyService } from '../src/main/services/CompanyService'
import { BankStatementService } from '../src/main/services/BankStatementService'
import { db } from '../src/main/db/index'
import { schema } from '../src/main/db/schema'
import { setupTestDb } from './helpers/setup'
import { InvoiceRepository } from '../src/main/repositories/InvoiceRepository'
import { InvoiceMapper } from '../src/main/api/mappers/invoice.mapper'

setupTestDb()

const csv = (lines: string[]): Uint8Array =>
  new TextEncoder().encode(
    [
      'Buchungstag;Name Zahlungsbeteiligter;IBAN Zahlungsbeteiligter;Verwendungszweck;Betrag',
      ...lines
    ].join('\r\n')
  )

async function issuedInvoice(number: number, grossCents: number) {
  const company = await container
    .resolve(CompanyService)
    .createCompany({ name: 'Beispiel Agentur GmbH' })
  const snapshot = db
    .insert(schema.invoice_party_snapshot)
    .values({ kind: 'band', legal_name: 'Muster Band GbR', iban: 'DE89370400440532013000' })
    .returning({ id: schema.invoice_party_snapshot.id })
    .get()
  return db
    .insert(schema.invoice)
    .values({
      company_id: company.id,
      recipient_snapshot_id: snapshot.id,
      invoice_number: number,
      status: 'issued',
      total_gross_cents: grossCents
    })
    .returning({ id: schema.invoice.id })
    .get().id
}

const statusOf = (id: number) =>
  db
    .select({ status: schema.invoice.status })
    .from(schema.invoice)
    .where(eq(schema.invoice.id, id))
    .get()!.status

describe('bank statement service', () => {
  const service = container.resolve(BankStatementService)

  it('stores a statement once, asks for columns it does not know', () => {
    const file = csv([
      '01.12.2026;Muster Band GbR;;RE 7001;100,00',
      '02.12.2026;Beispiel Bank;;Gebühr;-5,00'
    ])
    expect(service.import(file, 'umsatz.csv')).toEqual({ kind: 'imported', added: 2, skipped: 0 })
    expect(service.import(file, 'umsatz.csv')).toEqual({ kind: 'imported', added: 0, skipped: 2 })
    const odd = new TextEncoder().encode('A;B\r\n1;2\r\n')
    expect(service.import(odd, 'x.csv')).toEqual({ kind: 'mapping', headers: ['A', 'B'] })
    // Picked columns that hold no date: nothing to import
    expect(() =>
      service.import(odd, 'x.csv', {
        date: 0,
        amount: 1,
        name: -1,
        iban: -1,
        purpose: -1,
        currency: -1
      })
    ).toThrow('keine Buchungen')
  })

  it('marks an invoice paid after two partial payments and opens it again when one is taken back', async () => {
    const invoiceId = await issuedInvoice(2026101, 119000)
    service.import(
      csv([
        '03.12.2026;Muster Band GbR;DE89370400440532013000;Anzahlung RE 2026101;500,00',
        '10.12.2026;Muster Band GbR;DE89370400440532013000;Rest 2026101;690,00'
      ]),
      'teil.csv'
    )
    const open = service.list({ filter: 'open', page: 1, pageSize: 50, search: '2026101' })
    expect(open.items).toHaveLength(2)
    expect(
      open.items.every((item) => item.suggestions[0]?.id === invoiceId && item.suggestions[0].sure)
    ).toBe(true)

    expect(await service.acceptSure()).toBeGreaterThanOrEqual(2)
    expect(statusOf(invoiceId)).toBe('paid')
    const history = db
      .select()
      .from(schema.invoice_status_change)
      .where(eq(schema.invoice_status_change.invoice_id, invoiceId))
      .all()
    expect(history.map((row) => row.status)).toContain('paid')

    const done = service.list({ filter: 'all', page: 1, pageSize: 50, search: '2026101' })
    const allocation = done.items[0].allocations[0]
    await service.removeAllocation(allocation.id)
    expect(statusOf(invoiceId)).toBe('issued')
  })

  it('refuses money out for an invoice and more than the booking holds', async () => {
    const invoiceId = await issuedInvoice(2026102, 1000)
    service.import(csv(['04.12.2026;Beispiel Hotel;;Zimmer;-40,00']), 'out.csv')
    const out = service.list({ filter: 'open', page: 1, pageSize: 50, search: 'Zimmer' }).items[0]
    await expect(
      service.allocate({ transactionId: out.row.id, target: { kind: 'invoice', id: invoiceId } })
    ).rejects.toThrow('Abbuchung')

    const receipt = db
      .insert(schema.receipt)
      .values({
        amount_cents: 4000,
        supplier_name: 'Beispiel Hotel',
        file_name: 'h.pdf',
        file_path: 'r/h.pdf',
        file_size: 1
      })
      .returning({ id: schema.receipt.id })
      .get()
    await expect(
      service.allocate({
        transactionId: out.row.id,
        target: { kind: 'receipt', id: receipt.id },
        amountCents: 5000
      })
    ).rejects.toThrow('höher')
    await service.allocate({
      transactionId: out.row.id,
      target: { kind: 'receipt', id: receipt.id }
    })
    expect(
      service.list({ filter: 'open', page: 1, pageSize: 50, search: 'Zimmer' }).items
    ).toHaveLength(0)
  })

  it('leaves ignored bookings out of the open list', () => {
    service.import(csv(['05.12.2026;Beispiel Versicherung;;Beitrag;-12,00']), 'ign.csv')
    const row = service.list({ filter: 'open', page: 1, pageSize: 50, search: 'Versicherung' })
      .items[0]
    service.setIgnored(row.row.id, true)
    expect(
      service.list({ filter: 'open', page: 1, pageSize: 50, search: 'Versicherung' }).items
    ).toHaveLength(0)
  })

  it('lists an invoice with what is paid and whether it went to DATEV', async () => {
    const invoiceId = await issuedInvoice(2026103, 20000)
    const companyId = db
      .select({ id: schema.invoice.company_id })
      .from(schema.invoice)
      .where(eq(schema.invoice.id, invoiceId))
      .get()!.id
    const listed = async () =>
      (await container.resolve(InvoiceRepository).listByCompany(companyId))
        .map((entity) => InvoiceMapper.toListItemDto(entity))
        .find((invoice) => invoice.id === invoiceId)!
    expect(await listed()).toMatchObject({ paidAmount: 0, datev: 'none' })

    service.import(csv(['06.12.2026;Muster Band GbR;;RE 2026103;50,00']), 'part.csv')
    const row = service.list({ filter: 'open', page: 1, pageSize: 50, search: '2026103' }).items[0]
    await service.allocate({
      transactionId: row.row.id,
      target: { kind: 'invoice', id: invoiceId }
    })
    const transfer = {
      invoice_id: invoiceId,
      to: 'upload@duo.example.test',
      file_name: 'RE-2026103.pdf',
      mail_account_id: 'a',
      send_key: 'k-2026103'
    }
    db.insert(schema.datev_transfer).values(transfer).run()
    expect(await listed()).toMatchObject({ paidAmount: 50, status: 'issued', datev: 'pending' })
    db.update(schema.datev_transfer)
      .set({ status: 'sent', sent_at: '2026-12-06 10:00:00' })
      .where(eq(schema.datev_transfer.send_key, 'k-2026103'))
      .run()
    expect((await listed()).datev).toBe('sent')
  })
})
