import { cn } from '@/lib/utils'
import { useUnitColor } from './unitColor'

/** The unit's colour as a small dot, before its name */
export function UnitDot({ venueId, className }: { venueId: number | null; className?: string }) {
  const colorOf = useUnitColor()
  return (
    <span
      aria-hidden
      className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: colorOf(venueId) }}
    />
  )
}

/** The unit's name with its colour dot */
export function UnitName({
  venueId,
  name,
  className
}: {
  venueId: number | null
  name: string
  className?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <UnitDot venueId={venueId} />
      {name}
    </span>
  )
}
