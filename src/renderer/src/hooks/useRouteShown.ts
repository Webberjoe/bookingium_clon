import { trpcReact } from '@/lib/trpc'
import { isRouteInEdition, ROUTES } from '@/lib/routing'
import { useStaffAccess } from '@/hooks/useStaffAccess'

/**
 * Whether a page belongs in the menu and the search: the page behind an experimental switch
 * ("Karte") only while it is on, and not while the settings load; the Auswertung not in staff
 * access. Its route stays reachable
 * and shows a note pointing to the switch. Anything without a path is shown.
 */
export function useRouteShown(): (path: string | undefined) => boolean {
  const settings = trpcReact.settings.get.useQuery().data
  const { locked } = useStaffAccess()
  return (path) => {
    // Branchenprofil (clone): pages of a module the edition leaves out
    if (path !== undefined && !isRouteInEdition(path)) return false
    if (path === ROUTES.map.path) return settings?.mapPreview === true
    // Revenue is company-internal (the main process refuses it too)
    if (path === ROUTES.reports.path) return !locked
    return true
  }
}
