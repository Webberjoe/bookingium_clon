import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { trpcReact } from '@/lib/trpc'
import { toast } from '@/lib/toast'
import { formatMoney, parseAmount } from '@/lib/invoiceLabels'
import {
  COMMISSION_CHANNELS,
  type RentalStayDetails,
  type RentalStayDto
} from '../../../../main/rental/stay'
import type { RegistrationGap } from '../../../../main/rental/registration'
import { t } from '../../../../main/i18n/translate'

type DetailsForm = {
  arrivalTime: string
  guestAddress: string
  travellers: string
  commission: string
  cancellationFee: string
}

const euros = (cents: number | null): string =>
  cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',')

const money = (cents: number): string => formatMoney(cents / 100, 'EUR')

/** '' = none; cents, or undefined when it is not an amount */
function cents(text: string): number | null | undefined {
  if (!text.trim()) return null
  const amount = parseAmount(text)
  return amount === null || amount < 0 ? undefined : Math.round(amount * 100)
}

/** What a stay still lacks for the Meldeschein, in one short line each */
function gapText(gap: RegistrationGap): string {
  switch (gap.kind) {
    case 'address':
      return t('Anschrift des Gastes fehlt')
    case 'persons':
      return t('{{listed}} von {{expected}} Reisenden eingetragen', gap)
    case 'birthDate':
      return t('Geburtsdatum fehlt bei {{name}}', gap)
    case 'nationality':
      return t('Staatsangehörigkeit fehlt bei {{name}}', gap)
    case 'document':
      return t('Ausweisnummer fehlt bei {{name}} (Pflicht in Österreich)', gap)
    case 'email':
      return t('E-Mail des Gastes fehlt (für die digitale Gästekarte)')
  }
}

/**
 * Branchenprofil (clone), rental edition: what is asked or settled around a stay - the arrival
 * time, the Meldeschein details, the channel's commission with the payout, and the
 * cancellation fee of a cancelled booking.
 */
export function StayDetails({
  stay,
  cancelled,
  grossPriceCents
}: {
  stay: RentalStayDto
  cancelled: boolean
  /** What the guest pays for the stay, null while the booking has no price */
  grossPriceCents: number | null
}) {
  const utils = trpcReact.useUtils()
  const gaps = trpcReact.rental.registrationGaps.useQuery(stay.dealMemoId, {
    enabled: stay.registeredAt === null
  })
  const [editing, setEditing] = useState<DetailsForm | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const save = trpcReact.rental.saveStayDetails.useMutation({
    onSuccess: () => {
      void utils.rental.invalidate()
      void utils.dashboard.openItems.invalidate()
      setEditing(null)
      toast.success(t('Angaben gespeichert'))
    },
    onError: (error) =>
      toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  })
  const withCommission = COMMISSION_CHANNELS.includes(stay.channel)

  const submit = (): void => {
    if (!editing) return
    const commissionCents = cents(editing.commission)
    const cancellationFeeCents = cents(editing.cancellationFee)
    if (commissionCents === undefined || cancellationFeeCents === undefined) {
      setProblem(t('Beträge bitte in Euro, z. B. 120,50.'))
      return
    }
    setProblem(null)
    const details: RentalStayDetails = {
      arrivalTime: editing.arrivalTime.trim(),
      guestAddress: editing.guestAddress.trim(),
      travellers: editing.travellers.trim(),
      commissionCents,
      cancellationFeeCents
    }
    save.mutate({ dealMemoId: stay.dealMemoId, details })
  }

  if (editing) {
    const text = (key: keyof DetailsForm, label: string, placeholder?: string) => (
      <div className="space-y-2">
        <Label htmlFor={`stay-${key}`}>{label}</Label>
        <Input
          id={`stay-${key}`}
          placeholder={placeholder}
          value={editing[key]}
          onChange={(event) => setEditing({ ...editing, [key]: event.target.value })}
        />
      </div>
    )
    return (
      <div className="space-y-4 rounded-lg border p-4">
        <div className="grid grid-cols-2 gap-3">
          {text('arrivalTime', t('Ankunftszeit'), t('z. B. ca. 18 Uhr'))}
          {withCommission && text('commission', t('Provision des Kanals (€)'))}
          {cancelled && text('cancellationFee', t('Stornogebühr (€, inkl. MwSt.)'))}
        </div>
        <div className="space-y-2">
          <Label htmlFor="stay-guestAddress">{t('Anschrift des Gastes')}</Label>
          <Textarea
            id="stay-guestAddress"
            rows={2}
            value={editing.guestAddress}
            onChange={(event) => setEditing({ ...editing, guestAddress: event.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="stay-travellers">{t('Reisende (für den Meldeschein)')}</Label>
          <Textarea
            id="stay-travellers"
            rows={4}
            placeholder={t(
              'Eine Person pro Zeile: Name, Geburtsdatum, Staatsangehörigkeit (in Österreich bei ausländischen Gästen noch die Ausweisnummer)'
            )}
            value={editing.travellers}
            onChange={(event) => setEditing({ ...editing, travellers: event.target.value })}
          />
        </div>
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <div className="flex gap-2">
          <Button size="sm" onClick={submit} disabled={save.isPending}>
            {t('Speichern')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(null)
              setProblem(null)
            }}
          >
            {t('Abbrechen')}
          </Button>
        </div>
      </div>
    )
  }

  const travellers = stay.travellers.split('\n').filter((line) => line.trim())
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-t pt-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{t('Ankunftszeit')}</dt>
        <dd>{stay.arrivalTime || <span className="text-muted-foreground">{t('offen')}</span>}</dd>
        <dt className="text-muted-foreground">{t('Meldeschein')}</dt>
        <dd>
          {travellers.length === 0 && !stay.guestAddress ? (
            <span className="text-muted-foreground">{t('noch keine Angaben')}</span>
          ) : (
            <div className="space-y-0.5">
              {stay.guestAddress && <div className="whitespace-pre-line">{stay.guestAddress}</div>}
              {travellers.map((line) => (
                <div key={line} className="text-muted-foreground">
                  {line}
                </div>
              ))}
            </div>
          )}
          {stay.registeredAt === null && gaps.data && gaps.data.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-amber-700 dark:text-amber-400">
              {gaps.data.map((gap) => (
                <li key={`${gap.kind}-${'name' in gap ? gap.name : ''}`}>{gapText(gap)}</li>
              ))}
            </ul>
          )}
        </dd>
        {withCommission && stay.commissionCents !== null && (
          <>
            <dt className="text-muted-foreground">{t('Provision')}</dt>
            <dd className="tabular-nums">
              {money(stay.commissionCents)}
              {grossPriceCents !== null && (
                <span className="text-muted-foreground">
                  {' · '}
                  {t('Auszahlung {{amount}}', {
                    amount: money(grossPriceCents - stay.commissionCents)
                  })}
                </span>
              )}
            </dd>
          </>
        )}
        {cancelled && (
          <>
            <dt className="text-muted-foreground">{t('Stornogebühr')}</dt>
            <dd className="tabular-nums">
              {stay.cancellationFeeCents === null ? t('keine') : money(stay.cancellationFeeCents)}
            </dd>
          </>
        )}
      </dl>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={() =>
          setEditing({
            arrivalTime: stay.arrivalTime,
            guestAddress: stay.guestAddress,
            travellers: stay.travellers,
            commission: euros(stay.commissionCents),
            cancellationFee: euros(stay.cancellationFeeCents)
          })
        }
      >
        <Pencil className="h-3.5 w-3.5" />
        {t('Angaben bearbeiten')}
      </Button>
    </div>
  )
}
