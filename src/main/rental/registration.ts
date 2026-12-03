// Branchenprofil (clone), rental edition: the guest registration (Meldeschein, Gästemeldung)
// apart from any one registration system. Every system we looked at (AVS, feratel Deskline incl.
// the CapCorn proxy in Zell am See, Allgäu-Walser/Tramino) wants the same core: who stays, from
// when to when, born when, of which nationality, living where. What differs is the wire format
// and the host's access IDs, and those come with each system's interface specification
// (docs/REGISTRATION.md). This file holds the shared core: reading the travellers a host typed
// and saying what is still missing before a stay can be registered. Pure.

/** One traveller as typed in the stay's travellers field */
export type Traveller = {
  name: string
  /** YYYY-MM-DD, null when missing or not readable */
  birthDate: string | null
  nationality: string
  /** Reisedokument number; Austria wants it for foreign guests */
  document: string
}

/** What a stay still lacks for the registration */
export type RegistrationGap =
  | { kind: 'address' }
  | { kind: 'persons'; listed: number; expected: number }
  | { kind: 'birthDate'; name: string }
  | { kind: 'nationality'; name: string }
  | { kind: 'document'; name: string }
  | { kind: 'email' }

/** Where the house is: the rules differ (Austria asks foreign guests for their document) */
export type RegistrationCountry = 'DE' | 'AT'

const GERMAN_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** "3.7.1985" or "1985-07-03" as YYYY-MM-DD; null for anything else or an impossible day */
export function readBirthDate(text: string): string | null {
  const value = text.trim()
  const german = GERMAN_DATE.exec(value)
  const iso = german
    ? `${german[3]}-${german[2].padStart(2, '0')}-${german[1].padStart(2, '0')}`
    : ISO_DATE.test(value)
      ? value
      : null
  if (!iso) return null
  const parsed = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(iso) ? iso : null
}

/** One traveller per line: "Name, Geburtsdatum, Staatsangehörigkeit[, Ausweisnummer]" */
export function parseTravellers(text: string): Traveller[] {
  return text
    .split('\n')
    .map((line) => line.split(',').map((part) => part.trim()))
    .filter((parts) => parts[0])
    .map(([name, birth = '', nationality = '', document = '']) => ({
      name,
      birthDate: readBirthDate(birth),
      nationality,
      document
    }))
}

const AUSTRIAN = /^(at|a|aut|österreich|oesterreich|austria|österreichisch|austrian)$/i

/** The house's country from its address, as far as the rules care */
export function registrationCountry(countryCode: string, country: string): RegistrationCountry {
  return countryCode.toUpperCase() === 'AT' || AUSTRIAN.test(country.trim()) ? 'AT' : 'DE'
}

/**
 * What is missing before the stay can be registered, in the order a host fills it in. The
 * guest's e-mail is listed too: without it the regions cannot send the digital guest card.
 */
export function registrationGaps(stay: {
  guestAddress: string
  travellers: string
  adults: number
  childrenAges: number[]
  guestEmail: string
  country: RegistrationCountry
}): RegistrationGap[] {
  const gaps: RegistrationGap[] = []
  if (!stay.guestAddress.trim()) gaps.push({ kind: 'address' })
  const travellers = parseTravellers(stay.travellers)
  const expected = stay.adults + stay.childrenAges.length
  if (travellers.length < expected) {
    gaps.push({ kind: 'persons', listed: travellers.length, expected })
  }
  for (const traveller of travellers) {
    if (!traveller.birthDate) gaps.push({ kind: 'birthDate', name: traveller.name })
    if (!traveller.nationality) gaps.push({ kind: 'nationality', name: traveller.name })
    // Meldegesetz (AT): foreign guests give their travel document
    const foreign = traveller.nationality && !AUSTRIAN.test(traveller.nationality)
    if (stay.country === 'AT' && foreign && !traveller.document) {
      gaps.push({ kind: 'document', name: traveller.name })
    }
  }
  if (!stay.guestEmail.trim()) gaps.push({ kind: 'email' })
  return gaps
}
