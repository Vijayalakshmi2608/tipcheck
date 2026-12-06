import { describe, expect, it } from 'vitest'
import { buildClaimVerdict, claimFromParams, MATCH_TOLERANCE_PCT, type Claim } from './claim'

const claim = (claimedPct: number): Claim => ({ claimedPct, window: '24h' })

describe('claimFromParams', () => {
  it('reads a claim out of the two route params', () => {
    expect(claimFromParams('40', '7d')).toEqual({ claimedPct: 40, window: '7d' })
  })

  it('treats an empty percentage as no claim, but zero as a real one', () => {
    expect(claimFromParams('', '24h')).toBeUndefined()
    expect(claimFromParams(undefined, undefined)).toBeUndefined()
    expect(claimFromParams('forty', '24h')).toBeUndefined()
    expect(claimFromParams('0', '24h')).toEqual({ claimedPct: 0, window: '24h' })
  })

  it('falls back to the default window when the window is unknown', () => {
    expect(claimFromParams('-25', 'never')).toEqual({ claimedPct: -25, window: '24h' })
  })
})

describe('buildClaimVerdict', () => {
  it('matches a claim that sits within the tolerance', () => {
    const verdict = buildClaimVerdict(claim(40), 42.5)

    expect(verdict.status).toBe('match')
    expect(verdict.label).toBe('Matches the data')
    expect(verdict.detail).toContain('The tip claims +40.0% over the last 24 hours.')
    expect(verdict.detail).toContain('CoinGecko shows +42.5% over the same window.')
  })

  it('counts a gap of exactly the tolerance as a match, and above it as a mismatch', () => {
    expect(buildClaimVerdict(claim(40), 40 + MATCH_TOLERANCE_PCT).status).toBe('match')

    const verdict = buildClaimVerdict(claim(40), 40 + MATCH_TOLERANCE_PCT + 0.1)
    expect(verdict.status).toBe('mismatch')
    expect(verdict.label).toBe('Does not match')
    expect(verdict.detail).toContain('more than the 10-point tolerance')
  })

  it('compares a fall with a rise, not just the sizes', () => {
    const verdict = buildClaimVerdict(claim(30), -30)

    expect(verdict.status).toBe('mismatch')
    expect(verdict.detail).toContain('CoinGecko shows −30.0%')
  })

  it('cannot verify when the history does not reach back', () => {
    const verdict = buildClaimVerdict({ claimedPct: 500, window: '30d' }, undefined)

    expect(verdict.status).toBe('cannot_verify')
    expect(verdict.detail).toContain('The tip claims +500.0% over the last 30 days.')
    expect(verdict.detail).toContain('cannot be checked')
  })
})
