import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { CsvMappingInput } from '../../../../main/api/schemas/bank_statement.schema'
import { t } from '../../../../main/i18n/translate'

const NONE = '-1'

/** The columns of a CSV export the import did not recognize, picked by hand */
export function CsvMappingDialog({
  headers,
  onSubmit,
  onClose
}: {
  headers: string[]
  onSubmit: (mapping: CsvMappingInput) => void
  onClose: () => void
}) {
  const [mapping, setMapping] = useState<CsvMappingInput>({
    date: -1,
    amount: -1,
    name: -1,
    iban: -1,
    purpose: -1,
    currency: -1
  })
  const fields: { key: keyof CsvMappingInput; label: string; required?: boolean }[] = [
    { key: 'date', label: t('Buchungstag'), required: true },
    { key: 'amount', label: t('Betrag'), required: true },
    { key: 'name', label: t('Name der Gegenseite') },
    { key: 'iban', label: t('IBAN der Gegenseite') },
    { key: 'purpose', label: t('Verwendungszweck') },
    { key: 'currency', label: t('Währung') }
  ]

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('Spalten zuordnen')}</DialogTitle>
          <DialogDescription>
            {t(
              'Die Spalten dieser CSV-Datei wurden nicht erkannt. Bitte wählen, welche Spalte was enthält.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-[auto_1fr] items-center gap-3">
          {fields.map((field) => (
            <div key={field.key} className="contents">
              <Label htmlFor={`csv-${field.key}`}>
                {field.label}
                {field.required ? ' *' : ''}
              </Label>
              <Select
                value={String(mapping[field.key])}
                onValueChange={(value) => setMapping({ ...mapping, [field.key]: Number(value) })}
              >
                <SelectTrigger id={`csv-${field.key}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!field.required && <SelectItem value={NONE}>{t('Keine')}</SelectItem>}
                  {field.required && mapping[field.key] < 0 && (
                    <SelectItem value={NONE}>{t('Auswählen…')}</SelectItem>
                  )}
                  {headers.map((header, index) => (
                    <SelectItem key={index} value={String(index)}>
                      {header || t('Spalte {{number}}', { number: index + 1 })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button
            disabled={mapping.date < 0 || mapping.amount < 0}
            onClick={() => onSubmit(mapping)}
          >
            {t('Importieren')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
