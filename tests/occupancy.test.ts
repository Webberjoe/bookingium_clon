// The Belegungsplan's cells: what holds a band on a day and when that is a double booking.
import { describe, it, expect } from 'vitest'
import { buildOccupancy, daysBetween } from '../src/renderer/src/lib/occupancy'

const days = daysBetween('2027-02-26', '2027-03-03')

const event = (id: number, date: string, status: string, optionUntil: string | null = null) => ({
  id,
  name: `Show ${id}`,
  date,
  status,
  bandId: 1,
  venueName: 'Halle',
  optionUntil
})

describe('Belegungsplan', () => {
  it('lists the days of a range across a month end', () => {
    expect(days).toEqual([
      '2027-02-26',
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
      '2027-03-02',
      '2027-03-03'
    ])
  })

  it('takes the strongest entry and flags a clash only next to a confirmed show or block', () => {
    const cells = buildOccupancy(
      days,
      [
        event(1, '2027-02-26', 'pending', '2027-02-01'),
        event(2, '2027-02-26', 'pending', '2027-02-05'),
        event(3, '2027-02-27', 'confirmed'),
        event(4, '2027-02-27', 'pending'),
        event(5, '2027-03-01', 'cancelled')
      ],
      [
        {
          title: 'Urlaub',
          startDate: '2027-02-20',
          endDate: '2027-02-28',
          blocksBand: true,
          record: { type: 'band', id: 1 }
        },
        {
          title: 'Probe',
          startDate: '2027-03-02',
          endDate: '2027-03-02',
          blocksBand: false,
          record: { type: 'band', id: 1 }
        }
      ],
      [
        {
          bandId: 1,
          date: '2027-03-03',
          status: 'confirmed',
          agency: 'Beispiel Agentur',
          venueName: '',
          city: 'Hamburg'
        }
      ]
    )

    // Two options and a block: the option colours it, the block makes it a clash
    expect(cells.get('1:2027-02-26')).toMatchObject({ kind: 'option', clash: true })
    expect(cells.get('1:2027-02-26')!.entries).toHaveLength(3)
    expect(cells.get('1:2027-02-27')).toMatchObject({ kind: 'confirmed', clash: true })
    // The block reaches only into the shown days, not past them
    expect(cells.get('1:2027-02-28')).toMatchObject({ kind: 'blocked', clash: false })
    // Cancelled shows and plain appointments take no day
    expect(cells.has('1:2027-03-01')).toBe(false)
    expect(cells.has('1:2027-03-02')).toBe(false)
    expect(cells.get('1:2027-03-03')).toMatchObject({
      kind: 'agency',
      entries: [{ label: 'Hamburg · Beispiel Agentur' }]
    })
  })

  it('lets two options share a day without a clash', () => {
    const cells = buildOccupancy(
      days,
      [event(1, '2027-03-01', 'pending', '2027-02-01'), event(2, '2027-03-01', 'pending')],
      [],
      []
    )
    expect(cells.get('1:2027-03-01')).toMatchObject({ kind: 'option', clash: false })
  })
})
