// Branchenprofil (clone), construction edition: which entry's window is open on a project page.
// One place for all kinds, so any part can open what it is linked to.
import type {
  BuildInvoice,
  Cost,
  Note,
  NoteInput,
  Party,
  Task
} from '../../../../main/construction/project'

export type Editing =
  | { type: 'party'; entry: Party | null; parentId?: number }
  | { type: 'task'; entry: Task | null }
  | { type: 'cost'; entry: Cost | null }
  /** Belongs to a cost line and returns to its window */
  | { type: 'invoice'; entry: BuildInvoice | null; costId: number; receiptId?: number }
  | {
      type: 'note'
      entry: Note | null
      preset?: Partial<Pick<NoteInput, 'taskId' | 'costId' | 'partyId' | 'todo'>>
    }

export type OpenEntry = (editing: Editing) => void
