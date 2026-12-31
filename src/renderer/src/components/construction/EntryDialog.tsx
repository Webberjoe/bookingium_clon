import { useId } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { confirmDelete } from '@/lib/confirm'
import { t } from '../../../../main/i18n/translate'

/** Branchenprofil (clone), construction edition: the window an entry is written and changed in */
export function EntryDialog({
  title,
  description,
  problem,
  saving,
  onSave,
  onClose,
  onDelete,
  deleteQuestion = '',
  saveLabel = t('Speichern'),
  children
}: {
  title: string
  description: string
  problem: string | null
  saving: boolean
  onSave: () => void
  onClose: () => void
  /** Only for a stored entry */
  onDelete?: () => void
  deleteQuestion?: string
  saveLabel?: string
  children: React.ReactNode
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            onSave()
          }}
        >
          {children}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <DialogFooter>
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                disabled={saving}
                onClick={() => void confirmDelete(deleteQuestion).then((ok) => ok && onDelete())}
              >
                {t('Löschen')}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('Abbrechen')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saveLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** A labelled text field, with words to pick from while typing when there are any */
export function TextField({
  label,
  suggestions,
  hint,
  onChange,
  ...input
}: {
  label: string
  suggestions?: readonly string[]
  hint?: string
  onChange: (value: string) => void
} & Omit<React.ComponentProps<typeof Input>, 'onChange'>) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...input}
        id={id}
        list={suggestions && `${id}-list`}
        aria-describedby={hint && `${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
      {suggestions && (
        <datalist id={`${id}-list`}>
          {suggestions.map((word) => (
            <option key={word} value={word} />
          ))}
        </datalist>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

export function Check({
  label,
  checked,
  onChange
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="h-4 w-4 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  )
}
