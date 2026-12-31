import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** What belongs to the entry of a window: cost lines of a Vorgang, invoices of a cost line */
export function LinkedEntries({
  title,
  entries,
  empty,
  add
}: {
  title: string
  entries: ReadonlyArray<{ id: number; name: string; detail: string; onOpen: () => void }>
  /** Without it, nothing is shown while there is no entry */
  empty?: string
  add?: { label: string; onAdd: () => void }
}) {
  if (entries.length === 0 && empty === undefined) return null
  return (
    <section aria-label={title} className="border-t pt-4">
      <div className="flex min-h-8 items-center justify-between">
        <h3 className="text-sm font-medium">{title}</h3>
        {add && (
          <Button type="button" size="sm" variant="ghost" className="gap-1.5" onClick={add.onAdd}>
            <Plus className="h-3.5 w-3.5" />
            {add.label}
          </Button>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {entries.map(({ id, name, detail, onOpen }) => (
            <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 text-sm">
              <button
                type="button"
                className="truncate rounded-sm text-left underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={onOpen}
              >
                {name}
              </button>
              <span className="tabular-nums text-muted-foreground">{detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
