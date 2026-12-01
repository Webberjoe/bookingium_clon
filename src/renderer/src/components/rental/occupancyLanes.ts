// Branchenprofil (clone), rental edition: stacks a unit's bookings for the occupancy plan.
// Pure: each booking takes the first lane where the one before has departed; a booking in a
// lane above 0 shares a night with another one (an overbooking).

export function planLanes<T extends { arrival: string; departure: string }>(
  stays: T[]
): Array<{ stay: T; lane: number }> {
  const laneEnds: string[] = []
  return [...stays]
    .sort((a, b) => a.arrival.localeCompare(b.arrival))
    .map((stay) => {
      let lane = laneEnds.findIndex((departure) => departure <= stay.arrival)
      if (lane === -1) lane = laneEnds.length
      laneEnds[lane] = stay.departure
      return { stay, lane }
    })
}
