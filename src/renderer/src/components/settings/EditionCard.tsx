import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { confirmAction } from '@/lib/confirm'
import { toast } from '@/lib/toast'
import { currentEdition, isEdition } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'
import { EDITION_OPTIONS } from './editionOptions'

/**
 * Branchenprofil (clone): "Branche" in Einstellungen › Allgemein - which wording the app uses and
 * which modules it shows. Kept per computer like the language; the window reloads after a
 * change, because menu titles and label maps are built once per page load. The data stays.
 */
export function EditionCard() {
  const active = currentEdition()

  const choose = async (value: string): Promise<void> => {
    if (!isEdition(value) || value === active) return
    const label = EDITION_OPTIONS.find((option) => option.id === value)?.label ?? value
    const confirmed = await confirmAction({
      title: t('Branche „{{label}}“ verwenden?', { label }),
      description: t(
        'Die App wird neu geladen. Begriffe und Menü ändern sich, alle Daten bleiben erhalten.'
      ),
      confirmLabel: t('Branche wechseln')
    })
    if (!confirmed) return
    window.api.setEdition(value).catch((error: unknown) =>
      toast.error(t('Die Branche konnte nicht gespeichert werden.'), {
        description: error instanceof Error ? error.message : String(error)
      })
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Branche')}</CardTitle>
        <CardDescription>
          {t('Bestimmt Begriffe und Menü der App auf diesem Computer. Die Daten bleiben gleich.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <RadioGroup
          value={active}
          onValueChange={(value) => void choose(value)}
          aria-label={t('Branche')}
          className="gap-3"
        >
          {EDITION_OPTIONS.map((option) => (
            <div key={option.id} className="flex items-start gap-3">
              <RadioGroupItem
                id={`settings-edition-${option.id}`}
                value={option.id}
                className="mt-0.5"
              />
              <div className="space-y-0.5">
                <Label htmlFor={`settings-edition-${option.id}`}>{option.label}</Label>
                <p className="text-xs text-muted-foreground">{option.description}</p>
              </div>
            </div>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  )
}
