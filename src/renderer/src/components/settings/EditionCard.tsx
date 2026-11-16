import { confirmAction } from '@/lib/confirm'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  currentEdition,
  EDITIONS,
  EditionId,
  type EditionId as EditionIdType
} from '../../../../main/edition/edition'

/**
 * "Branche" (Einstellungen › Allgemein): the edition, i.e. which nouns the app uses and which
 * pages it shows. The window reloads after the change, because menu titles and label maps are
 * built once per page load (main/edition/edition.ts). The data stays as it is.
 */
export function EditionCard() {
  const active = currentEdition()

  const updateSettings = trpcReact.settings.update.useMutation({
    onSuccess: () => window.location.reload(),
    onError: (error) =>
      toast.error('Einstellung konnte nicht gespeichert werden', { description: error.message })
  })

  const choose = async (value: string) => {
    const edition: EditionIdType = EditionId.parse(value)
    if (edition === active) return
    const confirmed = await confirmAction({
      title: `Branche „${EDITIONS[edition].label}“ verwenden?`,
      description:
        'Die App wird neu geladen. Begriffe und Menü ändern sich, alle Daten bleiben erhalten.',
      confirmLabel: 'Branche wechseln'
    })
    if (confirmed) updateSettings.mutate({ edition })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Branche</CardTitle>
        <CardDescription>
          Bestimmt Begriffe und Menü der App. Die Daten bleiben gleich.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <RadioGroup
          value={active}
          onValueChange={(value) => void choose(value)}
          disabled={updateSettings.isPending}
          aria-label="Branche"
          className="gap-3"
        >
          {Object.values(EDITIONS).map((edition) => (
            <div key={edition.id} className="flex items-start gap-3">
              <RadioGroupItem
                id={`settings-edition-${edition.id}`}
                value={edition.id}
                className="mt-0.5"
              />
              <div className="space-y-0.5">
                <Label htmlFor={`settings-edition-${edition.id}`}>{edition.label}</Label>
                <p className="text-xs text-muted-foreground">{edition.description}</p>
              </div>
            </div>
          ))}
        </RadioGroup>
      </CardContent>
    </Card>
  )
}
