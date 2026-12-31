// Branchenprofil (clone): the industries to choose from, in Einstellungen and at the first start
import type { EditionId } from '../../../../main/edition/edition'
import { t } from '../../../../main/i18n/translate'

export const EDITION_OPTIONS: ReadonlyArray<{ id: EditionId; label: string; description: string }> =
  [
    {
      id: 'music',
      label: t('Musik'),
      description: t('Booking und Bandmanagement: Bands, Clubs, Festivals, Auftrittsverträge.')
    },
    {
      id: 'general',
      label: t('Allgemein'),
      description: t(
        'Aufträge für Kunden, z. B. Agentur, Veranstaltungstechnik, Handwerk, Beratung.'
      )
    },
    {
      id: 'rental',
      label: t('Vermietung'),
      description: t('Ferienwohnungen und Unterkünfte: Gäste buchen eine Unterkunft.')
    },
    {
      id: 'construction',
      label: t('Bau'),
      description: t(
        'Bauprojekte: Organigramm, Kosten nach DIN 276, Terminplan mit Soll-Ist-Abgleich, Notizen.'
      )
    }
  ]
