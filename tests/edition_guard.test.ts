import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'
import { GENERAL, KEPT_AS_IS } from '../src/main/edition/dictionary'
import { setEdition } from '../src/main/edition/edition'
import { placeholders, setLanguage, t } from '../src/main/i18n/translate'
import { TERMS } from '../src/main/api/terms'

// Branchenprofil (clone): after a sync with the main app, every new t('…') string that names a
// music noun needs a general-edition entry in src/main/edition/dictionary.ts.

const ROOT = join(__dirname, '..')

const MUSIC_WORD =
  /\b(Bands?|Events?|Clubs?|Festivals?|Mitglied(er)?|Technische[rn]? Leiter|TL|Shows?|Show-\w+|Konzert\w*|Auftrittsvertr\w*|Tour\w*|Booking(?!ium)\w*|Eventname|Bandname)\b/

/** Source files of modules the general edition hides as a whole (edition/edition.ts) */
const MUSIC_ONLY_FILES = [
  /pages\/MapPage/,
  /components\/map\//,
  /MapPreviewSwitchCard/,
  /components\/tour\//,
  /pages\/TourPage/,
  /tour-import\//,
  /tour_import\.schema/,
  /show-folder\//,
  /showfolder\//,
  /[Rr]elease/,
  /LabelCopy/,
  /[Mm]arketing/,
  /BandAgreement/,
  /Management(Contract|Share)/,
  /components\/agency\//,
  /external_booking\.schema/,
  /ItineraryTab/,
  /lib\/whatsNew/,
  /HotelPage/,
  /HotelForm/,
  /components\/archive\//,
  /PrintPage/
]

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) sourceFiles(path, out)
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(path)
  }
  return out
}

function literals(node: ts.Expression): string[] {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text]
  if (ts.isParenthesizedExpression(node)) return literals(node.expression)
  if (ts.isConditionalExpression(node))
    return [...literals(node.whenTrue), ...literals(node.whenFalse)]
  return []
}

/** Every t('…') key under src/ with the files it is used in */
function translateKeys(): Map<string, string[]> {
  const keys = new Map<string, string[]>()
  for (const path of sourceFiles(join(ROOT, 'src'))) {
    const code = readFileSync(path, 'utf8')
    if (!code.includes('i18n/translate')) continue
    const file = relative(ROOT, path).split(sep).join('/')
    const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, kind)
    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 't' &&
        node.arguments.length > 0
      ) {
        for (const key of literals(node.arguments[0]))
          keys.set(key, [...(keys.get(key) ?? []), file])
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return keys
}

const keys = translateKeys()

describe('edition guard', () => {
  afterEach(() => {
    setEdition('music')
    setLanguage('de')
  })

  it('has a general-edition entry for every UI string that names a music noun', () => {
    const missing = [...keys]
      .filter(([key]) => MUSIC_WORD.test(key.replace(/Bookingium/g, '')))
      .filter(([key]) => !(key in GENERAL) && !KEPT_AS_IS.has(key))
      .filter(([, files]) => !files.every((file) => MUSIC_ONLY_FILES.some((re) => re.test(file))))
      .map(([key, files]) => `"${key}" (${[...new Set(files)].join(', ')})`)
    expect(missing, 'Add the general wording to src/main/edition/dictionary.ts').toEqual([])
  })

  it('has no entry that no code uses any more', () => {
    const unused = [...Object.keys(GENERAL), ...KEPT_AS_IS].filter((key) => !keys.has(key))
    expect(unused).toEqual([])
  })

  it('keeps the placeholders of the source string', () => {
    const differ = Object.entries(GENERAL).filter(
      ([key, [de, en]]) =>
        placeholders(de).join() !== placeholders(key).join() ||
        placeholders(en).join() !== placeholders(key).join()
    )
    expect(differ.map(([key]) => key)).toEqual([])
  })

  it('keeps the general wording free of music nouns', () => {
    const music = Object.entries(GENERAL)
      .filter(([, [de]]) => MUSIC_WORD.test(de))
      .map(([key]) => key)
    expect(music).toEqual([])
  })

  it('switches t() and TERMS with the edition and the language', () => {
    expect(t('Alle Events')).toBe('Alle Events')
    expect(TERMS.band.plural).toBe('Bands')
    setEdition('general')
    expect(t('Alle Events')).toBe('Alle Aufträge')
    expect(t('Event „{{name}}“ löschen?', { name: 'Umbau' })).toBe('Auftrag „Umbau“ löschen?')
    expect(TERMS.band.plural).toBe('Kunden')
    expect(TERMS.band.einen).toBe('einen Kunden')
    expect(TERMS.event.Neuer).toBe('Neuer Auftrag')
    setLanguage('en')
    expect(t('Alle Events')).toBe('All jobs')
    expect(TERMS.club.plural).toBe('Sites')
  })
})
