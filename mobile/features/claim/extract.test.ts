import { describe, expect, it } from 'vitest'
import { claimFromExtracted, extractTip } from './extract'

describe('extractTip', () => {
  it('reads the number, the window, the ticker and the rush out of a typical tip', () => {
    const tip = extractTip('$BONK is up 40% in the last 24 hours. Do not miss it, buy now!')

    expect(tip.claimedPct).toBe(40)
    expect(tip.window).toBe('24h')
    expect(tip.windowStated).toBe(true)
    expect(tip.tickers).toEqual(['BONK'])
    expect(tip.urgency).toEqual(['buy now', 'Do not miss'])
  })

  it('keeps a fall negative and reads a week', () => {
    const tip = extractTip('WIF dumped 25% this week apparently')

    expect(tip.claimedPct).toBe(-25)
    expect(tip.window).toBe('7d')
  })

  it('finds the mint, with or without a solana: prefix and trailing punctuation', () => {
    const tip = extractTip(
      'send to solana:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v, or 9n4nbM75f5Ui33ZbPYXn59EwSgE8CGsHtAeTH5YFeJ9E.',
    )

    expect(tip.mints).toEqual([
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      '9n4nbM75f5Ui33ZbPYXn59EwSgE8CGsHtAeTH5YFeJ9E',
    ])
  })

  it('extracts a mint on its own line from a shared BONK tip', () => {
    const tip = extractTip('BONK is up 40% in 24h, get in now\nDezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')

    expect(tip.claimedPct).toBe(40)
    expect(tip.window).toBe('24h')
    expect(tip.mints).toEqual(['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'])
  })

  it('says when no window was stated instead of inventing one', () => {
    const tip = extractTip('$POPCAT up 12% and climbing')

    expect(tip.window).toBe('24h')
    expect(tip.windowStated).toBe(false)
  })

  it('states no percentage for a multiplier or a direction-only tip', () => {
    expect(extractTip('$MOON is going to 100x, guaranteed').claimedPct).toBeUndefined()
    expect(extractTip('this one is pumping hard').claimedPct).toBeUndefined()
    expect(claimFromExtracted(extractTip('this one is pumping hard'))).toBeUndefined()
  })
})

describe('claimFromExtracted', () => {
  it('turns an extracted percentage into a claim', () => {
    expect(claimFromExtracted(extractTip('up 8.5% today'))).toEqual({ claimedPct: 8.5, window: '24h' })
  })
})
