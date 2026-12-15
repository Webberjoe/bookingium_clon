// PDF page tools of documents: turn and drop pages of one PDF, put several into one.
import 'reflect-metadata'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { container } from 'tsyringe'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { PDFDocument } from 'pdf-lib'
import { db } from '../src/main/db/index'
import { schema } from '../src/main/db/schema'
import { DocumentService } from '../src/main/services/DocumentService'
import { editPdfPages, mergePdfs } from '../src/main/documents/pdfPages'
import { setStorageBasePath } from '../src/main/utils/fileStorage'
import { setupTestDb } from './helpers/setup'

setupTestDb()

let storage: string
let sources: string
beforeAll(() => {
  const root = mkdtempSync(join(tmpdir(), 'bookingum-pdfpages-'))
  storage = join(root, 'storage')
  sources = join(root, 'sources')
  mkdirSync(sources)
  setStorageBasePath(storage)
})
afterAll(() => {
  setStorageBasePath(null)
  rmSync(join(storage, '..'), { recursive: true, force: true })
})

/** A PDF whose pages have widths 100, 200, … so each page can be told apart */
async function pdf(pageCount: number, firstWidth = 100): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let i = 0; i < pageCount; i++) doc.addPage([firstWidth + i * 100, 500])
  return doc.save()
}

async function pagesOf(bytes: Uint8Array): Promise<{ width: number; rotation: number }[]> {
  const doc = await PDFDocument.load(bytes)
  return doc.getPages().map((page) => ({
    width: page.getWidth(),
    rotation: page.getRotation().angle
  }))
}

describe('pdf page tools', () => {
  it('keeps the listed pages in order and adds the turns', async () => {
    const edited = await editPdfPages(await pdf(3), [
      { index: 2, rotate: 90 },
      { index: 0, rotate: 0 }
    ])
    expect(await pagesOf(edited)).toEqual([
      { width: 300, rotation: 90 },
      { width: 100, rotation: 0 }
    ])
    // a page turned twice comes round again
    const twice = await editPdfPages(edited, [{ index: 0, rotate: 270 }])
    expect((await pagesOf(twice))[0].rotation).toBe(0)
  })

  it('refuses no pages and pages that do not exist', async () => {
    await expect(editPdfPages(await pdf(1), [])).rejects.toThrow('Mindestens eine Seite')
    await expect(editPdfPages(await pdf(1), [{ index: 1, rotate: 0 }])).rejects.toThrow(
      'gibt es im PDF nicht'
    )
  })

  it('merges PDFs one after the other', async () => {
    const merged = await mergePdfs([await pdf(2), await pdf(1, 700)])
    expect((await pagesOf(merged)).map((page) => page.width)).toEqual([100, 200, 700])
  })
})

describe('pdf documents', () => {
  const service = () => container.resolve(DocumentService)

  function bandId(): number {
    const company = db.insert(schema.company).values({ name: 'Beispiel GbR' }).returning().get()
    return db
      .insert(schema.band)
      .values({ name: 'Beispielband', company_id: company.id })
      .returning()
      .get().id
  }

  async function upload(ownerId: number, name: string, bytes: Uint8Array | string) {
    const path = join(sources, name)
    writeFileSync(path, bytes)
    return service().upload({ ownerType: 'band', ownerId, sourcePath: path })
  }

  it('edits pages in place after the old file went to the trash', async () => {
    const owner = bandId()
    const doc = await upload(owner, 'scan.pdf', await pdf(3))
    const trashed: string[] = []
    await service().editPdfPages(
      { id: doc.id, pages: [{ index: 1, rotate: 180 }] },
      async (path) => {
        trashed.push(readFileSync(path).length.toString())
      }
    )
    expect(trashed).toHaveLength(1)
    const path = join(storage, doc.file_path)
    expect(await pagesOf(readFileSync(path))).toEqual([{ width: 200, rotation: 180 }])
    expect((await service().getById(doc.id))!.file_size).toBe(readFileSync(path).length)
  })

  it('leaves the file alone when the trash fails', async () => {
    const owner = bandId()
    const doc = await upload(owner, 'vertrag.pdf', await pdf(2))
    const before = readFileSync(join(storage, doc.file_path))
    await expect(
      service().editPdfPages({ id: doc.id, pages: [{ index: 0, rotate: 90 }] }, async () => {
        throw new Error('Papierkorb voll')
      })
    ).rejects.toThrow('Papierkorb voll')
    expect(readFileSync(join(storage, doc.file_path))).toEqual(before)
  })

  it('merges documents into a new one and keeps the originals', async () => {
    const owner = bandId()
    const first = await upload(owner, 'vertrag.pdf', await pdf(1))
    const second = await upload(owner, 'rider.pdf', await pdf(2, 400))
    const merged = await service().mergePdfs({
      ownerType: 'band',
      ownerId: owner,
      documentIds: [second.id, first.id],
      fileName: 'Mappe: Veranstalter'
    })
    expect(merged.file_name).toBe('Mappe Veranstalter.pdf')
    expect(merged.file_type).toBe('application/pdf')
    const pages = await pagesOf(readFileSync(join(storage, merged.file_path)))
    expect(pages.map((page) => page.width)).toEqual([400, 500, 100])
    expect(existsSync(join(storage, first.file_path))).toBe(true)
  })

  it('refuses a file that is no PDF', async () => {
    const owner = bandId()
    const pdfDoc = await upload(owner, 'a.pdf', await pdf(1))
    const text = await upload(owner, 'notiz.txt', 'Hallo')
    await expect(
      service().mergePdfs({
        ownerType: 'band',
        ownerId: owner,
        documentIds: [pdfDoc.id, text.id],
        fileName: 'Mappe'
      })
    ).rejects.toThrow('ist kein PDF')
  })
})
