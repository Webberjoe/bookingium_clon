// PDF page tools for stored documents: turn or drop pages of one PDF, or put several PDFs into
// one. Pure pdf-lib, no Electron.
import { degrees, PDFDocument } from 'pdf-lib'

/** One page of the result: which page of the source (0-based) and how far it is turned on */
export type PageEdit = { index: number; rotate: 0 | 90 | 180 | 270 }

/** The PDF with only the listed pages, in that order, each turned by its quarter turns */
export async function editPdfPages(bytes: Uint8Array, pages: PageEdit[]): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error('Mindestens eine Seite muss bleiben.')
  const source = await PDFDocument.load(bytes)
  const count = source.getPageCount()
  if (pages.some((page) => page.index < 0 || page.index >= count)) {
    throw new Error('Diese Seite gibt es im PDF nicht.')
  }
  const result = await PDFDocument.create()
  const copied = await result.copyPages(
    source,
    pages.map((page) => page.index)
  )
  copied.forEach((page, i) => {
    page.setRotation(degrees((page.getRotation().angle + pages[i].rotate) % 360))
    result.addPage(page)
  })
  return result.save()
}

/** All pages of the PDFs, one after the other */
export async function mergePdfs(files: Uint8Array[]): Promise<Uint8Array> {
  const result = await PDFDocument.create()
  for (const bytes of files) {
    const source = await PDFDocument.load(bytes)
    for (const page of await result.copyPages(source, source.getPageIndices())) {
      result.addPage(page)
    }
  }
  return result.save()
}
