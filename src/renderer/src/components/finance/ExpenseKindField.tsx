import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import type { ExpenseKind } from '../../../../main/finance/finance'
import { t } from '../../../../main/i18n/translate'
import { KIND_OPTIONS } from './labels'

/** A receipt's own Kostenart; empty, the one of its supplier counts */
export function ExpenseKindField({
  value,
  onChange
}: {
  value: ExpenseKind | null
  onChange: (kind: ExpenseKind | null) => void
}) {
  const id = useId()
  return (
    <>
      <Label htmlFor={id} className="mb-1 block">
        {t('Kostenart')}
      </Label>
      <SearchableSelect<ExpenseKind>
        id={id}
        value={value}
        onChange={onChange}
        options={KIND_OPTIONS}
        noneLabel={t('Wie beim Lieferanten')}
        placeholder={t('Wie beim Lieferanten')}
      />
    </>
  )
}
