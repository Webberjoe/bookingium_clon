// Branchenprofil (clone), rental edition: what else takes a unit's nights, in words, and the
// question before a booking is stored over it.

import { confirmAction } from '@/lib/confirm'
import { formatShortDate } from '@/lib/utils'
import type { RentalConflictDto } from '../../../../main/rental/stay'
import { t } from '../../../../main/i18n/translate'
import { CHANNEL_LABELS } from './stayForm'

/** A booking's name, "Sperrzeit: Renovierung" or "Belegt laut Airbnb" */
export function conflictName(conflict: RentalConflictDto): string {
  if (conflict.portal) {
    return t('Belegt laut {{channel}}', { channel: CHANNEL_LABELS[conflict.portal] })
  }
  if (conflict.dealMemoId !== null) return conflict.name
  return conflict.name ? t('Sperrzeit: {{reason}}', { reason: conflict.name }) : t('Sperrzeit')
}

/** Asks before a booking is stored over taken nights; true when there are none */
export async function confirmConflicts(conflicts: RentalConflictDto[]): Promise<boolean> {
  if (conflicts.length === 0) return true
  return confirmAction({
    title: t('Doppelt belegen?'),
    description:
      t('Die Unterkunft ist in dieser Zeit schon belegt') +
      ': ' +
      conflicts
        .map(
          (conflict) =>
            `${conflictName(conflict)} (${formatShortDate(conflict.arrival)} – ${formatShortDate(conflict.departure)})`
        )
        .join(', '),
    confirmLabel: t('Trotzdem speichern'),
    destructive: true
  })
}
