// Branchenprofil (clone), general edition: the offer's lines as typed in the form (pure).

import { centsOf } from '@/components/rental/bookingForm'
import type { JobLine } from '../../../../main/rental/job'
import { t } from '../../../../main/i18n/translate'

export type JobLineForm = {
  /** Only for the list's keys */
  key: number
  description: string
  quantity: string
  unit: JobLine['unit']
  price: string
}

export const typedCents = (cents: number): string => (cents / 100).toFixed(2).replace('.', ',')

export function lineFormOf(line: JobLine, key: number): JobLineForm {
  return {
    key,
    description: line.description,
    quantity: String(line.quantity).replace('.', ','),
    unit: line.unit,
    price: typedCents(line.unitPriceCents)
  }
}

/** "2,5" as a number; undefined for anything else */
function quantityOf(text: string): number | undefined {
  const value = text.trim().replace(',', '.')
  return /^\d+(\.\d{1,3})?$/.test(value) && Number(value) > 0 ? Number(value) : undefined
}

/** One typed line, or what is wrong with it */
export function lineOf(form: JobLineForm): JobLine | { error: string } {
  const description = form.description.trim()
  if (!description) return { error: t('Bitte jede Position benennen.') }
  const quantity = quantityOf(form.quantity)
  if (quantity === undefined) {
    return {
      error: t('Menge bei „{{name}}“ bitte als Zahl, z. B. 2 oder 2,5.', { name: description })
    }
  }
  const unitPriceCents = centsOf(form.price)
  if (unitPriceCents === undefined || unitPriceCents === null) {
    return {
      error: t('Preis bei „{{name}}“ bitte in Euro, z. B. 60 oder 60,50.', { name: description })
    }
  }
  return { description, quantity, unit: form.unit, unitPriceCents }
}

/** All lines; a completely empty one is left out */
export function linesOf(forms: JobLineForm[]): JobLine[] | { error: string } {
  const lines: JobLine[] = []
  for (const form of forms) {
    if (!form.description.trim() && !form.price.trim()) continue
    const line = lineOf(form)
    if ('error' in line) return line
    lines.push(line)
  }
  return lines
}
