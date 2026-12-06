import { describe, expect, it } from 'vitest'
import { planRun } from './plan'

const slots = (prices: number[]) => prices.map((price, i) => ({ start: i * 3600, price }))

describe('planRun', () => {
  it('finds the cheapest contiguous block', () => {
    const plan = planRun(slots([100, 50, 40, 90, 10, 200]), 1000, 2, 1, true)!
    expect(plan.slots.map((s) => s.price)).toEqual([50, 40])
    expect(plan.cost).toBeCloseTo(90) // 1 MWh per slot: 50 + 40 EUR
    expect(plan.worstCost).toBeCloseTo(210)
  })

  it('picks the cheapest slots anywhere when the run can be split', () => {
    const plan = planRun(slots([100, 50, 40, 90, 10, 200]), 1000, 2, 1, false)!
    expect(plan.slots.map((s) => s.price)).toEqual([40, 10])
    expect(plan.cost).toBeCloseTo(50)
  })

  it('handles negative prices', () => {
    const plan = planRun(slots([30, -20, -5, 40]), 1000, 2, 1, true)!
    expect(plan.cost).toBeCloseTo(-25)
  })

  it('returns null when the run is longer than the horizon', () => {
    expect(planRun(slots([1, 2]), 100, 3, 1, true)).toBeNull()
  })
})
