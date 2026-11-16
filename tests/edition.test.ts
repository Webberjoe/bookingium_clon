// Branchenprofil (edition/edition.ts): the nouns and modules per edition, the music edition
// unchanged, labels that follow a change in the main process, and the stored setting.
import 'reflect-metadata'
import { afterEach, describe, expect, it } from 'vitest'
import { container } from 'tsyringe'
import {
  currentEdition,
  DEFAULT_EDITION,
  EDITIONS,
  isFieldShown,
  isModuleShown,
  parseEdition,
  setEdition
} from '../src/main/edition/edition'
import {
  capitalize,
  responsibleRole,
  venueKinds,
  TERMS,
  TERMS_BY_EDITION,
  type TermKey
} from '../src/main/api/terms'
import { VENUE_KIND_LABELS } from '../src/main/api/schemas/venue.schema'
import { EXPORT_LIST_LABELS } from '../src/main/api/schemas/export.schema'
import { IMPORT_TARGET_LABELS, importFieldLabel } from '../src/main/api/schemas/import.schema'
import { SettingsService } from '../src/main/services/SettingsService'
import { SettingsRepository } from '../src/main/repositories/SettingsRepository'
import { isRouteInEdition, ROUTE_SHORTCUTS, ROUTES } from '../src/renderer/src/lib/routing'
import { setupTestDb } from './helpers/setup'

setupTestDb()

afterEach(() => setEdition(DEFAULT_EDITION))

describe('editions', () => {
  it('start in the music edition', () => {
    expect(DEFAULT_EDITION).toBe('music')
    expect(currentEdition()).toBe('music')
  })

  it('keep the music nouns as they were before editions existed', () => {
    const singulars = Object.fromEntries(
      (Object.keys(TERMS_BY_EDITION.music) as TermKey[]).map((key) => [key, TERMS[key].singular])
    )
    expect(singulars).toEqual({
      band: 'Band',
      club: 'Club',
      festival: 'Festival',
      company: 'Firma',
      person: 'Person',
      event: 'Event',
      invoice: 'Rechnung',
      contactList: 'Verteiler',
      hotel: 'Hotel',
      bank: 'Bank',
      contract: 'Vertrag',
      bandMember: 'Mitglied'
    })
    expect(TERMS.club.Neuen).toBe('Neuen Club')
    expect(TERMS.band.einenNeuen).toBe('eine neue Band')
    expect(TERMS.event.diesem).toBe('diesem Event')
    expect(TERMS.club.keinem).toBe('keinem Club')
    expect(EDITIONS.music.hiddenModules).toEqual([])
  })

  it('name customers, orders and places of work in the general edition', () => {
    setEdition('general')
    expect(TERMS.band.plural).toBe('Kunden')
    expect(TERMS.band.Neuer).toBe('Neuer Kunde')
    expect(TERMS.band.des).toBe('des Kunden')
    // A weak noun: accusative and dative take the -n too
    expect(TERMS.band.Neuen).toBe('Neuen Kunden')
    expect(TERMS.band.dem).toBe('dem Kunden')
    expect(TERMS.band.einenNeuen).toBe('einen neuen Kunden')
    expect(TERMS.band.diesen).toBe('diesen Kunden')
    expect(capitalize(TERMS.band.zum)).toBe('Zum Kunden')
    expect(`${TERMS.event.compound}name`).toBe('Auftragsname')
    expect(`${TERMS.band.compound}name`).toBe('Kundenname')
    expect(TERMS.event.plural).toBe('Aufträge')
    expect(TERMS.event.pluralDative).toBe('Aufträgen')
    expect(capitalize(TERMS.event.der)).toBe('Der Auftrag')
    expect(TERMS.club.Neuen).toBe('Neuen Einsatzort')
    // Not edition-specific
    expect(TERMS.invoice.singular).toBe('Rechnung')
    expect(TERMS.company.singular).toBe('Firma')
  })

  it('give every edition every noun', () => {
    const keys = Object.keys(TERMS_BY_EDITION.music).sort()
    for (const terms of Object.values(TERMS_BY_EDITION)) {
      expect(Object.keys(terms).sort()).toEqual(keys)
    }
  })

  it('hide the hotels and the map in the general edition only', () => {
    expect(isModuleShown('hotels')).toBe(true)
    expect(isModuleShown('map')).toBe(true)
    setEdition('general')
    expect(isModuleShown('hotels')).toBe(false)
    expect(isModuleShown('map')).toBe(false)
    expect(isModuleShown('map', 'music')).toBe(true)
  })

  it('leave the hidden modules out of the menu', () => {
    // Built at module scope in the music edition: every page among the first ten keeps its key
    expect(ROUTE_SHORTCUTS.map(({ route }) => route.path)).toContain(ROUTES.hotels.path)
    setEdition('general')
    expect(isRouteInEdition(ROUTES.hotels.path)).toBe(false)
    expect(isRouteInEdition(ROUTES.map.path)).toBe(false)
    expect(isRouteInEdition(ROUTES.bands.path)).toBe(true)
    expect(isRouteInEdition('/unknown')).toBe(true)
  })

  it('hide the music fields of an event in the general edition only', () => {
    for (const field of [
      'loPro',
      'ticketPrices',
      'posters',
      'representation',
      'contractNotes'
    ] as const) {
      expect(isFieldShown(field)).toBe(true)
      expect(isFieldShown(field, 'general')).toBe(false)
    }
    expect(responsibleRole()).toEqual({ label: 'Technischer Leiter', short: 'TL' })
    setEdition('general')
    expect(responsibleRole().label).toBe('Hauptansprechpartner')
    expect(importFieldLabel('responsiblePerson', 'bands')).toBe('Hauptansprechpartner')
  })

  it('make clubs and festivals one list of places in the general edition', () => {
    expect(venueKinds('singular', ' / ')).toBe('Club / Festival')
    expect(venueKinds('keinem', ' und ')).toBe('keinem Club und keinem Festival')
    expect(venueKinds('des', ', ', 'genitive')).toBe('des Clubs, Festivals')
    setEdition('general')
    expect(venueKinds('singular', ' / ')).toBe('Einsatzort')
    expect(venueKinds('plural', ' und ')).toBe('Einsatzorte')
    expect(EXPORT_LIST_LABELS.venues).toBe('Einsatzorte')
    for (const module of ['festivals', 'contract', 'itinerary', 'agency', 'management'] as const) {
      expect(isModuleShown(module)).toBe(false)
      expect(isModuleShown(module, 'music')).toBe(true)
    }
    expect(isRouteInEdition(ROUTES.festivals.path)).toBe(false)
  })

  it('read an unknown value as the default edition', () => {
    expect(parseEdition('general')).toBe('general')
    expect(parseEdition('handwerk')).toBe('music')
    expect(parseEdition(undefined)).toBe('music')
  })

  it('let label maps built at module scope follow a change', () => {
    expect(VENUE_KIND_LABELS.venue).toBe('Club')
    expect(EXPORT_LIST_LABELS.events).toBe('Events')
    setEdition('general')
    expect(VENUE_KIND_LABELS.venue).toBe('Einsatzort')
    expect(EXPORT_LIST_LABELS.events).toBe('Aufträge')
    expect(IMPORT_TARGET_LABELS.bands).toBe('Kunden')
    expect(importFieldLabel('bandName', 'bands')).toBe('Kunde')
    expect(Object.keys(VENUE_KIND_LABELS)).toEqual(['venue', 'festival'])
  })
})

describe('edition setting', () => {
  it('is stored and switches main at once', () => {
    const settings = container.resolve(SettingsService)
    expect(settings.get().edition).toBe('music')
    expect(settings.update({ edition: 'general' }).edition).toBe('general')
    expect(currentEdition()).toBe('general')
    expect(settings.update({ edition: 'music' }).edition).toBe('music')
    expect(currentEdition()).toBe('music')
  })

  it('reads an unknown stored value as the default without losing the other settings', () => {
    const settings = container.resolve(SettingsService)
    settings.update({ paymentQr: false })
    container.resolve(SettingsRepository).setMany({ edition: JSON.stringify('handwerk') })
    expect(settings.get().edition).toBe('music')
    expect(settings.get().paymentQr).toBe(false)
    settings.update({ paymentQr: true })
  })
})
