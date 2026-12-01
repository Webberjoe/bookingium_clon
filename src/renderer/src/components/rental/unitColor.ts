// Branchenprofil (clone), rental edition: every unit has a colour of its own, the same on the start
// page, in the occupancy plan, on its bookings and in the unit choice. Hosts think in apartments;
// the colour lets them find one at a glance. Derived from the venue id, so it never changes.

import type { CSSProperties } from 'react'

/** Tanne, Bergsee, Enzian, Alpenrose, Heu, Fels */
export const UNIT_COLORS = ['#2E6B5A', '#2F6690', '#4F4FB0', '#A33A62', '#946A10', '#5E6873']

export function unitColor(venueId: number | null | undefined): string {
  return venueId == null ? UNIT_COLORS[5] : UNIT_COLORS[venueId % UNIT_COLORS.length]
}

/** A soft tint of the unit's colour as background, its full colour as the left edge */
export function unitTint(venueId: number | null | undefined, strength = 16): CSSProperties {
  const color = unitColor(venueId)
  return {
    backgroundColor: `color-mix(in srgb, ${color} ${strength}%, transparent)`,
    borderLeftColor: color
  }
}
