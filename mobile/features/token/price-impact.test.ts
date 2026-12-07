import { describe, expect, it } from 'vitest'
import { constantProductPriceImpactPct, usdPerInrFromStablecoin } from './price-impact'

describe('constantProductPriceImpactPct', () => {
  it('returns zero for a zero sale', () => {
    expect(constantProductPriceImpactPct(0, 100_000)).toBe(0)
  })

  it('handles tiny liquidity without division errors', () => {
    expect(constantProductPriceImpactPct(1, 0.01)).toBeCloseTo(99.5025, 4)
  })

  it('approaches full impact for a huge sale relative to liquidity', () => {
    expect(constantProductPriceImpactPct(1_000_000_000, 100_000)).toBeCloseTo(99.995, 4)
  })

  it('returns undefined for invalid liquidity or amount', () => {
    expect(constantProductPriceImpactPct(100, 0)).toBeUndefined()
    expect(constantProductPriceImpactPct(-1, 100_000)).toBeUndefined()
  })
})

describe('usdPerInrFromStablecoin', () => {
  it('converts the public Tether bridge into USD per rupee', () => {
    expect(usdPerInrFromStablecoin(83.2, 1)).toBeCloseTo(1 / 83.2, 8)
  })

  it('returns undefined when the public conversion is missing', () => {
    expect(usdPerInrFromStablecoin(undefined, 1)).toBeUndefined()
  })
})
