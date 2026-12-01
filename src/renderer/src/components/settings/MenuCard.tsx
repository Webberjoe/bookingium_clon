import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { useRouteShown } from '@/hooks/useRouteShown'
import { ROUTES, type RouteInfo } from '@/lib/routing'
import { SETTINGS_PATH, setMainRoutes, useMainRoutes } from '@/lib/menuChoice'
import { t } from '../../../../main/i18n/translate'

/**
 * Branchenprofil (clone): "Menü" in Einstellungen › Allgemein - which pages stand in the main
 * menu and in which order; the others wait under "Weitere Bereiche". Per computer. Only for an
 * edition with main pages.
 */
export function MenuCard() {
  const main = useMainRoutes()
  const routeShown = useRouteShown()
  if (!main) return null
  const routes = (Object.values(ROUTES) as RouteInfo[]).filter(
    (route) => route.path !== SETTINGS_PATH && routeShown(route.path)
  )
  const chosen = main.filter((path) => path !== SETTINGS_PATH)
  const byPath = new Map(routes.map((route) => [route.path, route]))
  const inMenu = chosen.flatMap((path) => byPath.get(path) ?? [])
  const rest = routes.filter((route) => !chosen.includes(route.path))

  const move = (index: number, by: number): void => {
    const next = [...chosen]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item)
    setMainRoutes(next)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Menü')}</CardTitle>
        <CardDescription>
          {t(
            'Welche Bereiche links im Menü stehen. Alle anderen liegen unter „Weitere Bereiche“. Gilt nur auf diesem Computer.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="divide-y rounded-lg border">
          {inMenu.map((route, index) => (
            <li key={route.path} className="flex items-center gap-3 px-3 py-2">
              <route.icon className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1 text-sm font-medium">{route.title}</span>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                aria-label={t('{{page}} nach oben', { page: route.title })}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                aria-label={t('{{page}} nach unten', { page: route.title })}
                disabled={index === inMenu.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Switch
                checked
                aria-label={t('{{page}} im Menü', { page: route.title })}
                onCheckedChange={() => setMainRoutes(chosen.filter((path) => path !== route.path))}
              />
            </li>
          ))}
          {rest.map((route) => (
            <li key={route.path} className="flex items-center gap-3 px-3 py-2">
              <route.icon className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1 text-sm text-muted-foreground">{route.title}</span>
              <Switch
                checked={false}
                aria-label={t('{{page}} im Menü', { page: route.title })}
                onCheckedChange={() => setMainRoutes([...chosen, route.path])}
              />
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          {t('Die Einstellungen stehen immer im Menü.')}
        </p>
        <Button variant="outline" size="sm" onClick={() => setMainRoutes(null)}>
          {t('Vorschlag wiederherstellen')}
        </Button>
      </CardContent>
    </Card>
  )
}
