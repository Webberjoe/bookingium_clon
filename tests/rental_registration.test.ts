// Branchenprofil (clone): the guest registration's shared core - reading the travellers a host
// typed and listing what the Meldeschein still lacks, in Germany and in Austria.
import { describe, expect, it } from 'vitest'
import {
  parseTravellers,
  readBirthDate,
  registrationCountry,
  registrationGaps
} from '../src/main/rental/registration'

const complete = {
  guestAddress: 'Musterstraße 1, 12345 Musterstadt, Deutschland',
  travellers: 'Max Muster, 3.7.1985, deutsch\nErika Muster, 1987-01-31, deutsch',
  adults: 2,
  childrenAges: [],
  guestEmail: 'max@muster.example.test',
  country: 'DE' as const
}

describe('guest registration', () => {
  it('reads German and ISO birth dates, not impossible ones', () => {
    expect(readBirthDate('3.7.1985')).toBe('1985-07-03')
    expect(readBirthDate('1987-01-31')).toBe('1987-01-31')
    expect(readBirthDate('31.2.1990')).toBeNull()
    expect(readBirthDate('gestern')).toBeNull()
  })

  it('reads one traveller per line, skipping empty lines', () => {
    expect(parseTravellers('Max Muster, 3.7.1985, deutsch, C01X00T47\n\n  \nErika')).toEqual([
      {
        name: 'Max Muster',
        birthDate: '1985-07-03',
        nationality: 'deutsch',
        document: 'C01X00T47'
      },
      { name: 'Erika', birthDate: null, nationality: '', document: '' }
    ])
  })

  it('finds nothing missing on a complete stay', () => {
    expect(registrationGaps(complete)).toEqual([])
  })

  it('lists what is missing', () => {
    expect(
      registrationGaps({
        ...complete,
        guestAddress: '',
        travellers: 'Max Muster, 3.7.1985',
        childrenAges: [4],
        guestEmail: ''
      })
    ).toEqual([
      { kind: 'address' },
      { kind: 'persons', listed: 1, expected: 3 },
      { kind: 'nationality', name: 'Max Muster' },
      { kind: 'email' }
    ])
  })

  it('wants the travel document of foreign guests only in Austria', () => {
    const austria = { ...complete, country: 'AT' as const }
    expect(registrationGaps(austria)).toEqual([
      { kind: 'document', name: 'Max Muster' },
      { kind: 'document', name: 'Erika Muster' }
    ])
    expect(
      registrationGaps({ ...austria, travellers: 'Max Muster, 3.7.1985, Österreich', adults: 1 })
    ).toEqual([])
  })

  it('tells the house country from the host address', () => {
    expect(registrationCountry('AT', '')).toBe('AT')
    expect(registrationCountry('', 'Österreich')).toBe('AT')
    expect(registrationCountry('', 'Deutschland')).toBe('DE')
    expect(registrationCountry('', '')).toBe('DE')
  })
})
