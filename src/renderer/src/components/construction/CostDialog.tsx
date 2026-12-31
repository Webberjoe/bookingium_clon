import { useId, useState } from 'react'
import { centsOf } from '@/components/rental/bookingForm'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { trpcReact } from '@/lib/trpc'
import {
  COST_GROUPS,
  type Cost,
  type CostGroup,
  type Party
} from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { signedCents, typedAmount as typed } from './amounts'
import { Check, EntryDialog, TextField } from './EntryDialog'
import { useAfterChange } from './useAfterChange'
import { COST_GROUP_LABELS } from './labels'

/** Branchenprofil (clone), construction edition: one line of the Kostenverfolgung */
export function CostDialog({
  projectId,
  parties,
  phases,
  cost,
  onClose,
  children
}: {
  projectId: number
  parties: Party[]
  /** The Bauphasen of the schedule */
  phases: string[]
  cost: Cost | null
  onClose: () => void
  children?: React.ReactNode
}) {
  const [costGroup, setCostGroup] = useState<CostGroup>(cost?.costGroup ?? 300)
  const [name, setName] = useState(cost?.name ?? '')
  const [partyId, setPartyId] = useState(cost?.partyId ?? null)
  const [phase, setPhase] = useState(cost?.phase ?? '')
  const [settled, setSettled] = useState(cost?.settled ?? false)
  const [amounts, setAmounts] = useState({
    budget: typed(cost?.budgetCents ?? null),
    contract: cost?.contractCents === 0 ? '0' : typed(cost?.contractCents ?? null),
    change: typed(cost?.changeCents ?? null),
    billed: typed(cost?.billedCents ?? null)
  })
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()
  const after = useAfterChange(onClose)
  const save = trpcReact.construction.saveCost.useMutation(after)
  const remove = trpcReact.construction.deleteCost.useMutation(after)

  const submit = (): void => {
    if (!name.trim()) return setProblem(t('Bitte eine Bezeichnung eintragen.'))
    const budget = centsOf(amounts.budget)
    const contract = centsOf(amounts.contract)
    const billed = centsOf(amounts.billed)
    const change = signedCents(amounts.change)
    if (
      budget === undefined ||
      contract === undefined ||
      billed === undefined ||
      change === undefined
    ) {
      return setProblem(t('Beträge bitte in Euro, z. B. 12.500 oder 12.500,50.'))
    }
    setProblem(null)
    save.mutate({
      id: cost?.id ?? null,
      projectId,
      costGroup,
      name,
      phase,
      budgetCents: budget ?? 0,
      contractCents: contract,
      changeCents: change ?? 0,
      billedCents: billed ?? 0,
      settled,
      partyId
    })
  }
  const amount = (key: keyof typeof amounts, label: string, hint?: string): React.ReactNode => (
    <TextField
      label={label}
      hint={hint}
      inputMode="decimal"
      className="tabular-nums"
      value={amounts[key]}
      onChange={(value) => setAmounts({ ...amounts, [key]: value })}
    />
  )

  return (
    <EntryDialog
      title={cost ? cost.name : t('Neue Kostenposition')}
      description={t('Alle Beträge netto in Euro.')}
      problem={problem}
      saving={save.isPending || remove.isPending}
      onSave={submit}
      onClose={onClose}
      onDelete={cost ? () => remove.mutate(cost.id) : undefined}
      deleteQuestion={t('Kostenposition „{{name}}“ löschen?', { name: cost?.name ?? '' })}
    >
      <TextField
        label={t('Gewerk oder Leistung')}
        value={name}
        autoFocus
        placeholder={t('z. B. Dachdeckerarbeiten')}
        onChange={setName}
      />
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-group`}>{t('Kostengruppe nach DIN 276')}</Label>
        <SearchableSelect
          id={`${id}-group`}
          value={costGroup}
          onChange={(value) => value !== null && setCostGroup(value as CostGroup)}
          options={COST_GROUPS.map((group) => ({
            value: group,
            label: `${group} ${COST_GROUP_LABELS[group]}`
          }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {amount('budget', t('Budget'))}
        {amount('contract', t('Auftragssumme'), t('Leer lassen, solange nicht vergeben'))}
        {amount('change', t('Nachträge'), t('Minderungen mit Minus'))}
        {amount('billed', t('Abgerechnet'), t('Ohne die Rechnungen, die einzeln eingetragen sind'))}
      </div>
      <Check
        label={t('Schlussrechnung geprüft, es kommt nichts mehr')}
        checked={settled}
        onChange={setSettled}
      />
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-party`}>{t('Auftragnehmer')}</Label>
        <SearchableSelect
          id={`${id}-party`}
          value={partyId}
          onChange={setPartyId}
          options={parties.map((party) => ({
            value: party.id,
            label: party.name,
            hint: party.role
          }))}
          emptyText={t('Beteiligte legen Sie im Reiter „Organisation“ an.')}
          noneLabel={t('Keiner')}
        />
      </div>
      <TextField
        label={t('Bauphase')}
        value={phase}
        suggestions={phases}
        placeholder={t('z. B. Rohbau')}
        hint={t('Auftragnehmer und Bauphase verbinden die Kosten mit dem Terminplan.')}
        onChange={setPhase}
      />
      {children}
    </EntryDialog>
  )
}
