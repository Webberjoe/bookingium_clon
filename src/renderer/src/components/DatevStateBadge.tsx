import type { ReactNode } from 'react'
import { CheckCircle2, Clock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { ReceiptDatevState } from '../../../main/api/schemas/receipt.schema'
import { t } from '../../../main/i18n/translate'

/** Whether an invoice or receipt went to DATEV; `none` shows `notYet` */
export function DatevStateBadge({
  state,
  notYet = t('offen')
}: {
  state: ReceiptDatevState
  notYet?: ReactNode
}) {
  if (state === 'sent')
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3" /> {t('übergeben')}
      </Badge>
    )
  if (state === 'external')
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle2 className="h-3 w-3" /> {t('direkt in DATEV')}
      </Badge>
    )
  if (state === 'pending')
    return (
      <Badge variant="outline" className="gap-1">
        <Clock className="h-3 w-3" /> {t('wird bestätigt')}
      </Badge>
    )
  return <span className="text-muted-foreground">{notYet}</span>
}
