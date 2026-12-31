import { useId, useState } from 'react'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { trpcReact } from '@/lib/trpc'
import { subtree, type Party, type PartyInput } from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import { EntryDialog, TextField } from './EntryDialog'
import { useAfterChange } from './useAfterChange'
import { COMPANY_ROLES, PROJECT_ROLES } from './labels'

/** Branchenprofil (clone), construction edition: one place in an organisation chart */
export function PartyDialog({
  projectId,
  parties,
  party,
  parentId = null,
  onClose,
  children
}: {
  /** null: the own company */
  projectId: number | null
  parties: Party[]
  party: Party | null
  /** The place a new one goes below */
  parentId?: number | null
  onClose: () => void
  children?: React.ReactNode
}) {
  const [form, setForm] = useState<PartyInput>({
    id: party?.id ?? null,
    projectId,
    parentId: party ? party.parentId : parentId,
    name: party?.name ?? '',
    role: party?.role ?? '',
    companyId: party?.companyId ?? null,
    phone: party?.phone ?? '',
    email: party?.email ?? ''
  })
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()
  const companies = trpcReact.company.getListItems.useQuery()
  const after = useAfterChange(onClose)
  const save = trpcReact.construction.saveParty.useMutation(after)
  const remove = trpcReact.construction.deleteParty.useMutation(after)
  const below = party ? subtree(parties, party.id) : new Set<number>()

  return (
    <EntryDialog
      title={party ? party.name : t('Neue Stelle')}
      description={t('Eine Person oder Firma im Organigramm.')}
      problem={problem}
      saving={save.isPending || remove.isPending}
      onSave={() => {
        if (!form.name.trim()) return setProblem(t('Bitte einen Namen eintragen.'))
        setProblem(null)
        save.mutate(form)
      }}
      onClose={onClose}
      onDelete={party ? () => remove.mutate(party.id) : undefined}
      deleteQuestion={t('„{{name}}“ aus dem Organigramm löschen?', { name: party?.name ?? '' })}
    >
      <TextField
        label={t('Person oder Firma')}
        value={form.name}
        autoFocus
        onChange={(name) => setForm({ ...form, name })}
      />
      <TextField
        label={t('Aufgabe')}
        value={form.role}
        placeholder={t('z. B. Bauleitung')}
        suggestions={projectId === null ? COMPANY_ROLES : PROJECT_ROLES}
        onChange={(role) => setForm({ ...form, role })}
      />
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-parent`}>{t('Untersteht')}</Label>
        <SearchableSelect
          id={`${id}-parent`}
          value={form.parentId}
          onChange={(value) => setForm({ ...form, parentId: value })}
          options={parties
            .filter((other) => !below.has(other.id))
            .map((other) => ({ value: other.id, label: other.name, hint: other.role }))}
          placeholder={t('Niemandem, steht oben')}
          noneLabel={t('Niemandem, steht oben')}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-company`}>{t('Firma aus den Kontakten (optional)')}</Label>
        <SearchableSelect
          id={`${id}-company`}
          value={form.companyId}
          onChange={(value) => setForm({ ...form, companyId: value })}
          options={(companies.data ?? []).map((company) => ({
            value: company.id,
            label: company.name
          }))}
          noneLabel={t('Keine')}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={t('Telefon')}
          type="tel"
          value={form.phone}
          onChange={(phone) => setForm({ ...form, phone })}
        />
        <TextField
          label={t('E-Mail')}
          value={form.email}
          onChange={(email) => setForm({ ...form, email })}
        />
      </div>
      {children}
    </EntryDialog>
  )
}
