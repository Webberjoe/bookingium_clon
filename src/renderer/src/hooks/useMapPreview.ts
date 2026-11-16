import { trpcReact } from '@/lib/trpc'
import { isModuleShown } from '../../../main/edition/edition'
import type { RadiusDefaults } from '@/components/map/radiusDisplay'

/**
 * The "Karte (experimentell)" setting and the radius clause defaults. Off (and while the
 * settings load), the renderer shows no radius fields - they only matter for the map. An
 * edition without the map (Branchenprofil) has it off whatever is stored.
 */
export function useMapPreview(): { enabled: boolean; defaults: RadiusDefaults | null } {
  const settings = trpcReact.settings.get.useQuery().data
  return {
    enabled: isModuleShown('map') && settings?.mapPreview === true,
    defaults: settings ? { club: settings.radiusClub, festival: settings.radiusFestival } : null
  }
}
