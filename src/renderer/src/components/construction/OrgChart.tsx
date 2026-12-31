import { Building2, Mail, Phone, Plus, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Party } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { BAD_TEXT } from './labels'

/** What a place answers for: its share of schedule, costs and to-dos */
export type Duty = { text: string; bad?: boolean }

type ChartProps = {
  parties: Party[]
  duties?: (party: Party) => Duty[]
  onOpen: (party: Party) => void
  onAdd: (parentId: number) => void
}

/**
 * Branchenprofil (clone), construction edition: who answers to whom, top down. Places without
 * anyone below them stand in a column under theirs (the trades below the Bauleitung), so a site
 * with ten trades stays on one screen.
 */
export function OrgChart(props: ChartProps) {
  const ids = new Set(props.parties.map((party) => party.id))
  // A place whose superior is missing (deleted on another computer) stands at the top
  const top = props.parties.filter((party) => party.parentId === null || !ids.has(party.parentId))
  return (
    <div className="overflow-x-auto pb-4">
      <ul className="mx-auto flex w-max items-start gap-10 px-1">
        {top.map((party) => (
          <li key={party.id}>
            <Branch party={party} {...props} />
          </li>
        ))}
      </ul>
    </div>
  )
}

const LINE = 'absolute bg-foreground/25'

function Branch({ party, ...props }: ChartProps & { party: Party }) {
  const below = props.parties.filter((other) => other.parentId === party.id)
  const isLeaf = (other: Party): boolean =>
    !props.parties.some((third) => third.parentId === other.id)
  const column = below.length > 1 && below.every(isLeaf)

  return (
    <div className="flex flex-col items-center">
      <Place party={party} {...props} />
      {below.length > 0 && column && (
        <ul className="ml-10 mt-3 flex flex-col gap-3">
          {below.map((other, index) => (
            <li key={other.id} className="relative">
              <span
                aria-hidden
                className={cn(
                  LINE,
                  '-left-5 -top-3 w-px',
                  index === below.length - 1 ? 'h-13' : 'bottom-0'
                )}
              />
              <span aria-hidden className={cn(LINE, '-left-5 top-10 h-px w-5')} />
              <Place party={other} {...props} />
            </li>
          ))}
        </ul>
      )}
      {below.length > 0 && !column && (
        <>
          <span aria-hidden className="h-5 w-px bg-foreground/25" />
          <ul className="flex items-start">
            {below.map((other, index) => (
              <li key={other.id} className="relative px-4 pt-5">
                {below.length > 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      LINE,
                      'top-0 h-px',
                      index === 0 ? 'left-1/2' : 'left-0',
                      index === below.length - 1 ? 'right-1/2' : 'right-0'
                    )}
                  />
                )}
                <span aria-hidden className={cn(LINE, 'left-1/2 top-0 h-5 w-px')} />
                <Branch party={other} {...props} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Place({ party, duties, onOpen, onAdd }: Omit<ChartProps, 'parties'> & { party: Party }) {
  const lines = duties?.(party) ?? []
  const phone = party.phone || party.companyPhone
  const email = party.email || party.companyEmail
  return (
    <div className="group relative w-56 rounded-lg border bg-card">
      <button
        type="button"
        onClick={() => onOpen(party)}
        className="block w-full rounded-lg px-4 py-3 pr-10 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {party.role && (
          <span className="block text-[13px] leading-5 text-muted-foreground">{party.role}</span>
        )}
        <span className="block break-words text-[15px] font-medium leading-5">{party.name}</span>
        {party.companyName && party.companyName !== party.name && (
          <Contact icon={Building2}>{party.companyName}</Contact>
        )}
        {phone && <Contact icon={Phone}>{phone}</Contact>}
        {email && <Contact icon={Mail}>{email}</Contact>}
        {lines.length > 0 && (
          <span className="mt-2 block space-y-0.5 border-t pt-2 text-[13px] leading-5">
            {lines.map((line) => (
              <span
                key={line.text}
                className={cn('flex items-center gap-1.5 tabular-nums', line.bad && BAD_TEXT)}
              >
                {line.bad && <TriangleAlert aria-hidden className="h-3.5 w-3.5 shrink-0" />}
                {line.text}
              </span>
            ))}
          </span>
        )}
      </button>
      <Button
        size="icon"
        variant="ghost"
        className="absolute right-1.5 top-1.5 h-7 w-7 text-muted-foreground"
        aria-label={t('Stelle unter {{name}} hinzufügen', { name: party.name })}
        title={t('Stelle darunter hinzufügen')}
        onClick={() => onAdd(party.id)}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  )
}

function Contact({ icon: Icon, children }: { icon: typeof Phone; children: string }) {
  return (
    <span className="mt-1 flex items-center gap-1.5 text-[13px] leading-5 text-muted-foreground">
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  )
}
