export interface Slot {
  start: number // unix seconds
  price: number // EUR/MWh
}

export interface Plan {
  slots: Slot[] // chosen slots, in time order
  cost: number // EUR
  averageCost: number // EUR if run at the average price of the horizon
  worstCost: number // EUR for the most expensive block of the same length
}

/**
 * Pick the cheapest time to run a machine of `powerKw` for `slotCount` slots.
 * `contiguous` keeps the run in one block; otherwise any cheapest slots are used.
 */
export function planRun(
  prices: Slot[],
  powerKw: number,
  slotCount: number,
  slotHours: number,
  contiguous: boolean,
): Plan | null {
  if (slotCount < 1 || slotCount > prices.length) return null
  const kwh = powerKw * slotHours
  const costOf = (s: Slot[]) => s.reduce((sum, x) => sum + (x.price / 1000) * kwh, 0)

  // Every contiguous block of slotCount, via a sliding sum.
  let sum = 0
  let best = { sum: Infinity, at: 0 }
  let worst = -Infinity
  for (let i = 0; i < prices.length; i++) {
    sum += prices[i].price
    if (i >= slotCount) sum -= prices[i - slotCount].price
    if (i >= slotCount - 1) {
      if (sum < best.sum) best = { sum, at: i - slotCount + 1 }
      worst = Math.max(worst, sum)
    }
  }

  const chosen = contiguous
    ? prices.slice(best.at, best.at + slotCount)
    : [...prices].sort((a, b) => a.price - b.price).slice(0, slotCount).sort((a, b) => a.start - b.start)

  const mean = prices.reduce((s, x) => s + x.price, 0) / prices.length
  return {
    slots: chosen,
    cost: costOf(chosen),
    averageCost: (mean / 1000) * kwh * slotCount,
    worstCost: (worst / 1000) * kwh,
  }
}
