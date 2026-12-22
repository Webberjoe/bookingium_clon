// Branchenprofil (clone), rental edition: a blocked period (Sperrzeit) as it is typed

export type BlockForm = {
  id?: number
  venueId: number | null
  from: string
  until: string
  reason: string
}

export const EMPTY_BLOCK: BlockForm = { venueId: null, from: '', until: '', reason: '' }
