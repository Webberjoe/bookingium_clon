import { Fragment } from 'react'
import { StickyNote, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  billedAndBuilt,
  COST_GROUPS,
  costSums,
  type Cost,
  type CostSums,
  type ProjectData
} from '../../../../main/construction/project'
import { t } from '../../../../main/i18n/translate'
import type { OpenEntry } from './editing'
import { MoneyPlan } from './MoneyPlan'
import { OpenReceipts } from './OpenReceipts'
import { AGREED, BAD_TEXT, CERTAIN, COST_GROUP_LABELS, EXPECTED, wholeEuros } from './labels'

const PARTS: ReadonlyArray<{
  key: 'billedCents' | 'openCents' | 'expectedCents'
  label: string
  color: string
}> = [
  { key: 'billedCents', label: t('Abgerechnet'), color: CERTAIN },
  { key: 'openCents', label: t('Beauftragt, noch offen'), color: AGREED },
  { key: 'expectedCents', label: t('Noch nicht vergeben'), color: EXPECTED }
]

/** "12.000 € über Budget" with a sign, or how much is left */
function Deviation({ sums, short = false }: { sums: CostSums; short?: boolean }) {
  const over = sums.forecastCents - sums.budgetCents
  if (over <= 0) {
    return (
      <span className="text-muted-foreground">
        {over === 0
          ? t('im Budget')
          : short
            ? `−${wholeEuros(-over)}`
            : t('{{amount}} unter Budget', { amount: wholeEuros(-over) })}
      </span>
    )
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-medium', BAD_TEXT)}>
      <TriangleAlert aria-hidden className="h-4 w-4 shrink-0" />
      {short ? `+${wholeEuros(over)}` : t('{{amount}} über Budget', { amount: wholeEuros(over) })}
    </span>
  )
}

/**
 * Branchenprofil (clone), construction edition: what the project will cost, by how certain that
 * is, against the budget - for the whole, per Kostengruppe on one scale, and line by line.
 */
export function CostDashboard({ data, onOpen }: { data: ProjectData; onOpen: OpenEntry }) {
  const { costs } = data
  const total = costSums(costs)
  const groups = COST_GROUPS.map((group) => {
    const lines = costs.filter((cost) => cost.costGroup === group)
    return { group, lines, sums: costSums(lines) }
  }).filter(({ lines }) => lines.length > 0)
  const scale = Math.max(
    1,
    ...groups.map(({ sums }) => Math.max(sums.budgetCents, sums.forecastCents))
  )

  return (
    <div className="space-y-10">
      <section aria-labelledby="cost-forecast" className="space-y-4">
        <div>
          <h2 id="cost-forecast" className="text-[15px] text-muted-foreground">
            {t('Voraussichtliche Gesamtkosten, netto')}
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-4xl font-medium tracking-tight" data-testid="cost-forecast">
              {wholeEuros(total.forecastCents)}
            </span>
            <span className="text-[15px]">
              <Deviation sums={total} />
            </span>
          </p>
        </div>
        <CostBar
          sums={total}
          scale={Math.max(total.budgetCents, total.forecastCents, 1)}
          className="h-6"
          label={t('Alle Kostengruppen')}
        />
        <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
          {PARTS.map(({ key, label, color }) => (
            <div key={key}>
              <dt className="flex items-center gap-2 text-muted-foreground">
                <span aria-hidden className={cn('h-2.5 w-2.5 rounded-sm', color)} />
                {label}
              </dt>
              <dd className="pl-[18px] text-[15px] tabular-nums">{wholeEuros(total[key])}</dd>
            </div>
          ))}
          <div>
            <dt className="flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className="mx-1 h-3.5 w-0.5 bg-foreground" />
              {t('Budget')}
            </dt>
            <dd className="pl-[18px] text-[15px] tabular-nums">{wholeEuros(total.budgetCents)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="cost-groups" className="space-y-3">
        <h2 id="cost-groups" className="text-lg font-semibold">
          {t('Nach Kostengruppen')}
        </h2>
        <ul className="space-y-1">
          {groups.map(({ group, sums }) => (
            <li
              key={group}
              className="grid items-center gap-x-6 gap-y-1 py-2 md:grid-cols-[17rem_1fr_9rem]"
            >
              <span className="text-[15px]">
                <span className="mr-3 tabular-nums text-muted-foreground">{group}</span>
                {COST_GROUP_LABELS[group]}
              </span>
              <CostBar
                sums={sums}
                scale={scale}
                className="h-4"
                label={`${group} ${COST_GROUP_LABELS[group]}`}
              />
              <span className="text-sm tabular-nums md:text-right">
                <Deviation sums={sums} short />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <OpenReceipts data={data} onOpen={onOpen} />

      <MoneyPlan data={data} />

      <section aria-labelledby="cost-lines" className="space-y-3">
        <h2 id="cost-lines" className="text-lg font-semibold">
          {t('Positionen')}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm tabular-nums">
            <thead className="border-b text-left text-muted-foreground">
              <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:font-normal">
                <th className="!pl-0">{t('Gewerk oder Leistung')}</th>
                <th className="text-right">{t('Budget')}</th>
                <th className="text-right">{t('Auftragssumme')}</th>
                <th className="text-right">{t('Nachträge')}</th>
                <th className="text-right">{t('Abgerechnet')}</th>
                <th className="text-right">{t('Prognose')}</th>
                <th className="!pr-0 text-right">{t('Abweichung')}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(({ group, lines }) => (
                <Fragment key={group}>
                  <tr>
                    <th colSpan={7} className="pb-1 pt-5 text-left font-medium">
                      {group} {COST_GROUP_LABELS[group]}
                    </th>
                  </tr>
                  {lines.map((cost) => (
                    <CostLine key={cost.id} cost={cost} data={data} onOpen={onOpen} />
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

/** Billed, awarded and expected one after the other, with a mark where the budget ends */
function CostBar({
  sums,
  scale,
  className,
  label
}: {
  sums: CostSums
  scale: number
  className: string
  label: string
}) {
  const width = (cents: number): string => `${(cents / scale) * 100}%`
  const parts = PARTS.filter(({ key }) => sums[key] > 0)
  const words = [
    ...parts.map((part) => `${part.label}: ${wholeEuros(sums[part.key])}`),
    `${t('Budget')}: ${wholeEuros(sums.budgetCents)}`
  ].join('\n')
  return (
    <div
      role="img"
      aria-label={`${label}. ${words.replaceAll('\n', ', ')}`}
      title={words}
      className={cn('relative w-full', className)}
    >
      <div className="flex h-full gap-0.5" style={{ width: width(sums.forecastCents) }}>
        {parts.map(({ key, color }, index) => (
          <span
            key={key}
            className={cn('h-full min-w-0.5', color, index === parts.length - 1 && 'rounded-r')}
            style={{ flex: `${sums[key]} 0 0` }}
          />
        ))}
      </div>
      <span
        aria-hidden
        className="absolute -inset-y-1 w-0.5 -translate-x-full bg-foreground ring-2 ring-background"
        style={{ left: width(sums.budgetCents) }}
      />
    </div>
  )
}

function CostLine({ cost, data, onOpen }: { cost: Cost; data: ProjectData; onOpen: OpenEntry }) {
  const sums = costSums([cost])
  const party = data.parties.find((other) => other.id === cost.partyId)
  const notes = data.notes.filter((note) => note.costId === cost.id).length
  const work = billedAndBuilt(cost, data.tasks)
  return (
    <tr className="border-b last:border-0 hover:bg-muted/50 [&>td]:px-3 [&>td]:py-2.5 [&>td]:text-right">
      <td className="!pl-0 !text-left">
        <button
          type="button"
          onClick={() => onOpen({ type: 'cost', entry: cost })}
          className="rounded-sm text-left font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {cost.name}
        </button>
        <span className="flex items-center gap-3 text-[13px] text-muted-foreground">
          {party?.name}
          {cost.settled && t('schlussgerechnet')}
          {notes > 0 && (
            <span className="inline-flex items-center gap-1">
              <StickyNote aria-hidden className="h-3.5 w-3.5" />
              {notes === 1 ? t('1 Notiz') : t('{{count}} Notizen', { count: notes })}
            </span>
          )}
        </span>
      </td>
      <td>{wholeEuros(cost.budgetCents)}</td>
      <td>
        {cost.contractCents === null ? (
          <span className="text-muted-foreground">{t('nicht vergeben')}</span>
        ) : (
          wholeEuros(cost.contractCents)
        )}
      </td>
      <td>{cost.changeCents === 0 ? '–' : wholeEuros(cost.changeCents)}</td>
      <td>
        {sums.billedCents === 0 ? '–' : wholeEuros(sums.billedCents)}
        {work && sums.billedCents > 0 && (
          <span
            className={cn(
              'flex items-center justify-end gap-1 whitespace-nowrap text-[13px]',
              work.ahead ? `font-medium ${BAD_TEXT}` : 'text-muted-foreground'
            )}
            title={work.ahead ? t('Es ist deutlich mehr abgerechnet, als gebaut ist.') : undefined}
          >
            {work.ahead && <TriangleAlert aria-hidden className="h-3.5 w-3.5" />}
            {t('{{billed}} %, gebaut {{built}} %', { billed: work.billed, built: work.built })}
          </span>
        )}
      </td>
      <td>{wholeEuros(sums.forecastCents)}</td>
      <td className="!pr-0">
        <Deviation sums={sums} short />
      </td>
    </tr>
  )
}
