import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { confirmAction } from '@/lib/confirm'
import { toast } from '@/lib/toast'
import { currentEdition, isEdition, type EditionId } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'
import { EDITION_OPTIONS } from './editionOptions'

/**
 * Branchenprofil (clone): "Branche" in Einstellungen › Allgemein - which wording the app uses,
 * which modules it shows and whose data it opens: every industry has its own. The sample data of an
 * industry is a third place, to look around without touching the own data.
 */
export function EditionCard() {
  const active = currentEdition()
  const sample = window.api.isSampleData()

  const choose = async (value: string): Promise<void> => {
    if (!isEdition(value) || value === active) return
    const label = EDITION_OPTIONS.find((option) => option.id === value)?.label ?? value
    const confirmed = await confirmAction({
      title: t('Branche „{{label}}“ verwenden?', { label }),
      description: t(
        'Die App startet neu und öffnet die Daten dieser Branche. Die jetzigen bleiben erhalten und sind nach dem Zurückwechseln wieder da.'
      ),
      confirmLabel: t('Branche wechseln')
    })
    if (!confirmed) return
    open(value, false)
  }
  const open = (edition: EditionId, withSample: boolean): void =>
    void window.api.setEdition(edition, withSample).catch((error: unknown) =>
      toast.error(t('Die Branche konnte nicht gespeichert werden.'), {
        description: error instanceof Error ? error.message : String(error)
      })
    )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Branche')}</CardTitle>
        <CardDescription>
          {t(
            'Bestimmt Begriffe und Menü der App auf diesem Computer. Jede Branche hat ihre eigenen Daten.'
          )}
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
        {/* The general edition has no sample data of its own */}
        {active !== 'general' && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="max-w-[60ch] text-sm text-muted-foreground">
              {sample
                ? t('Gerade sind Beispieldaten geöffnet. Ihre eigenen Daten sind unverändert.')
                : t(
                    'Zum Ansehen und Ausprobieren: erfundene Beispieldaten, getrennt von Ihren eigenen. Die App startet dafür neu.'
                  )}
            </p>
            <Button variant="outline" onClick={() => open(active, !sample)}>
              {sample ? t('Zurück zu meinen Daten') : t('Beispieldaten öffnen')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
