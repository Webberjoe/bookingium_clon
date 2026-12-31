// Branchenprofil (clone): the Auswertung - what counts as income and expense, the comparison with
// the year before, the Kostenarten and the hints.
import 'reflect-metadata'
import { beforeAll, describe, expect, it } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { ensureConstructionTables } from '../src/main/construction/tables'
import { ensureRentalTables } from '../src/main/rental/stay'
import {
  byMonth,
  dependence,
  expensesOf,
  filterEntries,
  groupEntries,
  incomeOf,
  possibleDuplicates,
  rangeBefore,
  rangeOf,
  runningCosts,
  slowPayers,
  sumOf,
  type FinanceEntry
} from '../src/main/finance/finance'
import {
  ensureFinanceTables,
  financeData,
  receiptKind,
  setExpenseKind
} from '../src/main/finance/FinanceService'
import { ExportService, tableOf } from '../src/main/services/ExportService'
import {
  rangeOfSearch,
  validateFinanceSearch
} from '../src/renderer/src/components/finance/filterState'

setupTestDb()

const TODAY = '2041-05-10'
let next = 0
const entry = (
  day: string,
  grossCents: number,
  more: Partial<FinanceEntry> = {}
): FinanceEntry => ({
  key: `receipt-${(next += 1)}`,
  source: 'receipt',
  id: next,
  direction: 'out',
  day,
  partnerKey: 'name-probe',
  partner: 'Probe',
  partnerCompanyId: null,
  projectId: null,
  project: null,
  kind: null,
  reference: '',
  grossCents,
  netCents: null,
  openCents: 0,
  dueDate: null,
  paidDay: null,
  ...more
})

describe('periods', () => {
  it('spans whole months, also over the turn of the year', () => {
    expect(rangeOf('last_month', '2041-01-15')).toEqual({ from: '2040-12-01', to: '2040-12-31' })
    expect(rangeOf('last_quarter', '2041-02-01')).toEqual({ from: '2040-10-01', to: '2040-12-31' })
    expect(rangeOf('last_12_months', TODAY)).toEqual({ from: '2040-06-01', to: '2041-05-31' })
    expect(rangeOf('last_year', TODAY)).toEqual({ from: '2040-01-01', to: '2040-12-31' })
  })

  it('compares a running period only up to today, and keeps the end of February', () => {
    expect(rangeBefore(rangeOf('this_year', TODAY), TODAY)).toEqual({
      from: '2040-01-01',
      to: '2040-05-10'
    })
    expect(rangeBefore({ from: '2041-02-01', to: '2041-02-28' }, TODAY).to).toBe('2040-02-29')
    expect(rangeBefore({ from: '2040-02-29', to: '2040-02-29' }, TODAY)).toEqual({
      from: '2039-02-28',
      to: '2039-02-28'
    })
  })

  it('reads the filter from the URL and ignores what makes no sense', () => {
    expect(
      validateFinanceSearch({ view: 'nope', kinds: ['fees', 'x', 'none'], projects: ['1', 2] })
    ).toMatchObject({ view: undefined, kinds: ['fees', 'none'], projects: [2] })
    expect(
      rangeOfSearch({ period: 'custom', from: '2041-03-01', to: '2041-02-01' }, TODAY)
    ).toEqual({ from: '2041-02-01', to: '2041-03-01' })
  })
})

describe('sums', () => {
  it('lists every month and groups next to the year before', () => {
    const now = [
      entry('2041-01-05', 100, { kind: 'fees' }),
      entry('2041-03-05', 300, { kind: 'travel' })
    ]
    const before = [
      entry('2040-01-05', 200, { kind: 'fees' }),
      entry('2040-02-05', 50, { kind: 'office' })
    ]
    expect(byMonth(now, { from: '2041-01-01', to: '2041-03-31' }).map((m) => m.outCents)).toEqual([
      100, 0, 300
    ])
    expect(groupEntries(now, before, 'kind').map((g) => [g.key, g.cents, g.beforeCents])).toEqual([
      ['travel', 300, 0],
      ['fees', 100, 200],
      ['office', 0, 50]
    ])
    expect(groupEntries(now, before, 'month').map((g) => [g.key, g.beforeCents])).toEqual([
      ['2041-01', 200],
      ['2041-02', 50],
      ['2041-03', 0]
    ])
  })

  it('leaves own accounts and private out unless asked for, and keeps income with a Kostenart', () => {
    const all = [
      entry('2041-01-05', 100, { kind: 'excluded' }),
      entry('2041-01-05', 200, { kind: 'fees' }),
      entry('2041-01-05', 400, { direction: 'in' })
    ]
    const none = { partners: [], projects: [], kinds: [] }
    expect(sumOf(filterEntries(all, none))).toBe(600)
    expect(sumOf(filterEntries(all, { ...none, kinds: ['none'] }))).toBe(400)
    expect(sumOf(filterEntries(all, { ...none, kinds: ['excluded'] }))).toBe(500)
  })
})

describe('hints', () => {
  it('finds costs that come back by themselves and what they cost before', () => {
    const rent = ['2041-01-03', '2041-02-03', '2041-03-03', '2041-04-03', '2041-05-03']
    const costs = rent.map((day, i) => entry(day, i < 3 ? 1000 : 1150))
    expect(runningCosts(costs, TODAY)).toMatchObject([
      { every: 'month', cents: 1150, earlierCents: 1000, yearCents: 13_800 }
    ])
    // Ended long ago, or bought now and then: nothing that runs
    expect(runningCosts(costs, '2041-08-01')).toEqual([])
    expect(runningCosts([costs[0], costs[1], entry('2041-04-20', 1000)], TODAY)).toEqual([])
  })

  it('takes the same number or close days for a duplicate, not two numbers', () => {
    const first = entry('2041-01-05', 500, { reference: 'RE 12-3' })
    const pairs = (other: FinanceEntry) => possibleDuplicates([first, other]).length
    expect(pairs(entry('2041-03-05', 500, { reference: 're123' }))).toBe(1)
    expect(pairs(entry('2041-01-06', 500, { reference: 'RE 12-4' }))).toBe(0)
    expect(pairs(entry('2041-01-07', 500))).toBe(1)
    expect(pairs(entry('2041-01-12', 500))).toBe(0)
    expect(pairs(entry('2041-01-07', 501))).toBe(0)
  })

  it('names who pays late and who brings most', () => {
    const bill = (partnerKey: string, more: Partial<FinanceEntry>) =>
      entry('2041-01-01', 1000, {
        source: 'invoice',
        direction: 'in',
        partnerKey,
        dueDate: '2041-01-15',
        ...more
      })
    const income = [
      bill('a', { paidDay: '2041-02-14' }),
      bill('b', { paidDay: '2041-01-10' }),
      bill('c', { openCents: 400 })
    ]
    expect(
      slowPayers(income, TODAY).map((p) => [p.partnerKey, p.lateDays, p.overdueCents])
    ).toEqual([
      ['c', 0, 400],
      ['a', 30, 0]
    ])
    expect(dependence(groupEntries(income, [], 'partner'))).toBeNull()
    expect(
      dependence(groupEntries([...income, bill('a', { grossCents: 5000 })], [], 'partner'))
    ).toMatchObject({ key: 'a', share: 0.75 })
  })
})

describe('what counts', () => {
  beforeAll(() => {
    const { sqlite } = getTestDb()
    ensureRentalTables(sqlite)
    ensureConstructionTables(sqlite)
    ensureFinanceTables(sqlite)
    sqlite.exec(`
      INSERT INTO company (id, name) VALUES (1, 'Eigene Muster GmbH'), (2, 'Lieferant Muster');
      INSERT INTO band (id, name, company_id) VALUES (1, 'Kunde Muster', 2);
      INSERT INTO deal_memo (id, name, band_id, date) VALUES (1, 'Lindenhof', 1, '2041-01-01');
      INSERT INTO invoice_party_snapshot (id, kind, legal_name) VALUES (1, 'other', 'Kunde Muster');
      INSERT INTO invoice (id, invoice_number, company_id, recipient_snapshot_id, deal_memo_id,
        issue_date, due_date, status, currency, subtotal_net_cents, total_gross_cents, kind,
        cancels_invoice_id) VALUES
        (1, 1, 1, 1, 1, '2041-01-10', '2041-01-24', 'issued', 'EUR', 10000, 11900, 'invoice', NULL),
        (2, 2, 1, 1, NULL, '2041-02-10', NULL, 'cancelled', 'EUR', 5000, 5950, 'invoice', NULL),
        (3, 3, 1, 1, NULL, '2041-02-11', NULL, 'issued', 'EUR', -5000, -5950, 'cancellation', 2),
        (4, NULL, 1, 1, NULL, '2041-03-10', NULL, 'draft', 'EUR', 7000, 8330, 'invoice', NULL),
        (5, 4, 1, 1, NULL, '2041-03-10', NULL, 'issued', 'USD', 7000, 8330, 'invoice', NULL);
      INSERT INTO receipt (id, receipt_date, amount_cents, supplier_company_id, supplier_name,
        reference, file_name, file_path, file_size) VALUES
        (1, '2041-01-05', 1000, 2, '', 'A', 'a', 'a', 1),
        (2, '2041-02-05', 2000, 2, '', 'B', 'b', 'b', 1),
        (3, '2041-02-06', 3000, NULL, 'Tankstelle Muster', '', 'c', 'c', 1),
        (4, NULL, 3000, NULL, 'Tankstelle Muster', '', 'd', 'd', 1);
      INSERT INTO build_cost (id, project_id, cost_group, name, created_at)
        VALUES (1, 1, 300, 'Dach', '2041-01-01');
      INSERT INTO build_invoice (id, cost_id, receipt_id, day, number, net_cents, created_at)
        VALUES (1, 1, 3, '2041-02-06', '', 2521, '2041-01-01');
      INSERT INTO bank_transaction (id, booking_date, amount_cents, counterparty_name, fingerprint,
        ignored) VALUES
        (1, '2041-01-20', 4000, 'Kunde Muster', 'f1', 0),
        (2, '2041-03-01', -500, 'Bank Muster', 'f2', 1),
        (3, '2041-03-02', -700, 'Unbekannt', 'f3', 0),
        (4, '2041-02-07', -2000, 'Lieferant Muster', 'f4', 0);
      INSERT INTO payment_allocation (id, transaction_id, invoice_id, receipt_id, amount_cents)
        VALUES (1, 1, 1, NULL, 4000), (2, 4, NULL, 2, 2000);`)
  })

  it('takes issued invoices, receipts and fees of the bank, each once', () => {
    const data = financeData()
    expect(sumOf(incomeOf(data.entries))).toBe(11_900)
    expect(data.entries.find(({ key }) => key === 'invoice-1')).toMatchObject({
      openCents: 7900,
      partner: 'Kunde Muster',
      project: 'Lindenhof'
    })
    // The booking that paid receipt 2 is not a second expense
    expect(expensesOf(data.entries).map(({ key }) => key)).toEqual([
      'bank-2',
      'receipt-3',
      'receipt-2',
      'receipt-1'
    ])
    expect(data).toMatchObject({
      incomplete: 1,
      otherCurrency: 1,
      withoutReceipt: [{ day: '2041-03-02', cents: 700 }]
    })
    expect(data.entries.find(({ key }) => key === 'receipt-2')).toMatchObject({
      openCents: 0,
      paidDay: '2041-02-07'
    })
    // On a building project's cost line without a word of its own
    expect(data.entries.find(({ key }) => key === 'receipt-3')).toMatchObject({
      kind: 'subcontract',
      project: 'Lindenhof'
    })
  })

  it('uses the Kostenart of the supplier until a receipt has its own', () => {
    const kinds = () =>
      Object.fromEntries(financeData().entries.map(({ key, kind }) => [key, kind]))
    setExpenseKind({ receiptId: null, companyId: 2, name: '', kind: 'material' })
    setExpenseKind({ receiptId: null, companyId: null, name: ' BANK muster ', kind: 'fees' })
    setExpenseKind({ receiptId: 1, companyId: null, name: '', kind: 'office' })
    expect(kinds()).toMatchObject({
      'receipt-1': 'office',
      'receipt-2': 'material',
      'bank-2': 'fees'
    })
    expect(receiptKind(1)).toBe('office')
    setExpenseKind({ receiptId: 1, companyId: null, name: '', kind: null })
    setExpenseKind({ receiptId: null, companyId: 2, name: '', kind: 'other' })
    expect(kinds()).toMatchObject({ 'receipt-1': 'other', 'receipt-2': 'other' })
  })

  it('writes the table as CSV for Excel', () => {
    const csv = ExportService.prototype.csv(
      tableOf({
        name: 'x',
        columns: [
          { header: 'Datum', kind: 'date' },
          { header: 'Brutto', kind: 'money' }
        ],
        rows: [['2041-01-05', 1234.5]]
      }),
      'de-DE'
    )
    expect(csv).toContain('05.01.2041;"1234,50"')
  })
})
