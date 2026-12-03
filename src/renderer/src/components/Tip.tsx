import { Lightbulb, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { dismissed, isTipShown, setTipState, TIPS, type TipId } from '@/lib/tips'
import { useTipState } from '@/hooks/useTipState'
import { t } from '../../../main/i18n/translate'

/**
 * #253: a short tip about the feature next to it. Clicked away once, it stays away on this
 * computer; Einstellungen › Allgemein brings all tips back or turns them off.
 */
export function Tip({ id, className }: { id: TipId; className?: string }) {
  const state = useTipState()
  if (!isTipShown(state, id)) return null
  const tip = TIPS[id]
  return (
    <aside
      aria-label={t('Tipp: {{title}}', { title: tip.title })}
      className={cn(
        'flex items-start gap-3 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm',
        className
      )}
    >
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 fill-amber-300/60 text-amber-500 dark:fill-amber-400/20 dark:text-amber-400" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{tip.title}</p>
        <p className="text-muted-foreground">{tip.text}</p>
      </div>
      <button
        type="button"
        className="-mr-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label={t('Tipp ausblenden')}
        title={t('Tipp ausblenden')}
        onClick={() => setTipState((current) => dismissed(current, id))}
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  )
}
