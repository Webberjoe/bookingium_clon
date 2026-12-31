// The calendar page's grid: weeks with their number, entries in lanes, the projects' dates
import { describe, expect, it } from 'vitest'
import {
  mondayOf,
  placeWeek,
  siteEntries,
  weekNumber,
  weekOf,
  weeksOfMonth,
  type CalendarEntry
} from '../src/renderer/src/components/calendar/gridWeeks'
import type { CalendarItem } from '../src/main/construction/project'

const entry = (key: string, start: string, end = start, time?: string): CalendarEntry => ({
  key,
  kind: 'event',
  title: key,
  start,
  end,
  time
})

describe('calendar grid', () => {
  it('numbers the weeks across the turn of the year', () => {
    expect(weekNumber('2026-12-31')).toBe(53)
    expect(weekNumber('2027-01-03')).toBe(53)
    expect(weekNumber('2027-01-04')).toBe(1)
    expect(mondayOf('2027-01-03')).toBe('2026-12-28')
  })

  it('shows whole weeks around a month', () => {
    const weeks = weeksOfMonth('2027-01')
    expect(weeks).toHaveLength(5)
    expect([weeks[0][0], weeks[4][6]]).toEqual(['2026-12-28', '2027-01-31'])
    // Begins on a Monday and has 28 days
    expect(weeksOfMonth('2027-02')).toHaveLength(4)
    expect(weeksOfMonth('2026-08')).toHaveLength(6)
  })

  it('keeps what lasts in one lane and counts what has none left', () => {
    const week = weekOf('2027-01-04')
    const { placed, lanes, hidden } = placeWeek(
      [
        entry('spät', '2027-01-05', '2027-01-05', '14:00'),
        entry('früh', '2027-01-05', '2027-01-05', '08:00'),
        entry('lang', '2027-01-01', '2027-01-20'),
        entry('Sonntag', '2027-01-10'),
        entry('vorher', '2027-01-03')
      ],
      week,
      2
    )
    expect(placed.map((item) => [item.entry.key, item.lane, item.from, item.to])).toEqual([
      ['lang', 0, 0, 6],
      ['früh', 1, 1, 1],
      ['Sonntag', 1, 6, 6]
    ])
    expect(placed[0]).toMatchObject({ before: true, after: true })
    expect(lanes).toBe(2)
    expect(hidden).toEqual([0, 1, 0, 0, 0, 0, 0])
  })

  it('shows a task as a bar or by where it begins and ends', () => {
    const item: CalendarItem = {
      key: 'task-1',
      kind: 'task',
      name: 'Dach',
      start: '2027-01-04',
      end: '2027-01-15',
      projectId: 7,
      projectName: 'Haus',
      done: false,
      late: true
    }
    const words = { begins: (n: string) => `Beginn ${n}`, ends: (n: string) => `Ende ${n}` }
    expect(siteEntries([item], true, words)).toHaveLength(1)
    expect(siteEntries([item], false, words).map((e) => [e.title, e.start, e.end, e.late])).toEqual(
      [
        ['Beginn Dach', '2027-01-04', '2027-01-04', false],
        ['Ende Dach', '2027-01-15', '2027-01-15', true]
      ]
    )
  })
})
