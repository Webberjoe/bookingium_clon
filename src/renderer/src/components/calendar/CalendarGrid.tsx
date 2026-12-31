import { useEffect, useRef } from 'react'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { addDaysIso } from '../../../../main/rental/stay'
import { t, uiLocale } from '../../../../main/i18n/translate'
import { KIND_LABELS, placeWeek, weekNumber, type CalendarEntry, type Placed } from './gridWeeks'
import { EntryMark } from './EntryMark'

/** Entries above each other in a month's week before the rest is only counted */
const MONTH_LANES = 5
const STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7
}

const dayFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat(uiLocale(), options)
  return (day: string): string => format.format(new Date(`${day}T12:00:00`))
}
const longDay = dayFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortWeekday = dayFormat({ weekday: 'short' })
const shortMonth = dayFormat({ month: 'short' })

/**
 * The calendar page's grid: a month with its Kalenderwochen, or one week with more room. What lasts
 * several days is one bar. A click selects the day, a double click creates something on it.
 */
export function CalendarGrid({
  weeks,
  month,
  entries,
  today,
  selected,
  onSelect,
  onCreate,
  onOpen,
  onOpenWeek
}: {
  weeks: string[][]
  /** The month (yyyy-MM) whose days stand out; null in the week view */
  month: string | null
  entries: CalendarEntry[]
  today: string
  selected: string
  onSelect: (day: string) => void
  onCreate: (day: string) => void
  onOpen: (entry: CalendarEntry, day: string) => void
  /** A click on a Kalenderwoche */
  onOpenWeek: (monday: string) => void
}) {
  const grid = useRef<HTMLDivElement>(null)
  // Arrow keys move the selection; the day it lands on may only be drawn with the next month
  const follow = useRef(false)
  useEffect(() => {
    if (!follow.current) return
    follow.current = false
    grid.current?.querySelector<HTMLElement>(`[data-day="${selected}"]`)?.focus()
  }, [selected, weeks])
  const move = (event: React.KeyboardEvent): void => {
    const step = STEPS[event.key]
    if (step === undefined) return
    event.preventDefault()
    follow.current = true
    onSelect(addDaysIso(selected, step))
  }
  const inGrid = weeks.some((week) => week.includes(selected))

  return (
    <div className="overflow-x-auto">
      <div
        ref={grid}
        data-testid="calendar-grid"
        className="min-w-[44rem] overflow-hidden rounded-xl border bg-card"
      >
        <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] border-b text-[13px] text-muted-foreground">
          <span className="py-2 text-center">{t('KW')}</span>
          {weeks[0].map((day) => (
            <span key={day} className="px-2 py-2">
              {shortWeekday(day)}
            </span>
          ))}
        </div>
        {weeks.map((week) => {
          const { placed, lanes, hidden } = placeWeek(
            entries,
            week,
            month === null ? undefined : MONTH_LANES
          )
          const laneHeight = month === null ? '2.75rem' : '1.5rem'
          return (
            <div
              key={week[0]}
              className={cn(
                'grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] border-b last:border-b-0',
                month === null ? 'min-h-[28rem]' : 'min-h-[7rem]'
              )}
              style={{
                gridTemplateRows: `2.25rem ${lanes > 0 ? `repeat(${lanes}, ${laneHeight})` : ''} minmax(1.5rem, 1fr)`
              }}
            >
              <button
                type="button"
                onClick={() => onOpenWeek(week[0])}
                aria-label={t('Kalenderwoche {{week}}', { week: weekNumber(week[0]) })}
                className="flex justify-center rounded-sm bg-muted/40 pt-2 text-[13px] tabular-nums text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                style={{ gridColumn: 1, gridRow: '1 / -1' }}
              >
                {weekNumber(week[0])}
              </button>
              {week.map((day, column) => {
                const outside = month !== null && !day.startsWith(month)
                const count = entries.filter((e) => e.start <= day && e.end >= day).length
                return (
                  <div
                    key={day}
                    onClick={() => onSelect(day)}
                    onDoubleClick={() => onCreate(day)}
                    className={cn(
                      'cursor-default border-l px-1.5 pt-1.5 hover:bg-muted/40',
                      column > 4 && 'bg-muted/25',
                      day === selected && 'bg-muted/50 ring-1 ring-inset ring-foreground/60'
                    )}
                    style={{ gridColumn: column + 2, gridRow: '1 / -1' }}
                  >
                    <button
                      type="button"
                      data-day={day}
                      aria-pressed={day === selected}
                      aria-current={day === today ? 'date' : undefined}
                      aria-label={
                        count === 0
                          ? longDay(day)
                          : count === 1
                            ? t('{{day}}, 1 Eintrag', { day: longDay(day) })
                            : t('{{day}}, {{count}} Einträge', { day: longDay(day), count })
                      }
                      // One stop with Tab, then the arrow keys
                      tabIndex={day === (inGrid ? selected : weeks[0][0]) ? 0 : -1}
                      onKeyDown={move}
                      className={cn(
                        'flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        outside && 'text-muted-foreground/70',
                        day === today && 'bg-primary font-semibold text-primary-foreground'
                      )}
                    >
                      {Number(day.slice(8))}
                      {(day.endsWith('-01') || (month === null && column === 0)) &&
                        ` ${shortMonth(day)}`}
                    </button>
                  </div>
                )
              })}
              {placed.map((item) => (
                <Entry
                  key={item.entry.key}
                  item={item}
                  roomy={month === null}
                  onOpen={() => onOpen(item.entry, week[item.from])}
                />
              ))}
              {hidden.map(
                (count, column) =>
                  count > 0 && (
                    <button
                      key={week[column]}
                      type="button"
                      onClick={() => onSelect(week[column])}
                      className="z-10 self-start justify-self-start rounded-sm px-2 text-xs leading-6 text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      style={{ gridColumn: column + 2, gridRow: lanes + 2 }}
                    >
                      {t('+{{count}} weitere', { count })}
                    </button>
                  )
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Entry({ item, roomy, onOpen }: { item: Placed; roomy: boolean; onOpen: () => void }) {
  const { entry, from, to, lane, before, after } = item
  const lasts = entry.start !== entry.end
  const text = [entry.time, entry.title].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      onClick={onOpen}
      title={[KIND_LABELS[entry.kind], text, entry.detail].filter(Boolean).join('\n')}
      className={cn(
        'z-10 mx-1 my-px flex min-w-0 items-center gap-1.5 overflow-hidden rounded px-1.5 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        lasts && 'bg-[#dbeafc] hover:bg-[#c6defa] dark:bg-[#173a66] dark:hover:bg-[#1d487e]',
        entry.tentative &&
          'border border-dashed border-foreground/40 bg-transparent dark:bg-transparent',
        before && 'ml-0 rounded-l-none',
        after && 'mr-0 rounded-r-none',
        entry.done && 'text-muted-foreground',
        entry.late && 'text-red-700 dark:text-red-400'
      )}
      style={{ gridColumn: `${from + 2} / ${to + 3}`, gridRow: lane + 2 }}
    >
      {entry.late ? (
        <TriangleAlert aria-label={t('später als geplant')} className="h-3 w-3 shrink-0" />
      ) : (
        <EntryMark kind={entry.kind} color={entry.color} />
      )}
      <span className="min-w-0">
        <span
          className={cn(
            'block truncate',
            (lasts || roomy) && 'font-medium',
            // Ticked off or cancelled; work that is finished only steps back
            entry.done && entry.kind !== 'task' && entry.kind !== 'milestone' && 'line-through'
          )}
        >
          {entry.time && <span className="mr-1 tabular-nums">{entry.time}</span>}
          {entry.title}
          {/* A bar has room for what it belongs to */}
          {!roomy && lasts && entry.detail && (
            <span className="ml-1.5 font-normal opacity-75">{entry.detail}</span>
          )}
        </span>
        {roomy && entry.detail && (
          <span className="block truncate text-muted-foreground">{entry.detail}</span>
        )}
      </span>
    </button>
  )
}
