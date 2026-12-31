import { cn } from '@/lib/utils'
import type { CalendarEntry, EntryKind } from './gridWeeks'

const COLORS: Record<EntryKind, string> = {
  event: 'bg-[#0f4a96] dark:bg-[#9dc8f7]',
  agency: 'bg-teal-600 dark:bg-teal-400',
  appointment: 'bg-sky-500',
  followUp: 'bg-amber-500',
  subscribed: 'bg-violet-500',
  task: 'bg-[#338ced]',
  milestone: 'rotate-45 rounded-none bg-foreground',
  todo: 'border-[1.5px] border-foreground/70 bg-transparent'
}

/** The small sign before an entry: a square, a diamond for a milestone, an empty box for a to-do */
export function EntryMark({ kind, color }: Pick<CalendarEntry, 'kind' | 'color'>) {
  return (
    <span
      aria-hidden
      className={cn('h-2 w-2 shrink-0 rounded-[2px]', COLORS[kind])}
      style={color ? { backgroundColor: color } : undefined}
    />
  )
}
