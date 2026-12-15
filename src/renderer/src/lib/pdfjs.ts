// pdf.js is loaded lazily on first use. The worker runs on the main thread
// (pdfjsWorker global): the documents are a few pages, and it avoids module
// workers from file:// and CSP worker-src issues in the packaged app.
let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null
export function loadPdfjs() {
  pdfjsPromise ??= (async () => {
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs')
    ;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker
    return import('pdfjs-dist')
  })()
  return pdfjsPromise
}
