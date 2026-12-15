import { useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { DocumentDto, DocumentOwnerType } from '../../../../main/api/schemas/document.schema'
import { shownName } from './documentSort'
import { moved } from './pdfTools'
import { t } from '../../../../main/i18n/translate'

/**
 * "PDFs zusammenfügen": picked PDF documents of a record, in an order the user sets, become
 * one new document there. The originals stay.
 */
export function MergePdfsDialog({
  ownerType,
  ownerId,
  documents,
  onClose,
  onMerged
}: {
  ownerType: DocumentOwnerType
  ownerId: number
  /** the record's PDF documents */
  documents: DocumentDto[]
  onClose: () => void
  onMerged: () => void
}) {
  const [order, setOrder] = useState(documents)
  const [picked, setPicked] = useState<Set<number>>(() => new Set(documents.map((doc) => doc.id)))
  const [fileName, setFileName] = useState(t('Zusammengefasst'))

  const merge = trpcReact.document.mergePdfs.useMutation({
    onSuccess: (doc) => {
      toast.success(t('„{{name}}“ angelegt', { name: doc.fileName }))
      onMerged()
      onClose()
    },
    onError: (error) =>
      toast.error(t('Die PDFs konnten nicht zusammengefügt werden'), {
        description: error.message
      })
  })

  const ids = order.filter((doc) => picked.has(doc.id)).map((doc) => doc.id)
  const toggle = (id: number) =>
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-xl flex-col">
        <DialogHeader>
          <DialogTitle>{t('PDFs zusammenfügen')}</DialogTitle>
          <DialogDescription>
            {t(
              'Die gewählten PDFs werden in dieser Reihenfolge zu einem neuen Dokument. Die einzelnen Dateien bleiben.'
            )}
          </DialogDescription>
        </DialogHeader>

        <ul className="min-h-0 overflow-y-auto rounded border" aria-label={t('PDFs')}>
          {order.map((doc, i) => (
            <li
              key={doc.id}
              className="flex items-center gap-2 border-t px-3 py-1.5 first:border-t-0"
            >
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={picked.has(doc.id)}
                aria-label={t('{{name}} aufnehmen', { name: shownName(doc) })}
                onChange={() => toggle(doc.id)}
              />
              <span className="min-w-0 flex-1 truncate text-sm" title={doc.fileName}>
                {shownName(doc)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('{{name}} nach oben', { name: shownName(doc) })}
                disabled={i === 0}
                onClick={() => setOrder((current) => moved(current, i, -1))}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('{{name}} nach unten', { name: shownName(doc) })}
                disabled={i === order.length - 1}
                onClick={() => setOrder((current) => moved(current, i, 1))}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>

        <label className="flex flex-col gap-1 text-sm">
          {t('Name des neuen PDFs')}
          <Input value={fileName} onChange={(event) => setFileName(event.target.value)} />
        </label>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button
            disabled={ids.length < 2 || fileName.trim() === '' || merge.isPending}
            onClick={() =>
              merge.mutate({ ownerType, ownerId, documentIds: ids, fileName: fileName.trim() })
            }
          >
            {merge.isPending ? t('Wird zusammengefügt…') : t('Zusammenfügen')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
