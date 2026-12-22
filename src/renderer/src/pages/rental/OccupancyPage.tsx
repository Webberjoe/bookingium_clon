import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CleaningPlan } from '@/components/rental/CleaningPlan'
import { YearReport } from '@/components/rental/YearReport'
import { BlockDialog } from '@/components/rental/BlockDialog'
import { EMPTY_BLOCK, type BlockForm } from '@/components/rental/blockForm'
import { PortalGaps } from '@/components/rental/PortalGaps'
import { PortalLosses } from '@/components/rental/PortalLosses'
import { OccupancyPlan } from '@/components/rental/OccupancyPlan'
import {
  RentalBookingDialog,
  type RentalBookingPrefill
} from '@/components/rental/RentalBookingDialog'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone), rental edition: the Belegungsplan as a page - which unit is taken when,
 * and a new booking from a click on a free day.
 */
export default function OccupancyPage() {
  const [prefill, setPrefill] = useState<RentalBookingPrefill | null>(null)
  const [block, setBlock] = useState<BlockForm | null>(null)
  return (
    <div className="flex h-full w-full flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('Belegungsplan')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('Ein Klick auf einen freien Tag trägt dort eine neue Buchung ein.')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="outline" onClick={() => setBlock(EMPTY_BLOCK)}>
            {t('Sperrzeit eintragen')}
          </Button>
          <Button size="lg" className="gap-2" onClick={() => setPrefill({})}>
            <Plus className="h-4 w-4" />
            {t('Neue Buchung')}
          </Button>
        </div>
      </div>
      <PortalLosses />
      <PortalGaps onBook={setPrefill} />
      <Tabs defaultValue="plan" className="gap-6">
        <TabsList>
          <TabsTrigger value="plan">{t('Belegung')}</TabsTrigger>
          <TabsTrigger value="cleaning">{t('Putzplan')}</TabsTrigger>
          <TabsTrigger value="report">{t('Auswertung')}</TabsTrigger>
        </TabsList>
        <TabsContent value="cleaning">
          <CleaningPlan />
        </TabsContent>
        <TabsContent value="report">
          <YearReport />
        </TabsContent>
        <TabsContent value="plan" className="space-y-6">
          <OccupancyPlan
            onBook={setPrefill}
            title={t('Belegung')}
            onPickDay={(venueId, day) => setPrefill({ venueId, arrival: day })}
          />
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <span className="h-3 w-6 rounded-sm bg-primary/15" /> {t('Fest gebucht')}
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-6 rounded-sm border border-dashed border-primary/40 bg-primary/15" />
              {t('Angefragt / reserviert')}
            </li>
            <li className="flex items-center gap-2">
              <span className="h-3 w-6 rounded-sm bg-amber-500/25" />{' '}
              {t('Überschneidung: doppelt belegt')}
            </li>
          </ul>
        </TabsContent>
      </Tabs>
      <BlockDialog start={block} onClose={() => setBlock(null)} />
      <RentalBookingDialog
        isOpen={prefill !== null}
        prefill={prefill ?? undefined}
        onClose={() => setPrefill(null)}
        onSuccess={() => setPrefill(null)}
      />
    </div>
  )
}
