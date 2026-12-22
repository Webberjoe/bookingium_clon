import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { t } from '../../../../main/i18n/translate'
import type { JobWhen } from './jobWhen'

/** Branchenprofil (clone), general edition: a job's first and last day and its times */
export function JobTimeFields({
  value,
  onChange
}: {
  value: JobWhen
  onChange: (value: JobWhen) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div className="space-y-1.5">
        <Label htmlFor="job-date">{t('Datum')}</Label>
        <Input
          id="job-date"
          type="date"
          value={value.date}
          onChange={(event) => onChange({ ...value, date: event.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="job-end">{t('Letzter Tag (optional)')}</Label>
        <Input
          id="job-end"
          type="date"
          min={value.date || undefined}
          value={value.endDate ?? ''}
          onChange={(event) => onChange({ ...value, endDate: event.target.value || null })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="job-start">{t('Beginn (optional)')}</Label>
        <Input
          id="job-start"
          type="time"
          value={value.startTime}
          onChange={(event) => onChange({ ...value, startTime: event.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="job-finish">{t('Ende (optional)')}</Label>
        <Input
          id="job-finish"
          type="time"
          value={value.endTime}
          onChange={(event) => onChange({ ...value, endTime: event.target.value })}
        />
      </div>
    </div>
  )
}
