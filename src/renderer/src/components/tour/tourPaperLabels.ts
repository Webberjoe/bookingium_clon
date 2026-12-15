// Labels of the papers a tour abroad needs (stored values stay as they are)
import type { TourPaperKind } from '../../../../main/api/schemas/event_step.schema'
import { t } from '../../../../main/i18n/translate'

export const TOUR_PAPER_LABELS: Record<TourPaperKind, string> = {
  a1: t('A1-Bescheinigung'),
  visa: t('Visum'),
  carnet: t('Carnet ATA'),
  work_permit: t('Arbeitserlaubnis'),
  other: t('Sonstiges')
}
