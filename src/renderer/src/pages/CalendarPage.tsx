import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CreateEventWizard } from '@/components/forms/CreateEventWizard'
import { FollowUpDialog } from '@/components/follow-ups/FollowUpDialog'
import { FollowUpList } from '@/components/follow-ups/FollowUpList'
import { AppointmentDialog } from '@/components/appointments/AppointmentDialog'
import { AppointmentList } from '@/components/appointments/AppointmentList'
import { appointmentsByDay } from '@/components/appointments/appointmentDays'
import { AgencyBookingList } from '@/components/agency/AgencyBookingList'
import { SubscribedEntryList } from '@/components/calendar/SubscribedEntryList'
import { subscribedByDay } from '@/components/calendar/subscribedDays'
import { CalendarFilterBar } from '@/components/calendar/CalendarFilterBar'
import { CalendarGrid } from '@/components/calendar/CalendarGrid'
import {
  KIND_LABELS,
  mondayOf,
  siteEntries,
  weekNumber,
  weekOf,
  weeksOfMonth,
  type CalendarEntry,
  type EntryKind
} from '@/components/calendar/gridWeeks'
import { EntryMark } from '@/components/calendar/EntryMark'
import { SiteItemList } from '@/components/calendar/SiteItemList'
import {
  filterAgencyBookings,
  filterAppointments,
  filterEvents,
  filterSite,
  filterSubscribed,
  parseCalendarFilter,
  showsSource,
  type CalendarFilter
} from '@/components/calendar/calendarFilter'
import { localIsoDate } from '@/lib/followUps'
import { cn } from '@/lib/utils'
import { trpcReact } from '@/lib/trpc'
import type { FollowUpDto } from '../../../main/api/schemas/followUp.schema'
import { STATUS_STYLES, statusText } from '@/components/event-hub/constants'
import { t, uiLocale } from '../../../main/i18n/translate'
import { currentEdition, isModuleShown } from '../../../main/edition/edition'
import { addDaysIso } from '../../../main/rental/stay'
import { stayCovers, stayWithin } from '@/components/rental/stayDays'
import { OccupancyPlan } from '@/components/rental/OccupancyPlan'

type View = 'month' | 'week' | 'list'

const dateFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat(uiLocale(), options)
  return (day: string): string => format.format(new Date(`${day}T12:00:00`))
}
const longDay = dateFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const monthName = dateFormat({ month: 'long', year: 'numeric' })
const longDate = dateFormat({ day: 'numeric', month: 'long', year: 'numeric' })
const dayAndMonth = dateFormat({ day: 'numeric', month: 'long' })

/** The month before or after, as yyyy-MM */
function monthBy(month: string, step: 1 | -1): string {
  return addDaysIso(`${month}-${step === 1 ? '28' : '01'}`, step === 1 ? 4 : -1).slice(0, 7)
}

// The chosen calendars, artists and tours stay until changed, also after a restart
const FILTER_KEY = 'calendar.filter'

function storedFilter(): CalendarFilter {
  try {
    return parseCalendarFilter(localStorage.getItem(FILTER_KEY))
  } catch {
    return parseCalendarFilter(null)
  }
}

export default function CalendarPage() {
  const navigate = useNavigate()
  const today = localIsoDate()
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [view, setView] = useState<View>('month')
  // The month and the week follow the selected day
  const select = (day: string) => {
    setSelected(day)
    setMonth(day.slice(0, 7))
  }
  const [wizardOpen, setWizardOpen] = useState(false)
  const [followUpOpen, setFollowUpOpen] = useState(false)
  const [appointmentOpen, setAppointmentOpen] = useState(false)
  const [filter, setFilterState] = useState<CalendarFilter>(storedFilter)
  const setFilter = (next: CalendarFilter) => {
    setFilterState(next)
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(next))
    } catch {
      // Storage full or off: the filter still applies until the page closes
    }
  }

  // #71: an appointment's reminder opens the calendar on its day (?day=); taken over once, then
  // dropped from the URL, so the same day can be asked for again
  const { day: requestedDay } = useSearch({ strict: false }) as { day?: string }
  // Taken over while rendering (React's "adjust state on a prop change"), not in an effect
  const [takenDay, setTakenDay] = useState<string>()
  if (requestedDay !== takenDay) {
    setTakenDay(requestedDay)
    if (requestedDay && !Number.isNaN(Date.parse(requestedDay))) select(requestedDay)
  }
  useEffect(() => {
    if (requestedDay) void navigate({ to: '/calendar', search: {}, replace: true })
  }, [requestedDay, navigate])

  const weeks = useMemo(
    () => (view === 'week' ? [weekOf(selected)] : weeksOfMonth(month)),
    [view, selected, month]
  )
  // Everything the grid shows; the selected day can lie outside it after leafing on
  const range = useMemo(() => {
    const [from, to] = [weeks[0][0], weeks[weeks.length - 1][6]]
    return { from: selected < from ? selected : from, to: selected > to ? selected : to }
  }, [weeks, selected])

  // Branchenprofil (clone), rental edition: a booking covers every night of its stay
  const isRental = currentEdition() === 'rental'
  // and a job every day it lasts (general)
  // A building project lasts for months: only its first day is shown, its tasks tell the rest
  const spansDays = isRental || currentEdition() === 'general'
  const departures = trpcReact.rental.departures.useQuery(undefined, { enabled: spansDays })
  const departureOf = useMemo(
    () => new Map((departures.data ?? []).map((stay) => [stay.dealMemoId, stay.departure])),
    [departures.data]
  )

  // Every event on the days shown (the paged list would stop at 100)
  const events = trpcReact.dealMemo.listBetween.useQuery(
    {
      // shortcut: stays that arrived up to 60 days before the grid; longer ones start uncovered
      from: spansDays ? addDaysIso(range.from, -60) : range.from,
      to: range.to
    },
    { keepPreviousData: true }
  )

  // #52: open follow-ups (Wiedervorlagen) on their due day, next to the events
  const followUps = trpcReact.followUp.listOpen.useQuery()
  const followUpsByDay = useMemo(() => {
    const byDay = new Map<string, FollowUpDto[]>()
    if (!showsSource(filter, 'followUps')) return byDay
    for (const followUp of followUps.data ?? []) {
      byDay.set(followUp.dueDate, [...(byDay.get(followUp.dueDate) ?? []), followUp])
    }
    return byDay
  }, [followUps.data, filter])

  const shownEvents = useMemo(
    () => filterEvents(events.data ?? [], filter).sort((a, b) => a.date.localeCompare(b.date)),
    [events.data, filter]
  )
  const eventsOn = (day: string) =>
    shownEvents.filter((event) =>
      spansDays ? stayCovers(event.date, departureOf.get(event.id), day) : event.date === day
    )

  const appointments = trpcReact.appointment.listBetween.useQuery(range, {
    keepPreviousData: true
  })
  const shownAppointments = useMemo(
    () => filterAppointments(appointments.data ?? [], filter),
    [appointments.data, filter]
  )
  const appointmentsOnDay = useMemo(
    () => appointmentsByDay(shownAppointments, range.from, range.to),
    [shownAppointments, range]
  )

  // Branchenprofil (clone), construction edition: what the projects' schedules and notes date
  const site = trpcReact.construction.calendar.useQuery(range, {
    keepPreviousData: true,
    enabled: isModuleShown('construction')
  })
  // The work itself as bars where there is room: in a week, or with projects chosen
  const workAsBars = view === 'week' || filter.projects.length > 0
  const shownSite = useMemo(() => filterSite(site.data ?? [], filter), [site.data, filter])
  const siteDates = useMemo(
    () =>
      siteEntries(shownSite, workAsBars, {
        begins: (name) => t('Beginn: {{name}}', { name }),
        ends: (name) => t('Ende: {{name}}', { name })
      }),
    [shownSite, workAsBars]
  )

  // #103: shows other agencies booked, on the same days - read-only, cancelled ones struck through
  const agencyBookings = trpcReact.externalBooking.listBetween.useQuery(range, {
    keepPreviousData: true,
    // Branchenprofil (clone): no agency bookings where the edition leaves them out
    enabled: isModuleShown('agency')
  })
  const agencyData = isModuleShown('agency') ? agencyBookings.data : undefined
  const agencyOnDay = useMemo(() => {
    const byDay = new Map<string, NonNullable<typeof agencyData>>()
    for (const booking of filterAgencyBookings(agencyData ?? [], filter)) {
      byDay.set(booking.date, [...(byDay.get(booking.date) ?? []), booking])
    }
    return byDay
  }, [agencyData, filter])

  // #53: entries of subscribed calendars (read-only); refreshed in the background every half
  // hour, so the page asks again now and then
  const subscribed = trpcReact.calendar.subscribedBetween.useQuery(range, {
    keepPreviousData: true,
    refetchInterval: 2 * 60_000
  })
  const shownSubscribed = useMemo(
    () => filterSubscribed(subscribed.data ?? [], filter),
    [subscribed.data, filter]
  )
  const subscribedOnDay = useMemo(
    () => subscribedByDay(shownSubscribed, range.from, range.to),
    [shownSubscribed, range]
  )

  const entries = useMemo<CalendarEntry[]>(
    () => [
      ...shownEvents.map((event): CalendarEntry => {
        const departure = spansDays ? departureOf.get(event.id) : undefined
        return {
          key: `event-${event.id}`,
          kind: 'event',
          title: event.name,
          start: event.date,
          // The day of departure is free again
          end: departure && departure > event.date ? addDaysIso(departure, -1) : event.date,
          detail: [event.bandName, event.venueName].filter(Boolean).join(', '),
          tentative: event.status === 'pending',
          done: event.status === 'cancelled',
          open: { eventId: event.id }
        }
      }),
      ...siteDates,
      ...shownAppointments.map(
        (entry): CalendarEntry => ({
          key: `appointment-${entry.id}`,
          kind: 'appointment',
          title: entry.title,
          start: entry.startDate,
          end: entry.endDate,
          time: entry.startTime ?? undefined,
          detail: [entry.record?.name, entry.place].filter(Boolean).join(', ')
        })
      ),
      ...[...followUpsByDay.values()].flat().map(
        (entry): CalendarEntry => ({
          key: `followUp-${entry.id}`,
          kind: 'followUp',
          title: entry.note || entry.record?.name || t('Wiedervorlage'),
          start: entry.dueDate,
          end: entry.dueDate,
          detail: entry.note ? entry.record?.name : undefined
        })
      ),
      ...[...agencyOnDay.values()].flat().map(
        (entry): CalendarEntry => ({
          key: `agency-${entry.id}`,
          kind: 'agency',
          title: entry.bandName,
          start: entry.date,
          end: entry.date,
          detail: [entry.venueName, entry.city].filter(Boolean).join(', '),
          done: entry.status === 'cancelled'
        })
      ),
      ...shownSubscribed.map(
        (entry): CalendarEntry => ({
          key: `subscribed-${entry.key}`,
          kind: 'subscribed',
          title: entry.title,
          start: entry.startDate,
          end: entry.endDate,
          time: entry.startTime ?? undefined,
          detail: [entry.location, entry.subscriptionName].filter(Boolean).join(', '),
          done: entry.cancelled,
          color: entry.color
        })
      )
    ],
    [
      shownEvents,
      spansDays,
      departureOf,
      siteDates,
      shownAppointments,
      followUpsByDay,
      agencyOnDay,
      shownSubscribed
    ]
  )
  const kinds = [...new Set(entries.map((entry) => entry.kind))] satisfies EntryKind[]

  // The list: every day of the month with something on it
  const agenda = useMemo(() => {
    if (view !== 'list') return []
    const from = `${month}-01`
    const to = addDaysIso(`${monthBy(month, 1)}-01`, -1)
    // What began earlier and still lasts stands on the first day
    const days = new Set(
      entries
        .filter((entry) => entry.start <= to && entry.end >= from)
        .map((entry) => (entry.start < from ? from : entry.start))
    )
    for (const day of [...appointmentsOnDay.keys(), ...subscribedOnDay.keys()]) {
      if (day >= from && day <= to) days.add(day)
    }
    return [...days].sort().map((day) => ({
      day,
      events: shownEvents.filter(
        (event) =>
          event.date === day ||
          (day === from &&
            spansDays &&
            event.date < from &&
            stayWithin(event.date, departureOf.get(event.id), from, to))
      ),
      site: siteDates.filter(
        (entry) => entry.start === day || (day === from && entry.start < from && entry.end >= from)
      ),
      followUps: followUpsByDay.get(day) ?? [],
      appointments: appointmentsOnDay.get(day) ?? [],
      agency: agencyOnDay.get(day) ?? [],
      subscribed: subscribedOnDay.get(day) ?? []
    }))
  }, [
    view,
    month,
    entries,
    shownEvents,
    siteDates,
    spansDays,
    departureOf,
    followUpsByDay,
    appointmentsOnDay,
    agencyOnDay,
    subscribedOnDay
  ])

  const selectedDayEvents = eventsOn(selected)
  // The day itself lists all work going on, also what the month only marks at its two ends
  const selectedDaySite = siteEntries(shownSite, true).filter(
    (entry) => entry.start <= selected && entry.end >= selected
  )
  const selectedDayFollowUps = followUpsByDay.get(selected) ?? []
  const selectedDayAppointments = appointmentsOnDay.get(selected) ?? []
  const selectedDayAgency = agencyOnDay.get(selected) ?? []
  const selectedDaySubscribed = subscribedOnDay.get(selected) ?? []
  const openEvent = (id: number) =>
    navigate({ to: '/events/$eventId', params: { eventId: String(id) } })
  const openEntry = (entry: CalendarEntry, day: string) => {
    // Appointments, follow-ups and foreign calendars have no page: their day shows them
    if (entry.open === undefined) return select(day)
    if (entry.open === 'notes') return void navigate({ to: '/notes' })
    void navigate({
      to: '/events/$eventId',
      params: { eventId: String(entry.open.eventId) },
      search: { tab: entry.open.tab }
    })
  }
  const leaf = (step: 1 | -1) =>
    view === 'week' ? select(addDaysIso(selected, step * 7)) : setMonth(monthBy(month, step))
  const monday = mondayOf(selected)
  const nothingOn = [
    selectedDayEvents,
    selectedDaySite,
    selectedDayFollowUps,
    selectedDayAppointments,
    selectedDayAgency,
    selectedDaySubscribed
  ].every((list) => list.length === 0)

  return (
    <div className="flex w-full flex-col gap-5 p-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="sr-only">{t('Kalender')}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex">
            <Button
              variant="ghost"
              size="icon"
              aria-label={view === 'week' ? t('Woche davor') : t('Monat davor')}
              onClick={() => leaf(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={view === 'week' ? t('Woche danach') : t('Monat danach')}
              onClick={() => leaf(1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight" aria-live="polite">
            {view === 'week' ? (
              <>
                {t('KW {{week}}', { week: weekNumber(monday) })}
                <span className="ml-3 text-base font-normal tracking-normal text-muted-foreground">
                  {dayAndMonth(monday)} – {longDate(addDaysIso(monday, 6))}
                </span>
              </>
            ) : (
              monthName(`${month}-01`)
            )}
          </h2>
          <Button variant="outline" size="sm" onClick={() => select(today)}>
            {t('Heute')}
          </Button>
        </div>
        <Tabs value={view} onValueChange={(value) => setView(value as View)}>
          <TabsList aria-label={t('Ansicht')}>
            <TabsTrigger value="month">{t('Monat')}</TabsTrigger>
            <TabsTrigger value="week">{t('Woche')}</TabsTrigger>
            <TabsTrigger value="list">{t('Liste')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </header>

      <CalendarFilterBar filter={filter} onChange={setFilter} />

      {/* Branchenprofil (clone): the units' nights side by side */}
      {isRental && <OccupancyPlan />}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {view === 'list' ? (
          events.isLoading ? (
            <p className="text-sm text-muted-foreground">{t('Events werden geladen…')}</p>
          ) : agenda.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('Keine Events, Agenturbuchungen, Termine oder Wiedervorlagen für diese Auswahl.')}
            </p>
          ) : (
            <div className="space-y-5">
              {agenda.map((group) => {
                const isSelected = group.day === selected
                return (
                  <section key={group.day} className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSelected(group.day)}
                      className={cn(
                        'text-sm font-semibold hover:underline',
                        isSelected ? 'text-foreground' : 'text-muted-foreground'
                      )}
                    >
                      {longDay(group.day)}
                      {isSelected && t(' · ausgewählt')}
                    </button>

                    <div className="space-y-3">
                      {group.events.map((event) => (
                        <button
                          key={event.id}
                          type="button"
                          onClick={() => openEvent(event.id)}
                          className={cn(
                            'w-full rounded-lg border p-4 text-left hover:bg-muted/50',
                            isSelected && 'border-primary/50'
                          )}
                        >
                          <div className="space-y-1">
                            <p className="font-medium">{event.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {event.bandName} {event.venueName ? `@ ${event.venueName}` : ''}
                            </p>
                            <Badge variant="outline" className={STATUS_STYLES[event.status] ?? ''}>
                              {statusText(event)}
                            </Badge>
                          </div>
                        </button>
                      ))}
                      {group.site.length > 0 && (
                        <div className="rounded-lg border px-4 py-3">
                          <SiteItemList entries={group.site} />
                        </div>
                      )}
                      {group.agency.length > 0 && (
                        <div className="rounded-lg border border-teal-200 bg-teal-50/60 px-4 py-3 dark:border-teal-900/60 dark:bg-teal-950/20">
                          <AgencyBookingList bookings={group.agency} />
                        </div>
                      )}
                      {group.appointments.length > 0 && (
                        <div className="rounded-lg border border-sky-200 bg-sky-50/60 px-4 py-3 dark:border-sky-900/60 dark:bg-sky-950/20">
                          <AppointmentList appointments={group.appointments} day={group.day} />
                        </div>
                      )}
                      {group.subscribed.length > 0 && (
                        <div className="rounded-lg border border-violet-200 bg-violet-50/50 px-4 py-3 dark:border-violet-900/60 dark:bg-violet-950/20">
                          <SubscribedEntryList entries={group.subscribed} day={group.day} />
                        </div>
                      )}
                      {group.followUps.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 dark:border-amber-900/60 dark:bg-amber-950/20">
                          <FollowUpList followUps={group.followUps} showRecord />
                        </div>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          )
        ) : (
          <div className="space-y-3">
            <CalendarGrid
              weeks={weeks}
              month={view === 'month' ? month : null}
              entries={entries}
              today={today}
              selected={selected}
              onSelect={select}
              onCreate={(day) => {
                select(day)
                setWizardOpen(true)
              }}
              onOpen={openEntry}
              onOpenWeek={(day) => {
                // The selected day stays when it is in that week
                if (mondayOf(selected) !== day) select(day)
                setView('week')
              }}
            />
            {kinds.length > 1 && (
              <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
                {kinds.map((kind) => (
                  <li key={kind} className="flex items-center gap-2">
                    <EntryMark kind={kind} />
                    {KIND_LABELS[kind]}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <aside className="space-y-3 rounded-xl border bg-card p-4" data-testid="selected-day">
          <h2 className="text-[15px] font-semibold">{longDay(selected)}</h2>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setWizardOpen(true)}>
              {t('+ Event anlegen')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAppointmentOpen(true)}>
              {t('+ Termin')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setFollowUpOpen(true)}>
              {t('+ Wiedervorlage')}
            </Button>
          </div>
          {nothingOn ? (
            <p className="text-sm text-muted-foreground">{t('Nichts an diesem Tag.')}</p>
          ) : (
            <div className="space-y-2">
              {selectedDayEvents.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => openEvent(event.id)}
                  className="w-full rounded-md border px-3 py-2 text-left hover:bg-muted"
                >
                  <p className="text-sm font-medium">{event.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {event.bandName} {event.venueName ? `@ ${event.venueName}` : ''}
                  </p>
                </button>
              ))}
            </div>
          )}
          {selectedDaySite.length > 0 && (
            <section aria-label={t('Auf den Baustellen')} className="space-y-2 pt-1">
              <h3 className="text-xs font-medium text-muted-foreground">
                {t('Auf den Baustellen')}
              </h3>
              <SiteItemList entries={selectedDaySite} />
            </section>
          )}
          {selectedDayAgency.length > 0 && (
            <section aria-label={t('Agenturbuchungen an diesem Tag')} className="space-y-2 pt-1">
              <h3 className="text-xs font-medium text-muted-foreground">{t('Agenturbuchungen')}</h3>
              <AgencyBookingList bookings={selectedDayAgency} />
            </section>
          )}
          {selectedDaySubscribed.length > 0 && (
            <section aria-label={t('Abonnierte Kalender an diesem Tag')} className="space-y-2 pt-1">
              <h3 className="text-xs font-medium text-muted-foreground">
                {t('Abonnierte Kalender')}
              </h3>
              <SubscribedEntryList entries={selectedDaySubscribed} day={selected} />
            </section>
          )}
          {selectedDayAppointments.length > 0 && (
            <section aria-label={t('Termine an diesem Tag')} className="space-y-2 pt-1">
              <h3 className="text-xs font-medium text-muted-foreground">{t('Termine')}</h3>
              <AppointmentList appointments={selectedDayAppointments} day={selected} />
            </section>
          )}
          {selectedDayFollowUps.length > 0 && (
            <section aria-label={t('Wiedervorlagen an diesem Tag')} className="space-y-2 pt-1">
              <h3 className="text-xs font-medium text-muted-foreground">{t('Wiedervorlagen')}</h3>
              <FollowUpList followUps={selectedDayFollowUps} showRecord />
            </section>
          )}
        </aside>
      </div>

      <CreateEventWizard
        isOpen={wizardOpen}
        initialDate={selected}
        onClose={() => setWizardOpen(false)}
        onSuccess={(memo) => {
          setWizardOpen(false)
          openEvent(memo.id)
        }}
      />
      <FollowUpDialog
        open={followUpOpen}
        onOpenChange={setFollowUpOpen}
        initialDueDate={selected}
      />
      <AppointmentDialog
        open={appointmentOpen}
        onOpenChange={setAppointmentOpen}
        initialDate={selected}
      />
    </div>
  )
}
