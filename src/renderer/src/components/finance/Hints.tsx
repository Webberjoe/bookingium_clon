import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { euros, fullDay, wholeEuros } from '@/components/construction/labels'
import {
  dependence,
  expensesOf,
  groupEntries,
  incomeOf,
  isRisen,
  possibleDuplicates,
  runningCosts,
  slowPayers,
  sumOf,
  type FinanceData,
  type FinanceEntry,
  type Range
} from '../../../../main/finance/finance'
import { t } from '../../../../main/i18n/translate'
import type { FinanceSearch } from './filterState'
import { KIND_LABELS, RHYTHM_LABELS } from './labels'

type Hint = { key: string; title: string; text: string; show?: Partial<FinanceSearch> }

/** Of one sort of hint only the biggest few: a list nobody finishes helps nobody */
const MOST = 2

/** What the figures give reason to look at; nothing here is estimated or advice */
export function Hints({
  entries,
  now,
  before,
  range,
  today,
  withoutReceipt,
  onShow
}: {
  /** Of all time, filtered */
  entries: FinanceEntry[]
  now: FinanceEntry[]
  before: FinanceEntry[]
  range: Range
  today: string
  withoutReceipt: FinanceData['withoutReceipt']
  onShow: (changes: Partial<FinanceSearch>) => void
}) {
  const expenses = expensesOf(now)
  const hints: Hint[] = []

  for (const payer of slowPayers(incomeOf(entries), today).slice(0, MOST)) {
    hints.push({
      key: `payer-${payer.partnerKey}`,
      title:
        payer.overdueCents > 0
          ? t('{{name}}: {{amount}} überfällig', {
              name: payer.partner,
              amount: wholeEuros(payer.overdueCents)
            })
          : t('{{name}} zahlt spät', { name: payer.partner }),
      text:
        payer.lateDays >= 7
          ? t(
              'Im Schnitt kommt das Geld {{days}} Tage nach der Fälligkeit. Eine kürzere Frist oder ein Abschlag vorab hilft.',
              { days: payer.lateDays }
            )
          : t('Zahlt sonst pünktlich, eine Erinnerung genügt meist.'),
      show: { view: 'income', by: 'partner', partners: [payer.partnerKey] }
    })
  }

  for (const [first, second] of possibleDuplicates(expensesOf(entries))
    .filter(([, later]) => later.day >= range.from && later.day <= range.to)
    .slice(0, MOST)) {
    hints.push({
      key: `twice-${first.key}-${second.key}`,
      title: t('{{name}}: vielleicht doppelt', { name: first.partner }),
      text: t('Zweimal {{amount}}, am {{first}} und am {{second}}.', {
        amount: euros(first.grossCents),
        first: fullDay(first.day),
        second: fullDay(second.day)
      }),
      show: { view: 'expenses', by: 'partner', partners: [first.partnerKey] }
    })
  }

  for (const cost of runningCosts(expensesOf(entries), today)
    .filter(({ earlierCents }) => earlierCents !== null)
    .slice(0, MOST)) {
    hints.push({
      key: `dearer-${cost.partnerKey}`,
      title: t('{{name}} ist teurer geworden', { name: cost.partner }),
      text: t('{{now}} {{every}} statt {{before}}. Lohnt sich ein Vergleich oder ein Wechsel?', {
        now: euros(cost.cents),
        every: RHYTHM_LABELS[cost.every],
        before: euros(cost.earlierCents ?? 0)
      }),
      show: { view: 'expenses', by: 'partner', partners: [cost.partnerKey] }
    })
  }

  for (const group of groupEntries(expenses, expensesOf(before), 'kind')
    .filter((entry) => entry.key !== '' && isRisen(entry))
    .sort((a, b) => b.cents - b.beforeCents - (a.cents - a.beforeCents))
    .slice(0, MOST)) {
    const kind = group.entries[0].kind!
    hints.push({
      key: `risen-${kind}`,
      title: t('{{kind}}: {{amount}} mehr als im Vorjahr', {
        kind: KIND_LABELS[kind],
        amount: wholeEuros(group.cents - group.beforeCents)
      }),
      text: t('{{now}} statt {{before}} in denselben Tagen des Vorjahres.', {
        now: wholeEuros(group.cents),
        before: wholeEuros(group.beforeCents)
      }),
      show: { view: 'expenses', by: 'partner', kinds: [kind] }
    })
  }

  const customers = groupEntries(incomeOf(now), [], 'partner').filter(({ key }) => key !== '')
  const top = dependence(customers)
  if (top) {
    hints.push({
      key: 'dependence',
      title: t('{{percent}} % der Einnahmen kommen von einem Kunden', {
        percent: Math.round(top.share * 100)
      }),
      text: t('{{name}}. Fällt dieser Kunde aus, fehlt ein großer Teil.', {
        name: customers.find(({ key }) => key === top.key)?.entries[0].partner ?? ''
      }),
      show: { view: 'income', by: 'partner' }
    })
  }

  const unsorted = expenses.filter(({ kind }) => kind === null)
  if (unsorted.length > 0) {
    hints.push({
      key: 'unsorted',
      title: t('{{amount}} noch ohne Kostenart', { amount: wholeEuros(sumOf(unsorted)) }),
      text: t('Einmal je Lieferant zuordnen, dann stimmt die Aufteilung auch künftig.'),
      show: { view: 'expenses', by: 'kind', kinds: ['none'] }
    })
  }
  const missing = withoutReceipt.filter(({ day }) => day >= range.from && day <= range.to)

  if (hints.length === 0 && missing.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('In diesem Zeitraum ist nichts auffällig.')}
      </p>
    )
  }
  return (
    <ul className="divide-y border-y">
      {hints.map(({ key, title, text, show }) => (
        <HintRow
          key={key}
          title={title}
          text={text}
          action={
            show && (
              <button
                type="button"
                className="shrink-0 rounded-sm text-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`${t('Ansehen')}: ${title}`}
                onClick={() => onShow(show)}
              >
                {t('Ansehen')}
              </button>
            )
          }
        />
      ))}
      {missing.length > 0 && (
        <HintRow
          title={t('{{amount}} abgebucht ohne Beleg', {
            amount: wholeEuros(missing.reduce((sum, { cents }) => sum + cents, 0))
          })}
          text={t(
            '{{count}} Buchungen fehlen in dieser Auswertung, bis ein Beleg dazukommt oder „braucht keinen Beleg“ gesetzt ist.',
            { count: missing.length }
          )}
          action={
            <Link
              to="/bank-statements"
              className="shrink-0 rounded-sm text-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('Ansehen')}
            </Link>
          }
        />
      )}
    </ul>
  )
}

function HintRow({ title, text, action }: { title: string; text: string; action: ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-[15px] font-medium">{title}</p>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{text}</p>
      </div>
      {action}
    </li>
  )
}
