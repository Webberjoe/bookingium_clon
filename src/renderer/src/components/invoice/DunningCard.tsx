import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { t } from '../../../../main/i18n/translate'

/** "1,5" or "1.5" as a number; null for anything else */
function parseDecimal(value: string): number | null {
  const text = value.trim().replace(',', '.')
  if (text === '') return 0
  const number = Number(text)
  return Number.isFinite(number) && number >= 0 ? number : null
}

/** Mahngebühr and Verzugszinsen of a Mahnung (Einstellungen › Rechnungen) */
export function DunningCard() {
  const utils = trpcReact.useUtils()
  const settings = trpcReact.settings.get.useQuery()
  const updateSettings = trpcReact.settings.update.useMutation({
    onSuccess: (saved) => {
      utils.settings.get.setData(undefined, saved)
      toast.success(t('Einstellung gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Einstellung konnte nicht gespeichert werden'), { description: error.message })
  })

  const field = (
    id: string,
    label: string,
    key: 'dunningFee' | 'dunningInterestRate',
    max: number,
    unit: string
  ) => {
    const stored = settings.data?.[key] ?? 0
    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{label}</Label>
        <div className="flex items-center gap-2">
          <Input
            // Remounted with the stored value, so a refused entry springs back
            key={stored}
            id={id}
            inputMode="decimal"
            className="max-w-28"
            defaultValue={stored ? stored.toLocaleString('de-DE') : ''}
            placeholder="0"
            disabled={settings.isLoading || updateSettings.isPending}
            onBlur={(e) => {
              const value = parseDecimal(e.target.value)
              if (value === null || value > max) {
                e.target.value = stored ? stored.toLocaleString('de-DE') : ''
                return
              }
              if (value !== stored) updateSettings.mutate({ [key]: value })
            }}
          />
          <span className="text-sm text-muted-foreground">{unit}</span>
        </div>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Mahnungen')}</CardTitle>
        <CardDescription>
          {t(
            'Was eine Mahnung zusätzlich verlangt. Jede Mahnung zählt mit (1. Mahnung, 2. Mahnung …); die Zahlungserinnerung davor bleibt ohne Kosten.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {field('settings-dunning-fee', t('Mahngebühr'), 'dunningFee', 1000, '€')}
          {field(
            'settings-dunning-interest',
            t('Verzugszinsen'),
            'dunningInterestRate',
            30,
            t('% pro Jahr')
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {t(
            'Leer oder 0 lässt es weg. Unter Firmen sind es meist 9 Prozentpunkte über dem Basiszinssatz der Bundesbank (§ 288 BGB), gerechnet ab Fälligkeit. Die Mahnung nennt dann Gebühr, Zinsen und den neuen Gesamtbetrag über den Platzhalter {Mahnkosten}.'
          )}
        </p>
      </CardContent>
    </Card>
  )
}
