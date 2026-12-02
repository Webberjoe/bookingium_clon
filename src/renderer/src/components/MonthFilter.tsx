import { Input } from '@/components/ui/input'
import { t } from '../../../main/i18n/translate'

/** A list's month filter ("YYYY-MM", '' = all months); the field's own clear button resets it */
export function MonthFilter({
  value,
  onChange
}: {
  value: string
  onChange: (month: string) => void
}) {
  return (
    <Input
      type="month"
      className="w-44"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={t('Monat')}
      title={t('Nur diesen Monat zeigen')}
    />
  )
}
