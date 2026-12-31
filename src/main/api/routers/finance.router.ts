import { initTRPC } from '@trpc/server'
import { z } from 'zod'
import {
  financeData,
  receiptKind,
  setExpenseKind,
  SetKindInput
} from '../../finance/FinanceService'
import { adminOnly } from '../access'

// Branchenprofil (clone): income and expenses of the Auswertung; closed in staff access

const t = initTRPC.create()
const adminProcedure = t.procedure.use(t.middleware(adminOnly))

export const financeRouter = t.router({
  data: adminProcedure.query(() => financeData()),
  receiptKind: adminProcedure
    .input(z.number().int().positive())
    .query(({ input }) => receiptKind(input)),
  setKind: adminProcedure.input(SetKindInput).mutation(({ input }) => setExpenseKind(input))
})
