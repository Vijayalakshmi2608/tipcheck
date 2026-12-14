import { describe, expect, it } from 'vitest'
import { calculateHypeReplay } from './hype-replay'

const NOW = 1_700_000_000_000

describe('calculateHypeReplay', () => {
  it('finds the peak, current close, time since peak, and drop', () => {
    const result = calculateHypeReplay(
      [
        [NOW / 1000, 10, 12, 9, 10, 0],
        [NOW / 1000 - 3_600, 8, 15, 7, 12, 0],
        [NOW / 1000 - 7_200, 7, 9, 6, 8, 0],
      ],
      24,
      NOW,
    )

    expect(result?.peakPrice).toBe(15)
    expect(result?.currentPrice).toBe(10)
    expect(result?.currentAt).toBe(new Date(NOW).toISOString())
    expect(result?.dropPct).toBeCloseTo(33.33, 2)
    expect(result?.hoursSincePeak).toBe(1)
  })

  it('returns Cannot verify data for missing or invalid candles', () => {
    expect(calculateHypeReplay(undefined, 24, NOW)).toBeUndefined()
    expect(calculateHypeReplay([[NOW / 1000 - 100_000, 1, 2, 1, 1, 0]], 24, NOW)).toBeUndefined()
  })
})
