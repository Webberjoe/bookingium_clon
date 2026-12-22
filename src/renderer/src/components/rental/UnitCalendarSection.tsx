import { useState } from 'react'
import { Copy, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { confirmAction } from '@/lib/confirm'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { formatShortDate } from '@/lib/utils'
import type { RentalChannel } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { BlockDialog } from './BlockDialog'
import { EMPTY_BLOCK, type BlockForm } from './blockForm'
import { Section } from './BookingSections'
import { CHANNEL_LABELS } from './stayForm'

/** Portals with a calendar to import and export (iCal) */
const PORTALS: RentalChannel[] = ['booking_com', 'airbnb', 'other']

/**
 * Branchenprofil (clone), rental edition: a unit's blocked periods and its calendars - the
 * portals' ones read here, and this one's file handed to them. So a night sold in one place is
 * closed in the others.
 */
export function UnitCalendarSection({ venueId }: { venueId: number }) {
  const [block, setBlock] = useState<BlockForm | null>(null)
  const blocks = trpcReact.rental.blocks.useQuery(venueId).data ?? []
  return (
    <Section
      title={t('Sperrzeiten und Portale')}
      action={
        <Button size="sm" variant="outline" onClick={() => setBlock({ ...EMPTY_BLOCK, venueId })}>
          <Plus className="h-3.5 w-3.5" />
          {t('Sperrzeit eintragen')}
        </Button>
      }
    >
      <div className="space-y-6 text-sm">
        {blocks.length === 0 ? (
          <p className="text-muted-foreground">{t('Keine Sperrzeit eingetragen.')}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {blocks.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full justify-between gap-3 px-3 py-2 text-left hover:bg-muted/60"
                  onClick={() => setBlock(item)}
                >
                  <span className="tabular-nums">
                    {formatShortDate(item.from)} – {formatShortDate(item.until)}
                  </span>
                  <span className="text-muted-foreground">{item.reason}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <PortalCalendars venueId={venueId} />
        <OwnCalendar venueId={venueId} />
      </div>
      <BlockDialog start={block} onClose={() => setBlock(null)} />
    </Section>
  )
}

/** The addresses of the unit's calendars on the portals */
function PortalCalendars({ venueId }: { venueId: number }) {
  const utils = trpcReact.useUtils()
  const feeds = (trpcReact.rental.feeds.useQuery().data ?? []).filter(
    (feed) => feed.venueId === venueId
  )
  const [adding, setAdding] = useState<{ channel: RentalChannel; url: string } | null>(null)
  const refreshed = {
    onSuccess: () => void utils.rental.invalidate(),
    onError: (error: { message: string }) =>
      toast.error(t('Kalender konnte nicht gelesen werden'), { description: error.message })
  }
  const save = trpcReact.rental.saveFeed.useMutation({
    ...refreshed,
    onSuccess: () => {
      void utils.rental.invalidate()
      setAdding(null)
      toast.success(t('Kalender verbunden'))
    }
  })
  const remove = trpcReact.rental.deleteFeed.useMutation(refreshed)
  const refresh = trpcReact.rental.refreshFeeds.useMutation(refreshed)
  const open = PORTALS.filter((channel) => !feeds.some((feed) => feed.channel === channel))

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">{t('Belegung von den Portalen lesen')}</h3>
        {feeds.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            disabled={refresh.isPending}
            onClick={() => refresh.mutate()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('Jetzt abgleichen')}
          </Button>
        )}
      </div>
      <p className="text-muted-foreground">
        {t(
          'Bookingium sieht jede halbe Stunde nach, welche Nächte dort belegt sind, und meldet, was hier fehlt. Eine Buchung wird dadurch nie geändert.'
        )}
      </p>
      {feeds.map((feed) => (
        <div key={feed.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
          <div className="min-w-0">
            <p className="font-medium">{CHANNEL_LABELS[feed.channel]}</p>
            {feed.fetchedAt && (
              <p className="text-muted-foreground">
                {t('Zuletzt gelesen: {{when}}', {
                  when: new Date(feed.fetchedAt).toLocaleString(uiLocale(), {
                    dateStyle: 'short',
                    timeStyle: 'short'
                  })
                })}
              </p>
            )}
            {feed.error && <p className="text-destructive">{feed.error}</p>}
          </div>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('Verbindung zu {{channel}} entfernen', {
              channel: CHANNEL_LABELS[feed.channel]
            })}
            onClick={() =>
              void confirmAction({
                title: t('Verbindung zu {{channel}} entfernen?', {
                  channel: CHANNEL_LABELS[feed.channel]
                }),
                description: t('Neue Buchungen dort werden dann nicht mehr gemeldet.'),
                confirmLabel: t('Entfernen'),
                destructive: true
              }).then((ok) => ok && remove.mutate(feed.id))
            }
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      {adding ? (
        <div className="space-y-2 rounded-lg border p-3">
          <Label htmlFor="feed-url">
            {t('Kalender-Adresse von {{channel}} (iCal-Link)', {
              channel: CHANNEL_LABELS[adding.channel]
            })}
          </Label>
          <Input
            id="feed-url"
            value={adding.url}
            autoFocus
            placeholder="https://…"
            onChange={(event) => setAdding({ ...adding, url: event.target.value })}
          />
          <p className="text-muted-foreground">
            {t('Sie steht beim Portal im Kalender der Unterkunft unter „Kalender exportieren“.')}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={save.isPending || !adding.url.trim()}
              onClick={() => save.mutate({ venueId, channel: adding.channel, url: adding.url })}
            >
              {save.isPending ? t('Wird gelesen…') : t('Verbinden')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(null)}>
              {t('Abbrechen')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {open.map((channel) => (
            <Button
              key={channel}
              size="sm"
              variant="outline"
              onClick={() => setAdding({ channel, url: '' })}
            >
              <Plus className="h-3.5 w-3.5" />
              {CHANNEL_LABELS[channel]}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

/** This unit's calendar file, and its address for the portals */
function OwnCalendar({ venueId }: { venueId: number }) {
  const utils = trpcReact.useUtils()
  const state = trpcReact.rental.calendarExport.useQuery().data
  const [link, setLink] = useState('')
  const changed = { onSuccess: () => void utils.rental.calendarExport.invalidate() }
  const choose = trpcReact.rental.chooseCalendarFolder.useMutation(changed)
  const stop = trpcReact.rental.stopCalendarExport.useMutation(changed)
  const check = trpcReact.rental.checkCalendarLink.useMutation()

  return (
    <div className="space-y-3 border-t pt-5">
      <h3 className="font-medium">{t('Belegung an die Portale geben')}</h3>
      {!state?.folder ? (
        <>
          <p className="text-muted-foreground">
            {t(
              'Bookingium schreibt je Unterkunft eine Kalenderdatei mit den belegten Nächten, ohne Namen und Preise. Wählen Sie dafür einen Ordner in OneDrive oder Dropbox, damit die Portale sie lesen können.'
            )}
          </p>
          <Button size="sm" variant="outline" onClick={() => choose.mutate()}>
            {t('Ordner wählen…')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">
            {t('Datei dieser Unterkunft: {{file}} in {{folder}}', {
              file: `Belegung-${venueId}.ics`,
              folder: state.folder
            })}
          </p>
          {state.error && <p className="text-destructive">{state.error}</p>}
          <div className="space-y-2">
            <Label htmlFor="share-link">{t('Freigabelink der Datei')}</Label>
            <div className="flex gap-2">
              <Input
                id="share-link"
                value={link}
                placeholder="https://…"
                onChange={(event) => {
                  setLink(event.target.value)
                  check.reset()
                }}
              />
              <Button
                variant="outline"
                disabled={!link.trim() || check.isPending}
                onClick={() => check.mutate({ venueId, link })}
              >
                {check.isPending ? t('Wird geprüft…') : t('Prüfen')}
              </Button>
            </div>
            <p className="text-muted-foreground">
              {t(
                'Datei in OneDrive oder Dropbox für alle mit dem Link freigeben und den Link hier prüfen. Sie bekommen die Adresse, die beim Portal unter „Kalender importieren“ einzutragen ist.'
              )}
            </p>
            {check.error && <p className="text-destructive">{check.error.message}</p>}
            {check.data && (
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  aria-label={t('Adresse für das Portal')}
                  value={check.data.address}
                  onFocus={(event) => event.target.select()}
                />
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={t('Adresse kopieren')}
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(check.data.address)
                      .then(() => toast.success(t('Adresse kopiert')))
                  }
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
          <Button size="sm" variant="ghost" onClick={() => stop.mutate()}>
            {t('Nicht mehr schreiben')}
          </Button>
        </>
      )}
      <p className="text-muted-foreground">
        {t(
          'Portale lesen Kalender nur alle paar Stunden. Bei kurzfristigen Buchungen dort bitte trotzdem gleich selbst sperren.'
        )}
      </p>
    </div>
  )
}
