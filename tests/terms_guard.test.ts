import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { AVOIDED_WORDS, TERMS_BY_EDITION } from '../src/main/api/terms'

// #105: UI strings use the terms of src/main/api/terms.ts, not a competing word.
// Scans string literals, template text and JSX text under src/ (not comments,
// not identifiers) for the whole words in AVOIDED_WORDS.

const ROOT = join(__dirname, '..')

/** Legal text of the printed contracts, worded as a whole, not UI copy */
const LEGAL_TEXT = new Set([
  'src/renderer/src/components/contract/ContractDocument.tsx',
  'src/renderer/src/components/contract/ManagementContractDocument.tsx'
])

/**
 * Files of modules the general edition hides or does not use (map, agency bookings, management,
 * itinerary, the concert contract), the nouns themselves and stored placeholder names: they may
 * name the music nouns directly.
 */
const MUSIC_ONLY = new Set([
  'src/main/api/terms.ts',
  'src/main/edition/edition.ts',
  'src/renderer/src/pages/MapPage.tsx',
  'src/renderer/src/components/map/mapDisplay.ts',
  'src/renderer/src/components/settings/MapPreviewSwitchCard.tsx',
  'src/renderer/src/components/forms/VenueForm.tsx',
  'src/renderer/src/components/agency/AgencyImportDialog.tsx',
  'src/renderer/src/components/agency/AgencyBookingsView.tsx',
  'src/main/import/agencyBookings.ts',
  'src/main/api/schemas/external_booking.schema.ts',
  'src/renderer/src/components/band/ManagementShareSection.tsx',
  'src/renderer/src/components/band/ManagementContractSheet.tsx',
  'src/renderer/src/pages/ManagementContractPrintPage.tsx',
  'src/main/repositories/ManagementShareRepository.ts',
  'src/main/repositories/ManagementContractRepository.ts',
  'src/renderer/src/components/event-hub/ItineraryTab.tsx',
  'src/renderer/src/pages/ContractPrintPage.tsx',
  'src/renderer/src/components/settings/DocumentTemplates.tsx',
  // Placeholder names ({Band}, {Event}) are stored in the user's templates
  'src/main/mail/mailTemplate.ts',
  'src/main/mail/invoiceEmail.ts',
  'src/main/mail/contractEmail.ts',
  'src/main/api/schemas/settings.schema.ts',
  // Demo data of the music edition
  'src/main/db/seed.ts'
])

/** Single texts of the same kind in files that are shared otherwise */
const MUSIC_TEXTS = [
  'PRODID:-//Bookingium//Events//DE', // calendar file id, not shown
  'Management der Band', // management (vertreten durch)
  'Vertritt die Band', // management, concert contract
  'Unterschriftszeile der Band', // concert contract
  'den Club bzw. das Festival', // radius clause (map)
  'für dieses Event angepasst', // radius clause (map)
  'vom Club/Festival', // radius clause (map)
  'auf der Karte' // the map page in the search palette
]

const WORD = new RegExp(
  String.raw`(?<![\p{L}\p{N}_])(${Object.keys(AVOIDED_WORDS).join('|')})(?![\p{L}\p{N}_])`,
  'gu'
)

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) sourceFiles(path, out)
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(path)
  }
  return out
}

/** Whether a text is the music edition's branch of byEdition({ music: …, general: … }) */
function inMusicBranch(node: ts.Node): boolean {
  for (let at: ts.Node | undefined = node.parent; at; at = at.parent) {
    if (ts.isPropertyAssignment(at)) return at.name.getText() === 'music'
    if (ts.isStatement(at) || ts.isJsxElement(at)) return false
  }
  return false
}

/** The UI text of one file: string literals, template text, JSX text */
function texts(file: string): { text: string; line: number; music: boolean }[] {
  const code = readFileSync(file, 'utf8')
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, kind)
  const found: { text: string; line: number; music: boolean }[] = []
  const visit = (node: ts.Node): void => {
    const isText =
      (ts.isStringLiteral(node) &&
        !ts.isImportDeclaration(node.parent) &&
        !ts.isExportDeclaration(node.parent)) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    if (isText) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart())
      found.push({
        text: (node as ts.LiteralLikeNode).text,
        line: line + 1,
        music: inMusicBranch(node)
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

describe('terms guard', () => {
  it('finds no avoided word in UI strings', () => {
    const found: string[] = []
    for (const path of sourceFiles(join(ROOT, 'src'))) {
      const file = relative(ROOT, path).split(sep).join('/')
      if (file === 'src/main/api/terms.ts' || LEGAL_TEXT.has(file)) continue
      for (const { text, line } of texts(path)) {
        for (const [, word] of text.matchAll(WORD)) {
          found.push(`${file}:${line} "${word}" - write "${AVOIDED_WORDS[word]}"`)
        }
      }
    }
    expect(found, 'Use the term from src/main/api/terms.ts').toEqual([])
  })

  // Branchenprofil: the nouns that differ between editions come from TERMS, or the general
  // edition would show "Band" where it means "Kunde"
  it('finds no edition noun written out in UI strings', () => {
    const nouns = new Set<string>()
    for (const key of ['band', 'club', 'event'] as const) {
      nouns.add(TERMS_BY_EDITION.music[key].singular)
      nouns.add(TERMS_BY_EDITION.music[key].plural)
    }
    // Whole words and the start of compounds ("Eventname" is `${TERMS.event.compound}name`)
    const nounPattern = new RegExp(
      String.raw`(?<![\p{L}\p{N}_])(${[...nouns].join('|')})(?![\p{N}_]|\p{Lu})`,
      'gu'
    )
    const found: string[] = []
    for (const path of sourceFiles(join(ROOT, 'src'))) {
      const file = relative(ROOT, path).split(sep).join('/')
      if (LEGAL_TEXT.has(file) || MUSIC_ONLY.has(file)) continue
      for (const { text, line, music } of texts(path)) {
        if (music || MUSIC_TEXTS.some((allowed) => text.includes(allowed))) continue
        for (const [, word] of text.matchAll(nounPattern)) {
          found.push(`${file}:${line} "${word}" - use TERMS (or byEdition for a whole sentence)`)
        }
      }
    }
    expect(found).toEqual([])
  })
})
