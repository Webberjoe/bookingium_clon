import * as React from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'
import { ChevronRight } from 'lucide-react'
import {
  getGroupedRoutes,
  getRouteShortcut,
  getSplitRoutes,
  isRouteActive,
  ROUTES,
  type GroupedRoute,
  type RouteInfo
} from '@/lib/routing'
import { useRouteShown } from '@/hooks/useRouteShown'
import { useMainRoutes } from '@/lib/menuChoice'
import { useMailUnreadCount } from '@/hooks/useMailUnreadCount'
import { unreadBadgeLabel, unreadBadgeTitle } from '@/components/mail/unreadBadge'
import { countDue } from '@/lib/followUps'
import { trpcReact } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { t } from '../../../main/i18n/translate'
import { currentEdition } from '../../../main/edition/edition'
// The app icon's source, so the sidebar always shows the same mark
import logoUrl from '../../../../build/icon.svg'

/** `collapsed`: only the icons, each named in its tooltip */
export function AppSidebar({
  collapsed = false,
  className,
  ...props
}: React.ComponentProps<typeof Sidebar> & { collapsed?: boolean }) {
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname
  const routeShown = useRouteShown()
  // Pages most agencies never use join the menu once they hold something (or are open); search
  // and "+ Neu" reach them before that
  const hasProductions = (trpcReact.production.list.useQuery().data?.length ?? 0) > 0
  const hasReleases = (trpcReact.release.listAll.useQuery().data?.length ?? 0) > 0
  const inUse = (path: string) =>
    isRouteActive(path, currentPath) ||
    (path === ROUTES.productions.path
      ? hasProductions
      : path === ROUTES.releases.path
        ? hasReleases
        : true)
  const navGroups = getGroupedRoutes((route) => routeShown(route.path) && inUse(route.path))
  // Follow-ups due today or overdue, as a count on the Dashboard item
  const followUps = trpcReact.followUp.listOpen.useQuery()
  const dueCount = countDue(followUps.data ?? [])
  // Unread mail in every account's INBOX, on the E-Mail item (only while the mail client is on)
  const unreadMail = useMailUnreadCount()

  const split = getSplitRoutes((route) => routeShown(route.path), useMainRoutes())
  // "Weitere Bereiche" stays open once opened, and opens itself while one of its pages is shown
  const [moreOpen, setMoreOpen] = React.useState(() => localStorage.getItem(MORE_OPEN_KEY) === '1')
  const moreActive =
    split?.more.some((group) =>
      group.items.some((item) => isRouteActive(item.path, currentPath))
    ) ?? false
  const toggleMore = (): void => {
    localStorage.setItem(MORE_OPEN_KEY, moreOpen ? '0' : '1')
    setMoreOpen(!moreOpen)
  }

  const renderItem = (item: RouteInfo): React.ReactNode => {
    const shortcut = getRouteShortcut(item.path)
    const keys = shortcut ? `Alt+${shortcut}` : undefined
    return (
      <SidebarMenuItem key={item.path}>
        <SidebarMenuButton
          asChild
          isActive={isRouteActive(item.path, currentPath)}
          title={collapsed ? (keys ? `${item.title} (${keys})` : item.title) : keys}
          className={cn(collapsed && 'justify-center')}
        >
          <Link to={item.path}>
            <item.icon />
            <span className={cn(collapsed && 'sr-only')}>{item.title}</span>
          </Link>
        </SidebarMenuButton>
        {item.path === '/' && dueCount > 0 && (
          <SidebarMenuBadge
            title={t(
              dueCount === 1 ? '{{count}} Wiedervorlage fällig' : '{{count}} Wiedervorlagen fällig',
              { count: dueCount }
            )}
            className={cn(
              'bg-primary/15 text-primary',
              collapsed &&
                'top-0 right-0 h-4 min-w-4 bg-primary text-[10px] text-primary-foreground'
            )}
          >
            {dueCount}
            <span className="sr-only"> {t('Wiedervorlagen fällig')}</span>
          </SidebarMenuBadge>
        )}
        {item.path === ROUTES.mail.path && unreadMail.total > 0 && (
          <SidebarMenuBadge
            title={unreadBadgeTitle(unreadMail.accounts)}
            className={cn(
              'bg-primary/15 text-primary',
              collapsed &&
                'top-0 right-0 h-4 min-w-4 bg-primary text-[10px] text-primary-foreground'
            )}
          >
            {unreadBadgeLabel(unreadMail.total)}
            <span className="sr-only"> {t('ungelesen im Posteingang')}</span>
          </SidebarMenuBadge>
        )}
      </SidebarMenuItem>
    )
  }

  const renderGroup = (group: GroupedRoute): React.ReactNode => (
    <SidebarGroup key={group.title} className={cn(collapsed && 'px-2')}>
      {collapsed ? (
        <h2 className="sr-only">{group.title}</h2>
      ) : (
        <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
      )}
      <SidebarGroupContent>
        <SidebarMenu>{group.items.map(renderItem)}</SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )

  return (
    <Sidebar
      variant="sidebar"
      role="navigation"
      aria-label={t('Hauptnavigation')}
      data-collapsed={collapsed || undefined}
      className={cn(collapsed && 'w-14', className)}
      {...props}
    >
      {/* Same height and bottom border as the top bar, so both line up */}
      <SidebarHeader
        className={cn(
          'h-16 shrink-0 justify-center border-b',
          collapsed ? 'items-center px-0' : 'px-4'
        )}
      >
        <Link
          to="/"
          className="flex w-fit items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title={currentEdition() === 'music' ? t('Zum Dashboard') : t('Zur Startseite')}
        >
          <img src={logoUrl} alt="" className="size-7" />
          <h1 className={cn('text-lg font-bold', collapsed && 'sr-only')}>Bookingium</h1>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {split ? (
          <>
            <SidebarGroup className={cn(collapsed && 'px-2')}>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">{split.main.map(renderItem)}</SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            {split.more.length > 0 && (
              <>
                <SidebarGroup className={cn('pt-4', collapsed && 'px-2')}>
                  <button
                    type="button"
                    onClick={toggleMore}
                    aria-expanded={moreOpen || moreActive}
                    title={collapsed ? t('Weitere Bereiche') : undefined}
                    className={cn(
                      'flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-sidebar-foreground/70 hover:text-sidebar-foreground',
                      collapsed && 'justify-center px-0'
                    )}
                  >
                    <ChevronRight
                      className={cn(
                        'h-3.5 w-3.5 transition-transform',
                        (moreOpen || moreActive) && 'rotate-90'
                      )}
                    />
                    <span className={cn(collapsed && 'sr-only')}>{t('Weitere Bereiche')}</span>
                  </button>
                </SidebarGroup>
                {(moreOpen || moreActive) && split.more.map(renderGroup)}
              </>
            )}
          </>
        ) : (
          navGroups.map(renderGroup)
        )}
      </SidebarContent>
    </Sidebar>
  )
}

const MORE_OPEN_KEY = 'sidebar-more-open'
