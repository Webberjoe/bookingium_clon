// Branchenprofil (clone), rental edition: every unit has a colour of its own, the same on the start
// page, in the occupancy plan, on its bookings and in the unit choice. Hosts think in apartments;
// the colour lets them find one at a glance. The host can pick it in the unit's window; without a
// pick it comes from the venue id, so it never changes by itself.

import type { CSSProperties } from 'react'
import { trpcReact } from '@/lib/trpc'
import { t } from '../../../../main/i18n/translate'

/** Tanne, Bergsee, Enzian, Alpenrose, Heu, Fels */
export const UNIT_COLORS = ['#2E6B5A', '#2F6690', '#4F4FB0', '#A33A62', '#946A10', '#5E6873']

export const UNIT_COLOR_NAMES: Record<string, string> = {
  '#2E6B5A': t('Tanne'),
  '#2F6690': t('Bergsee'),
  '#4F4FB0': t('Enzian'),
  '#A33A62': t('Alpenrose'),
  '#946A10': t('Heu'),
  '#5E6873': t('Fels')
}

/** The colour a unit gets when the host picked none */
export function autoUnitColor(venueId: number | null | undefined): string {
  return venueId == null ? UNIT_COLORS[5] : UNIT_COLORS[venueId % UNIT_COLORS.length]
}

/** The colour of a unit: the picked one, else the automatic one */
export function useUnitColor(): (venueId: number | null | undefined) => string {
  const units = trpcReact.rental.units.useQuery().data
  return (venueId) =>
    units?.find((unit) => unit.id === venueId)?.details.color ?? autoUnitColor(venueId)
}

/** A soft tint of the colour as background, its full colour as the left edge */
export function unitTint(color: string, strength = 16): CSSProperties {
  return {
    backgroundColor: `color-mix(in srgb, ${color} ${strength}%, transparent)`,
    borderLeftColor: color
  }
}
