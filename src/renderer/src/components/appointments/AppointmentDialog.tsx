import { useState } from 'react'
import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { confirmAction } from '@/lib/confirm'
import { localIsoDate } from '@/lib/followUps'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { RecordPicker } from '@/components/mail/RecordPicker'
import {
  useRecordChoices,
  type RecordChoice,
  type RecordType
} from '@/components/mail/recordChoices'
import { defaultReminder, reminderAfterSwitch, reminderOptions } from './appointmentDays'
import { appointmentTimesError, reminderLabel } from '../../../../main/calendar/appointments'
import type { AppointmentDto } from '../../../../main/api/schemas/appointment.schema'
import type { Invitation } from '../../../../main/calendar/invitation'
import { t } from '../../../../main/i18n/translate'

/** The Select's value for "no reminder"; Radix refuses an empty value */
const NO_REMINDER = 'none'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this appointment; without it the dialog creates one */
  appointment?: AppointmentDto
  /** The day (YYYY-MM-DD) a new appointment is on; today without it */
  initialDate?: string
  /**
   * An invitation from a mail: the form opens with its times, title, place and notes. With
   * `appointment` (the one taken over before) saving updates that one, without it creates one.
   */
  invitation?: Invitation
}

/** #71: create or edit an own appointment (Termin) */
export function AppointmentDialog({
  open,
  onOpenChange,
  appointment,
  initialDate,
  invitation
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {/* Mounted per opening, so the form starts fresh each time */}
        <AppointmentForm
          appointment={appointment}
          initialDate={initialDate}
          invitation={invitation}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function AppointmentForm({
  appointment,
  initialDate,
  invitation,
  onDone
}: Pick<Props, 'appointment' | 'initialDate' | 'invitation'> & { onDone: () => void }) {
  const day = initialDate ?? localIsoDate()
  // An invitation brings what it says; reminder and record stay the appointment's own
  const filled = invitation ?? appointment
  const [title, setTitle] = useState(filled?.title ?? '')
  const [allDay, setAllDay] = useState(filled ? filled.startTime === null : false)
  const [startDate, setStartDate] = useState(filled?.startDate ?? day)
  const [startTime, setStartTime] = useState(filled?.startTime ?? '10:00')
  const [endDate, setEndDate] = useState(filled?.endDate ?? day)
  const [endTime, setEndTime] = useState(filled?.endTime ?? '11:00')
  const [place, setPlace] = useState(filled?.place ?? '')
  const [notes, setNotes] = useState(filled?.notes ?? '')
  const [reminder, setReminder] = useState<number | null>(
    appointment ? appointment.reminderMinutes : defaultReminder(filled?.startTime === null)
  )
  const [link, setLink] = useState(Boolean(appointment?.record))
  const [linkType, setLinkType] = useState<RecordType>(appointment?.record?.type ?? 'event')
  const [linkChoice, setLinkChoice] = useState<RecordChoice | null>(
    appointment?.record ? { id: appointment.record.id, label: appointment.record.name } : null
  )
  const [blocksBand, setBlocksBand] = useState(appointment?.blocksBand ?? false)
  // A series from an invitation: the later occurrences become appointments of their own
  const laterOccurrences = (invitation?.occurrences ?? []).filter(
    (occurrence) => occurrence.startDate !== invitation?.startDate
  )
  const [wholeSeries, setWholeSeries] = useState(laterOccurrences.length > 0)
  const [savingSeries, setSavingSeries] = useState(false)
  const [search, setSearch] = useState('')
  const choices = useRecordChoices(linkType, search, link)
  const settings = trpcReact.settings.get.useQuery()

  const utils = trpcReact.useUtils()
  const onSuccess = (message: string) => {
    void utils.appointment.invalidate()
    toast.success(message)
    onDone()
  }
  const onError = (error: { message: string }) =>
    toast.error(t('Termin konnte nicht gespeichert werden'), { description: error.message })

  const create = trpcReact.appointment.create.useMutation({
    onSuccess: () => onSuccess(t('Termin angelegt')),
    onError
  })
  const update = trpcReact.appointment.update.useMutation({
    onSuccess: () => onSuccess(t('Termin gespeichert')),
    onError
  })
  // The series is saved in one go: these say nothing per appointment and do not close the form
  const createQuiet = trpcReact.appointment.create.useMutation()
  const updateQuiet = trpcReact.appointment.update.useMutation()
  const remove = trpcReact.appointment.delete.useMutation({
    onSuccess: () => onSuccess(t('Termin gelöscht')),
    onError
  })

  const times = {
    startDate,
    startTime: allDay ? null : startTime,
    endDate,
    endTime: allDay ? null : endTime
  }
  const datesSet = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)
  const timesSet = allDay || (/^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime))
  const timesError = datesSet && timesSet ? appointmentTimesError(times) : null
  const saving = create.isLoading || update.isLoading || remove.isLoading || savingSeries
  const valid =
    title.trim() !== '' && datesSet && timesSet && !timesError && (!link || linkChoice !== null)
  const options = reminderOptions(allDay)
  // A reminder set elsewhere stays choosable
  const offered =
    reminder === null || options.some((option) => option.minutes === reminder)
      ? options
      : [...options, { minutes: reminder, label: reminderLabel(reminder, allDay) }]

  const changeStartDate = (value: string) => {
    // The end moves along, so a one-day appointment stays on one day
    if (endDate === startDate || endDate < value) setEndDate(value)
    setStartDate(value)
  }
  const changeAllDay = (value: boolean) => {
    setAllDay(value)
    setReminder(reminderAfterSwitch(reminder, value))
  }

  const submit = () => {
    if (!valid || saving) return
    const fields = {
      title,
      ...times,
      place,
      notes,
      reminderMinutes: reminder,
      record: link && linkChoice ? { type: linkType, id: linkChoice.id } : null,
      blocksBand: link && linkType === 'band' && blocksBand
    }
    if (wholeSeries && laterOccurrences.length > 0) {
      void saveSeries(fields)
      return
    }
    if (appointment) update.mutate({ id: appointment.id, ...fields })
    else create.mutate({ ...fields, icalUid: invitation?.uid ?? undefined })
  }

  /**
   * The first appointment as the form says, then one per later occurrence with the same title,
   * place, notes and link. Each gets the invitation's UID plus its day, so taking the series
   * over again skips the ones already there.
   */
  const saveSeries = async (fields: Parameters<typeof create.mutate>[0]) => {
    setSavingSeries(true)
    let added = 0
    try {
      if (appointment) await updateQuiet.mutateAsync({ id: appointment.id, ...fields })
      else await createQuiet.mutateAsync({ ...fields, icalUid: invitation?.uid ?? undefined })
      for (const occurrence of laterOccurrences) {
        try {
          await createQuiet.mutateAsync({
            ...fields,
            ...(allDay ? { ...occurrence, startTime: null, endTime: null } : occurrence),
            icalUid: invitation?.uid ? `${invitation.uid}#${occurrence.startDate}` : undefined
          })
          added += 1
        } catch {
          // Already taken over before: that day stays as it is
        }
      }
      void utils.appointment.invalidate()
      toast.success(t('Serie übernommen: {{count}} Termine', { count: added + 1 }))
      onDone()
    } catch (error) {
      onError(error as { message: string })
    } finally {
      setSavingSeries(false)
    }
  }

  const handleDelete = async () => {
    if (!appointment) return
    if (
      await confirmAction({
        title: t('Termin löschen?'),
        description: t('„{{title}}“ wird aus dem Kalender entfernt.', { title: appointment.title }),
        confirmLabel: t('Löschen'),
        destructive: true
      })
    ) {
      remove.mutate(appointment.id)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {invitation
            ? appointment
              ? t('Termin aus der Einladung aktualisieren')
              : t('Einladung als Termin übernehmen')
            : appointment
              ? t('Termin bearbeiten')
              : t('Neuer Termin')}
        </DialogTitle>
        <DialogDescription>
          {invitation
            ? appointment
              ? t(
                  'Diese Einladung ist schon als Termin im Kalender. Speichern übernimmt, was die Einladung jetzt sagt.'
                )
              : t('Aus der Einladung vorausgefüllt – bitte prüfen.')
            : t('Ein eigener Termin im Kalender, zum Beispiel eine Besprechung oder ein Anruf.')}
        </DialogDescription>
      </DialogHeader>
      {invitation && invitation.hints.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {invitation.hints.map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>
      )}
      {laterOccurrences.length > 0 && (
        <div className="mt-3 flex items-start gap-2">
          <Switch id="appointment-series" checked={wholeSeries} onCheckedChange={setWholeSeries} />
          <Label htmlFor="appointment-series" className="leading-snug">
            {t('Alle {{count}} Termine der Serie im nächsten Jahr übernehmen', {
              count: laterOccurrences.length + 1
            })}
          </Label>
        </div>
      )}

      <div className="my-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="appointment-title">{t('Titel')}</Label>
          <Input
            id="appointment-title"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('z. B. Telefonat mit dem Veranstalter')}
            maxLength={200}
          />
        </div>

        <div className="flex items-center gap-2">
          <Switch id="appointment-all-day" checked={allDay} onCheckedChange={changeAllDay} />
          <Label htmlFor="appointment-all-day">{t('Ganztägig')}</Label>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="appointment-start-date" className="w-14">
              {t('Beginn')}
            </Label>
            <Input
              id="appointment-start-date"
              type="date"
              value={startDate}
              onChange={(event) => changeStartDate(event.target.value)}
              className="w-44"
            />
            {!allDay && (
              <Input
                aria-label={t('Uhrzeit Beginn')}
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="w-28"
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="appointment-end-date" className="w-14">
              {t('Ende')}
            </Label>
            <Input
              id="appointment-end-date"
              type="date"
              value={endDate}
              min={startDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="w-44"
            />
            {!allDay && (
              <Input
                aria-label={t('Uhrzeit Ende')}
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="w-28"
              />
            )}
          </div>
        </div>
        {timesError && <p className="text-sm text-destructive">{timesError}</p>}

        <div className="space-y-2">
          <Label htmlFor="appointment-place">{t('Ort')}</Label>
          <Input
            id="appointment-place"
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            placeholder={t('Adresse, Raum oder Link')}
            maxLength={500}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="appointment-reminder">{t('Erinnerung')}</Label>
          <Select
            value={reminder === null ? NO_REMINDER : String(reminder)}
            onValueChange={(value) => setReminder(value === NO_REMINDER ? null : Number(value))}
          >
            <SelectTrigger id="appointment-reminder" className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_REMINDER}>{t('Keine')}</SelectItem>
              {offered.map((option) => (
                <SelectItem key={option.minutes} value={String(option.minutes)}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {reminder !== null && settings.data && !settings.data.reminderNotifications && (
            <p className="text-xs text-muted-foreground">
              {t('Erinnerungen sind unter Einstellungen → Benachrichtigungen ausgeschaltet.')}
            </p>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Switch
              id="appointment-link"
              checked={link}
              onCheckedChange={(value) => {
                setLink(value)
                if (!value) setLinkChoice(null)
              }}
            />
            <Label htmlFor="appointment-link">{t('Zu einem Datensatz')}</Label>
          </div>
          {link && (
            <div className="space-y-3 pl-6">
              <RecordPicker
                idPrefix="appointment-record"
                typeLabel={t('Datensatz')}
                type={linkType}
                onTypeChange={(next) => {
                  setLinkType(next)
                  setLinkChoice(null)
                }}
                search={search}
                onSearchChange={setSearch}
                choices={choices}
                selected={linkChoice}
                onChoose={setLinkChoice}
              />
              {linkType === 'band' && (
                <div className="flex items-start gap-2">
                  <Switch
                    id="appointment-blocks-band"
                    checked={blocksBand}
                    onCheckedChange={setBlocksBand}
                  />
                  <div className="space-y-0.5">
                    <Label htmlFor="appointment-blocks-band">
                      {t('Band ist an diesen Tagen nicht verfügbar')}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        'Sperrtermin: Wer an einem dieser Tage ein Event für die Band anlegt, bekommt eine Warnung.'
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="appointment-notes">{t('Notizen')}</Label>
          <Textarea
            id="appointment-notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            onKeyDown={(event) => {
              // Ctrl+Enter saves; Enter alone makes a new line
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                submit()
              }
            }}
          />
        </div>
      </div>

      <DialogFooter className="gap-2 sm:justify-between">
        {appointment ? (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => void handleDelete()}
            disabled={saving}
          >
            {t('Löschen')}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t('Abbrechen')}
          </Button>
          <Button type="submit" disabled={!valid || saving}>
            {t('Speichern')}
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
