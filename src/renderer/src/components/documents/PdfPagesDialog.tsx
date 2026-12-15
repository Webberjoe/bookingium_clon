import { useEffect, useMemo, useState } from 'react'
import { RotateCw, Trash2, Undo2 } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { LoadingRow } from '@/components/load-states'
import { loadPdfjs } from '@/lib/pdfjs'
import type { DocumentDto, EventDocumentDto } from '../../../../main/api/schemas/document.schema'
import { shownName } from './documentSort'
import { pageEdits, startPages, turned, type EditorPage } from './pdfTools'
import { t } from '../../../../main/i18n/translate'

const THUMB_WIDTH = 150

/** Small pictures of every page, as data URLs */
function useThumbnails(data: Uint8Array | undefined): { images: string[]; error: string | null } {
  const [images, setImages] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!data) return
    let cancelled = false
    void (async () => {
      try {
        const pdfjs = await loadPdfjs()
        const doc = await pdfjs.getDocument({ data: data.slice(), isEvalSupported: false }).promise
        const next: string[] = []
        for (let i = 1; i <= doc.numPages && !cancelled; i++) {
          const page = await doc.getPage(i)
          const base = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: (THUMB_WIDTH * 2) / base.width })
          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('Canvas nicht verfügbar')
          await page.render({ canvasContext: ctx, viewport }).promise
          next.push(canvas.toDataURL('image/png'))
        }
        void doc.destroy()
        if (!cancelled) setImages(next)
      } catch (renderError) {
        if (!cancelled)
          setError(renderError instanceof Error ? renderError.message : String(renderError))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [data])
  return { images, error }
}

/** "Seiten bearbeiten": turn pages of a PDF document or take them out */
export function PdfPagesDialog({
  document,
  onClose,
  onSaved
}: {
  document: DocumentDto | EventDocumentDto
  onClose: () => void
  onSaved: () => void
}) {
  const bytes = trpcReact.document.pdfBytes.useQuery(document.id, { cacheTime: 0 })
  const data = useMemo(
    () => (bytes.data ? Uint8Array.from(atob(bytes.data), (c) => c.charCodeAt(0)) : undefined),
    [bytes.data]
  )
  const { images, error } = useThumbnails(data)
  // null until the first change: every page as it is
  const [changed, setPages] = useState<EditorPage[] | null>(null)
  const pages = changed ?? startPages(images.length)

  const save = trpcReact.document.editPdfPages.useMutation({
    onSuccess: () => {
      toast.success(t('Seiten gespeichert. Die alte Datei liegt im Papierkorb.'))
      onSaved()
      onClose()
    },
    onError: (saveError) =>
      toast.error(t('Die Seiten konnten nicht gespeichert werden'), {
        description: saveError.message
      })
  })

  const edits = pageEdits(pages)
  const change = (at: number, next: EditorPage) =>
    setPages(pages.map((page, i) => (i === at ? next : page)))
  const failed = bytes.error?.message ?? error

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col">
        <DialogHeader>
          <DialogTitle>
            {t('Seiten von „{{name}}“ bearbeiten', { name: shownName(document) })}
          </DialogTitle>
          <DialogDescription>
            {t(
              'Seiten drehen oder herausnehmen. Beim Speichern kommt die alte Datei in den Papierkorb.'
            )}
          </DialogDescription>
        </DialogHeader>

        {failed ? (
          <p className="text-sm text-destructive">{failed}</p>
        ) : pages.length === 0 ? (
          <LoadingRow>{t('Seiten werden geladen…')}</LoadingRow>
        ) : (
          <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4 overflow-y-auto p-1">
            {pages.map((page, i) => (
              <li key={page.index} className="flex flex-col items-center gap-2">
                <div
                  className={cn(
                    'flex h-[200px] w-[170px] items-center justify-center rounded border bg-muted/40',
                    page.removed && 'opacity-30'
                  )}
                >
                  <img
                    src={images[page.index]}
                    alt={t('Seite {{n}}', { n: page.index + 1 })}
                    className="max-h-[180px] max-w-[150px] bg-white shadow transition-transform"
                    style={{ transform: `rotate(${page.rotate}deg)` }}
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="mr-1 text-xs text-muted-foreground">
                    {t('Seite {{n}}', { n: page.index + 1 })}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    title={t('Drehen')}
                    aria-label={t('Seite {{n}} drehen', { n: page.index + 1 })}
                    disabled={page.removed}
                    onClick={() => change(i, turned(page))}
                  >
                    <RotateCw className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    title={page.removed ? t('Behalten') : t('Herausnehmen')}
                    aria-label={
                      page.removed
                        ? t('Seite {{n}} behalten', { n: page.index + 1 })
                        : t('Seite {{n}} herausnehmen', { n: page.index + 1 })
                    }
                    className={page.removed ? undefined : 'hover:text-destructive'}
                    onClick={() => change(i, { ...page, removed: !page.removed })}
                  >
                    {page.removed ? <Undo2 className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          {pages.length > 0 && pages.every((page) => page.removed) && (
            <p className="mr-auto self-center text-sm text-destructive">
              {t('Mindestens eine Seite muss bleiben.')}
            </p>
          )}
          <Button variant="outline" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button
            disabled={!edits || edits.length === 0 || save.isPending}
            onClick={() => edits && save.mutate({ id: document.id, pages: edits })}
          >
            {save.isPending ? t('Wird gespeichert…') : t('Speichern')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
