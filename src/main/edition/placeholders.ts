// Branchenprofil (clone): the {Platzhalter} of mail templates in the words of an edition. The music
// names ({Band}, {Event}) stay valid everywhere; an edition adds its own names for the same values
// and shows those in the settings, and a stored default text reads with them too. Pure.

import { currentEdition, type EditionId } from './edition'

const ALIASES: Readonly<Record<EditionId, Readonly<Record<string, string>>>> = {
  music: {},
  general: {
    Band: 'Kunde',
    Event: 'Auftrag',
    Veranstaltungsort: 'Einsatzort',
    LoPro: 'Ansprechpartner'
  },
  construction: {
    Band: 'Auftraggeber',
    Event: 'Projekt',
    Veranstaltungsort: 'Baustelle',
    LoPro: 'Ansprechpartner'
  },
  rental: {
    Band: 'Gast',
    Event: 'Buchung',
    Veranstaltungsort: 'Unterkunft',
    LoPro: 'Ansprechpartner'
  }
}

/** The name a placeholder is shown with in the current edition */
export function placeholderName(name: string, edition: EditionId = currentEdition()): string {
  return ALIASES[edition][name] ?? name
}

/** The values with the edition's own names added, so {Gast} fills like {Band} */
export function withPlaceholderAliases(
  values: Record<string, string>,
  edition: EditionId = currentEdition()
): Record<string, string> {
  const all = { ...values }
  for (const [music, own] of Object.entries(ALIASES[edition])) {
    if (values[music] !== undefined && all[own] === undefined) all[own] = values[music]
  }
  return all
}

/** A template text with the music names replaced by the edition's own, for showing and editing */
export function inEditionWords(text: string, edition: EditionId = currentEdition()): string {
  return text.replace(/\{([^{}]+)\}/g, (match, name: string) => {
    const own = ALIASES[edition][name.trim()]
    return own ? `{${own}}` : match
  })
}
