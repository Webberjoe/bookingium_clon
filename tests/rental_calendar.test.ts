// Branchenprofil (clone): blocked periods, and the calendars of Booking.com, Airbnb and Co. - read
// without ever changing a booking, and written without names or a portal's own nights.
import 'reflect-metadata'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { container } from 'tsyringe'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getTestDb, setupTestDb } from './helpers/setup'
import { setEdition } from '../src/main/edition/edition'
import { parseFeed } from '../src/main/calendar/subscribed'
import { FeedFetcher } from '../src/main/services/FeedFetcher'
import { ensureRentalTables, EMPTY_GUEST, type RentalChannel } from '../src/main/rental/stay'
import {
  busyCalendar,
  portalPeriods,
  unknownPeriods,
  type TakenPeriod
} from '../src/main/rental/availability'
import {
  calendarFileName,
  checkCalendarLink,
  deleteBlock,
  listBlocks,
  listFeeds,
  keepPortalBooking,
  portalGaps,
  portalLosses,
  refreshFeeds,
  saveBlock,
  saveFeed,
  setCalendarFolder,
  exportCalendars
} from '../src/main/rental/RentalCalendarService'
import { findConflicts, occupancy } from '../src/main/rental/RentalStayService'
import { cancelBooking, createBooking, setup } from '../src/main/rental/RentalBookingService'
import { createGuest } from '../src/main/rental/RentalGuestService'

setupTestDb()

const TODAY = '2030-01-01'

/** A portal's calendar with the given nights: [first night, departure, title] */
const calendar = (...periods: Array<[string, string, string?]>): string =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Portal//Beispiel//EN',
    ...periods.flatMap(([from, until, title = 'CLOSED - Not available'], index) => [
      'BEGIN:VEVENT',
      `UID:${index}@portal.example.test`,
      `DTSTART;VALUE=DATE:${from.replaceAll('-', '')}`,
      `DTEND;VALUE=DATE:${until.replaceAll('-', '')}`,
      `SUMMARY:${title}`,
      'END:VEVENT'
    ]),
    'END:VCALENDAR'
  ].join('\r\n')

const taken = (from: string, until: string, channel: string | null = 'direct'): TakenPeriod => ({
  from,
  until,
  channel
})
const unknown = (
  ics: string,
  ours: TakenPeriod[],
  channel: RentalChannel = 'booking_com',
  today = TODAY
) => unknownPeriods(parseFeed(ics), channel, ours, today).map(({ from, until }) => [from, until])

describe('what a portal reports', () => {
  it('knows our own nights again, one by one or joined', () => {
    const ours = [taken('2030-02-01', '2030-02-05'), taken('2030-02-05', '2030-02-08', null)]
    expect(unknown(calendar(['2030-02-01', '2030-02-05']), ours)).toEqual([])
    expect(unknown(calendar(['2030-02-01', '2030-02-08']), ours)).toEqual([])
    // Running since yesterday: portals leave out the nights that are over
    expect(
      unknown(
        calendar(['2030-02-03', '2030-02-05']),
        [taken('2030-02-01', '2030-02-05')],
        'booking_com',
        '2030-02-03'
      )
    ).toEqual([])
  })

  it('reports a booking we do not have, also inside or across one of ours', () => {
    const ours = [taken('2030-02-01', '2030-02-10')]
    for (const period of [
      ['2030-03-01', '2030-03-04'],
      ['2030-02-04', '2030-02-06'],
      ['2030-02-01', '2030-02-06'],
      ['2030-02-08', '2030-02-12']
    ] as Array<[string, string]>) {
      expect(unknown(calendar(period), ours)).toEqual([period])
    }
  })

  it('tells an Airbnb booking from the echo of a direct one on the same nights', () => {
    const ours = [taken('2030-02-01', '2030-02-05')]
    const nights = ['2030-02-01', '2030-02-05'] as const
    expect(unknown(calendar([...nights, 'Airbnb (Not available)']), ours, 'airbnb')).toEqual([])
    expect(unknown(calendar([...nights, 'Reserved']), ours, 'airbnb')).toEqual([[...nights]])
    expect(
      unknown(calendar([...nights, 'Reserved']), [taken(...nights, 'airbnb')], 'airbnb')
    ).toEqual([])
  })

  it('reads entries with times as nights and leaves out what is over', () => {
    const feed = parseFeed(
      calendar(['2029-12-01', '2029-12-05']).replace(
        'END:VCALENDAR',
        'BEGIN:VEVENT\r\nUID:t\r\nDTSTART:20300301T150000\r\nDTEND:20300304T100000\r\nEND:VEVENT\r\nEND:VCALENDAR'
      )
    )
    expect(portalPeriods(feed, TODAY)).toEqual([
      { from: '2030-03-01', until: '2030-03-04', reservation: false }
    ])
  })
})

it('hands the portals nights only, and reads its own file back as known', () => {
  const ours = [
    taken('2030-02-01', '2030-02-05'),
    taken('2030-02-04', '2030-02-07'),
    taken('2030-02-07', '2030-02-09', null)
  ]
  const ics = busyCalendar({ id: 3, name: 'Bergblick, oben' }, ours, new Date(0))
  expect(ics).not.toContain('direct')
  const feed = parseFeed(ics)
  expect(portalPeriods(feed, TODAY).map(({ from, until }) => [from, until])).toEqual([
    ['2030-02-01', '2030-02-07'],
    ['2030-02-07', '2030-02-09']
  ])
})

describe('stored', () => {
  let unit: number
  let other: number
  let guest: number
  let served: Record<string, string> = {}
  const url = 'https://portal.example.test/bergblick.ics'

  const book = (arrival: string, departure: string, channel: RentalChannel = 'direct') =>
    createBooking({
      venueId: unit,
      arrival,
      stay: { departure, adults: 2, childrenAges: [], pets: 0, channel, channelRef: '' },
      guestId: guest,
      status: 'confirmed',
      priceCents: null,
      notes: ''
    })

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00`) })
    setEdition('rental')
    ensureRentalTables(getTestDb().sqlite)
    container.resolve(FeedFetcher).fetch = async (address) =>
      address in served ? new Response(served[address]) : new Response('', { status: 404 })
    await setup({
      host: { ...EMPTY_GUEST, name: 'Haus Beispiel', city: 'Musterdorf' },
      units: ['Bergblick, oben', 'Talblick'].map((name) => ({
        name,
        kind: 'venue' as const,
        maxGuests: 4,
        pricePersonNightCents: 5000
      })),
      channels: ['direct', 'booking_com'],
      commissionPercent: 15
    })
    ;[unit, other] = (
      getTestDb().sqlite.prepare('SELECT id FROM venue ORDER BY id').all() as Array<{ id: number }>
    ).map((row) => row.id)
    guest = (await createGuest({ ...EMPTY_GUEST, name: 'Anna Muster' })).id
  })

  afterAll(() => vi.useRealTimers())

  it('refuses a block over a booking, and warns of a booking over a block', async () => {
    await book('2030-04-01', '2030-04-05')
    const block = { venueId: unit, from: '2030-04-04', until: '2030-04-10', reason: 'Renovierung' }
    expect(() => saveBlock(block)).toThrow('Anna Muster')
    saveBlock({ ...block, from: '2030-04-05' })
    const [stored] = listBlocks('2030-04-01', '2030-04-30', unit)
    expect(stored).toMatchObject({ from: '2030-04-05', reason: 'Renovierung' })
    const conflicts = (arrival: string, departure: string) =>
      findConflicts({ venueId: unit, arrival, departure }).map((item) => item.name)
    expect(conflicts('2030-04-09', '2030-04-12')).toEqual(['Renovierung'])
    expect(conflicts('2030-04-10', '2030-04-12')).toEqual([])
    expect(
      findConflicts({ venueId: other, arrival: '2030-04-06', departure: '2030-04-07' })
    ).toEqual([])
    saveBlock({ ...stored, until: '2030-04-08' })
    expect(listBlocks('2030-04-01', '2030-04-30')).toHaveLength(1)
    deleteBlock(stored.id)
    expect(listBlocks('2030-04-01', '2030-04-30')).toEqual([])
  })

  it('reports a portal booking until it is entered, and keeps the last good calendar', async () => {
    served = { [url]: calendar(['2030-05-01', '2030-05-04'], ['2030-04-01', '2030-04-05']) }
    await saveFeed({ venueId: unit, channel: 'booking_com', url })
    const gap = { venueId: unit, channel: 'booking_com', from: '2030-05-01', until: '2030-05-04' }
    expect(portalGaps(TODAY)).toEqual([gap])
    expect(occupancy('2030-05-01', '2030-05-31').portals).toEqual([gap])
    const conflict = (departure: string) =>
      findConflicts({ venueId: unit, arrival: '2030-05-01', departure }).map((item) => item.portal)
    expect(conflict('2030-05-03')).toEqual(['booking_com'])
    expect(conflict('2030-05-04')).toEqual([])

    served = {}
    await refreshFeeds()
    expect(listFeeds()[0].error).toContain('404')
    expect(portalGaps(TODAY)).toEqual([gap])

    const before = getTestDb().sqlite.prepare('SELECT COUNT(*) AS n FROM deal_memo').get()
    await book('2030-05-01', '2030-05-04', 'booking_com')
    expect(portalGaps(TODAY)).toEqual([])
    expect(before).toEqual({ n: 1 })
  })

  it('notes a portal booking that vanished until the host answers', async () => {
    const losses = () => portalLosses(TODAY).map((loss) => loss.from)
    const nights = ['2030-07-01', '2030-07-04'] as [string, string]
    const { id } = await book(...nights, 'booking_com')
    // Entered here first: not listed yet is no loss
    served = { [url]: calendar(['2030-05-01', '2030-05-04']) }
    await refreshFeeds()
    expect(losses()).toEqual([])
    served = { [url]: calendar(['2030-05-01', '2030-05-04'], nights) }
    await refreshFeeds()
    // An unreadable calendar says nothing
    served = {}
    await refreshFeeds()
    expect(losses()).toEqual([])
    served = { [url]: calendar(['2030-05-01', '2030-05-04']) }
    await refreshFeeds()
    expect(losses()).toEqual(['2030-07-01'])
    // Our own calendar brings the nights back: still to be answered
    served = { [url]: calendar(['2030-05-01', '2030-05-04'], nights) }
    await refreshFeeds()
    expect(losses()).toEqual(['2030-07-01'])
    keepPortalBooking(id)
    expect(losses()).toEqual([])

    await refreshFeeds()
    served = { [url]: calendar(['2030-05-01', '2030-05-04']) }
    await refreshFeeds()
    expect(losses()).toEqual(['2030-07-01'])
    await cancelBooking(id, null)
    expect(losses()).toEqual([])
  })

  it('refuses addresses that are no calendar, our own, or another unit’s', async () => {
    const feed = { venueId: other, channel: 'booking_com' as const }
    served = {
      [url]: calendar(),
      'https://a.example.test/': '<html></html>',
      'https://b.example.test/': busyCalendar({ id: unit, name: 'Bergblick, oben' }, [], new Date())
    }
    await expect(saveFeed({ ...feed, url })).rejects.toThrow('anderen Unterkunft')
    await expect(saveFeed({ ...feed, url: 'https://a.example.test/' })).rejects.toThrow('Kalender')
    await expect(saveFeed({ ...feed, url: 'https://b.example.test/' })).rejects.toThrow('selbst')
    await expect(checkCalendarLink(other, 'https://b.example.test/')).rejects.toThrow('Bergblick')
    expect(await checkCalendarLink(unit, 'https://b.example.test/')).toEqual({
      address: 'https://b.example.test/'
    })
    expect(listFeeds()).toHaveLength(1)
  })

  it('writes one file per unit, without names, and only when nights changed', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'belegung-'))
    try {
      setCalendarFolder(folder)
      expect(readdirSync(folder).sort()).toEqual([unit, other].map(calendarFileName).sort())
      const file = join(folder, calendarFileName(unit))
      const ics = readFileSync(file, 'utf8')
      expect(ics).toContain('DTSTART;VALUE=DATE:20300401')
      expect(ics).not.toContain('Muster')
      const written = statSync(file).mtimeMs
      exportCalendars(new Date('2031-01-01'))
      expect(statSync(file).mtimeMs).toBe(written)
      await book('2030-06-01', '2030-06-03')
      exportCalendars()
      expect(readFileSync(file, 'utf8')).toContain('DTSTART;VALUE=DATE:20300601')
    } finally {
      setCalendarFolder('')
      rmSync(folder, { recursive: true, force: true })
    }
  })
})
