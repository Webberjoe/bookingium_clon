// Receipt files (#225): what a dropped or mailed file is, photos turned into a PDF page, and
// the name DATEV shows. No Electron; pdf-lib for the image page, jpeg-js and heic-decode to
// shrink phone photos and read iPhone HEIC.
import { PDFDocument } from 'pdf-lib'
import { decode as decodeJpeg, encode as encodeJpeg } from 'jpeg-js'

export type ReceiptFileKind = 'pdf' | 'xml' | 'jpeg' | 'png' | 'heic'

const ascii = (bytes: Uint8Array, from: number, to: number): string =>
  String.fromCharCode(...bytes.subarray(from, to))

// HEIF brands an iPhone (or another phone) writes, from the ISO box at byte 4
const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'])

/** The kind by the file's first bytes (the name may lie), null for anything else */
export function receiptFileKind(bytes: Uint8Array): ReceiptFileKind | null {
  const starts = (...values: number[]): boolean => values.every((v, i) => bytes[i] === v)
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'pdf'
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png'
  if (starts(0xff, 0xd8, 0xff)) return 'jpeg'
  if (ascii(bytes, 4, 8) === 'ftyp' && HEIC_BRANDS.has(ascii(bytes, 8, 12))) return 'heic'
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, 512))
    .replace(/^\uFEFF/, '')
    .trimStart()
  return head.startsWith('<') ? 'xml' : null
}

export const RECEIPT_CONTENT_TYPES: Record<'pdf' | 'xml', string> = {
  pdf: 'application/pdf',
  xml: 'application/xml'
}

// A4 in PDF points; photos are scaled to fit inside the margin, never enlarged
const A4 = { width: 595.28, height: 841.89 }
const MARGIN = 28

// Photos are cut down to this long edge (enough to read a receipt) and saved as JPEG
const MAX_EDGE = 2000
const JPEG_QUALITY = 80
// JPEGs smaller than this stay as they are
const SMALL_JPEG = 1_000_000

type Rgba = { width: number; height: number; data: Uint8Array | Uint8ClampedArray }

/** Every n-th pixel block averaged, so the long edge is at most MAX_EDGE */
export function shrink(image: Rgba): Rgba {
  const factor = Math.ceil(Math.max(image.width, image.height) / MAX_EDGE)
  if (factor <= 1) return image
  const width = Math.floor(image.width / factor)
  const height = Math.floor(image.height / factor)
  const data = new Uint8Array(width * height * 4)
  const area = factor * factor
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0
        for (let dy = 0; dy < factor; dy++) {
          const row = (y * factor + dy) * image.width
          for (let dx = 0; dx < factor; dx++) sum += image.data[(row + x * factor + dx) * 4 + c]
        }
        data[(y * width + x) * 4 + c] = Math.round(sum / area)
      }
    }
  }
  return { width, height, data }
}

const toJpeg = (image: Rgba): Uint8Array => {
  const { width, height, data } = shrink(image)
  return new Uint8Array(encodeJpeg({ width, height, data }, JPEG_QUALITY).data)
}

/**
 * The photo as pdf-lib can embed it, smaller: HEIC decoded, large JPEGs shrunk. A JPEG that
 * jpeg-js cannot read (CMYK, broken tail) stays as it is rather than losing the receipt.
 */
export async function photoForPdf(
  bytes: Uint8Array,
  kind: 'jpeg' | 'png' | 'heic'
): Promise<{ bytes: Uint8Array; kind: 'jpeg' | 'png' }> {
  if (kind === 'heic') {
    // Loaded on first use: the HEIF decoder is several MB of WebAssembly
    const { default: decodeHeic } = await import('heic-decode')
    return { bytes: toJpeg(await decodeHeic({ buffer: bytes })), kind: 'jpeg' }
  }
  if (kind === 'png' || bytes.length < SMALL_JPEG) return { bytes, kind }
  try {
    return { bytes: toJpeg(decodeJpeg(bytes, { useTArray: true, formatAsRGBA: true })), kind }
  } catch {
    return { bytes, kind }
  }
}

/** A photo of a paper receipt as a one-page A4 PDF */
export async function imageToPdf(
  original: Uint8Array,
  originalKind: 'jpeg' | 'png' | 'heic'
): Promise<Uint8Array> {
  const { bytes, kind } = await photoForPdf(original, originalKind)
  const doc = await PDFDocument.create()
  const image = kind === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
  // Landscape photos get a landscape page
  const landscape = image.width > image.height
  const page = landscape ? doc.addPage([A4.height, A4.width]) : doc.addPage([A4.width, A4.height])
  const { width, height } = page.getSize()
  const scale = Math.min(
    (width - 2 * MARGIN) / image.width,
    (height - 2 * MARGIN) / image.height,
    1
  )
  const drawn = { width: image.width * scale, height: image.height * scale }
  page.drawImage(image, {
    x: (width - drawn.width) / 2,
    y: (height - drawn.height) / 2,
    ...drawn
  })
  return doc.save()
}

// Characters Windows refuses in a file name, control characters included
// eslint-disable-next-line no-control-regex
const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]+/g

/**
 * A file name as typed, made safe: no path parts or characters Windows refuses, at most 120
 * characters, and the extension of the stored file ("Hotel März" → "Hotel März.pdf")
 */
export function receiptFileName(typed: string, extension: 'pdf' | 'xml'): string {
  const base = typed
    .replace(/\.(pdf|xml|jpe?g|png|heic|heif)$/i, '')
    .replace(ILLEGAL, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 120)
    .trim()
  return `${base || 'Beleg'}.${extension}`
}

/** "2026-11-03 Hotel Beispiel Kreditkartenbeleg": date, supplier and category */
export function suggestReceiptName(input: {
  receiptDate: string | null
  supplierName: string
  categoryLabel: string
  reference?: string
}): string {
  return [input.receiptDate ?? '', input.supplierName, input.reference ?? '', input.categoryLabel]
    .map((part) => part.replace(ILLEGAL, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
}
