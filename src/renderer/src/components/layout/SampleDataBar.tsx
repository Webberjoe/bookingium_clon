import { toast } from '@/lib/toast'
import { currentEdition } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'

/** Branchenprofil (clone): on every page while the sample data is open, so nobody enters real work */
export function SampleDataBar() {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 bg-foreground px-4 py-1.5 text-sm text-background">
      <span>{t('Beispieldaten: alles hier ist erfunden.')}</span>
      <button
        type="button"
        className="rounded-sm font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background"
        onClick={() =>
          window.api.setEdition(currentEdition()).catch((error: unknown) =>
            toast.error(t('Die Branche konnte nicht gespeichert werden.'), {
              description: error instanceof Error ? error.message : String(error)
            })
          )
        }
      >
        {t('Zurück zu meinen Daten')}
      </button>
    </div>
  )
}
