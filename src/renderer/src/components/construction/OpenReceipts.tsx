import { Button } from '@/components/ui/button'
import { trpcReact } from '@/lib/trpc'
import { matchingReceipts, type ProjectData } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import type { OpenEntry } from './editing'
import { euros, shortDay } from './labels'

/** Belege from this project's Auftragnehmer that no cost line has yet; nothing without any */
export function OpenReceipts({ data, onOpen }: { data: ProjectData; onOpen: OpenEntry }) {
  const receipts = trpcReact.construction.openReceipts.useQuery().data ?? []
  const matches = matchingReceipts(receipts, data)
  if (matches.length === 0) return null
  return (
    <section aria-labelledby="open-receipts" className="space-y-3">
      <div>
        <h2 id="open-receipts" className="text-lg font-semibold">
          {t('Belege von Beteiligten, noch nicht eingetragen')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('Der Aussteller hat in diesem Projekt einen Auftrag. Prüfen und eintragen.')}
        </p>
      </div>
      <ul className="divide-y rounded-xl border">
        {matches.map(({ receipt, cost }) => (
          <li
            key={receipt.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-[15px]"
          >
            <span className="min-w-0 flex-1">
              <span className="font-medium">{receipt.supplier}</span>
              <span className="ml-3 text-sm text-muted-foreground">
                {[receipt.reference, receipt.day && shortDay(receipt.day)]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </span>
            {receipt.grossCents !== null && (
              <span className="text-sm tabular-nums text-muted-foreground">
                {t('{{amount}} brutto', { amount: euros(receipt.grossCents) })}
              </span>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onOpen({ type: 'invoice', entry: null, costId: cost.id, receiptId: receipt.id })
              }
            >
              {t('Bei „{{name}}“ eintragen', { name: cost.name })}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
