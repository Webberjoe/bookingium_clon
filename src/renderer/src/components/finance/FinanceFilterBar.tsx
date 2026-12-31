import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MultiSelect } from '@/components/ui/multi-select'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { TERMS } from '../../../../main/api/terms'
import {
  PERIODS,
  type FinanceEntry,
  type FinanceFilter,
  type Period,
  type Range
} from '../../../../main/finance/finance'
import { t } from '../../../../main/i18n/translate'
import type { FinanceSearch } from './filterState'
import { KIND_OPTIONS, PERIOD_LABELS } from './labels'

/** Period, customer or supplier, project and Kostenart: they narrow down everything below */
export function FinanceFilterBar({
  entries,
  search,
  range,
  onChange
}: {
  entries: FinanceEntry[]
  search: FinanceSearch
  range: Range
  onChange: (changes: Partial<FinanceSearch>) => void
}) {
  // Each once, by name; the newest entry's name counts
  const partners = new Map<string, string>()
  const projects = new Map<number, string>()
  for (const entry of entries) {
    if (entry.partnerKey && !partners.has(entry.partnerKey)) {
      partners.set(entry.partnerKey, entry.partner)
    }
    if (entry.projectId !== null) projects.set(entry.projectId, entry.project ?? '')
  }
  const byLabel = (a: { label: string }, b: { label: string }): number =>
    a.label.localeCompare(b.label)
  const filtered = search.partners || search.projects || search.kinds

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Filter')}>
      <Select
        value={search.period ?? 'this_year'}
        // An own period begins with the days shown so far
        onValueChange={(period) =>
          onChange({
            period: period as Period,
            from: period === 'custom' ? range.from : undefined,
            to: period === 'custom' ? range.to : undefined
          })
        }
      >
        <SelectTrigger className="w-44" aria-label={t('Zeitraum')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERIODS.map((period) => (
            <SelectItem key={period} value={period}>
              {PERIOD_LABELS[period]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {search.period === 'custom' && (
        <>
          <Input
            type="date"
            className="w-40"
            aria-label={t('Von')}
            value={range.from}
            onChange={(event) => event.target.value && onChange({ from: event.target.value })}
          />
          <Input
            type="date"
            className="w-40"
            aria-label={t('Bis')}
            value={range.to}
            onChange={(event) => event.target.value && onChange({ to: event.target.value })}
          />
        </>
      )}
      <MultiSelect
        className="w-56"
        aria-label={t('Kunden und Lieferanten')}
        placeholder={t('Alle Kunden und Lieferanten')}
        value={search.partners ?? []}
        options={[...partners].map(([value, label]) => ({ value, label })).sort(byLabel)}
        onChange={(value) => onChange({ partners: value.length > 0 ? value : undefined })}
      />
      {projects.size > 0 && (
        <MultiSelect
          className="w-48"
          aria-label={TERMS.event.plural}
          placeholder={t('Alle {{name}}', { name: TERMS.event.plural })}
          value={(search.projects ?? []).map(String)}
          options={[...projects].map(([id, label]) => ({ value: String(id), label })).sort(byLabel)}
          onChange={(value) =>
            onChange({ projects: value.length > 0 ? value.map(Number) : undefined })
          }
        />
      )}
      <MultiSelect
        className="w-44"
        aria-label={t('Kostenarten')}
        placeholder={t('Alle Kostenarten')}
        value={search.kinds ?? []}
        options={[...KIND_OPTIONS, { value: 'none', label: t('Ohne Kostenart') }]}
        onChange={(value) =>
          onChange({ kinds: value.length > 0 ? (value as FinanceFilter['kinds']) : undefined })
        }
      />
      {filtered && (
        <Button
          variant="ghost"
          onClick={() => onChange({ partners: undefined, projects: undefined, kinds: undefined })}
        >
          {t('Filter aufheben')}
        </Button>
      )}
    </div>
  )
}
