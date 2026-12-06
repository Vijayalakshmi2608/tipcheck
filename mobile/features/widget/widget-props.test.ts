import { describe, expect, it } from 'vitest'
import { STRINGS } from '@/features/i18n/strings'
import type { TipLogEntry } from '@/features/log/log'
import { widgetPropsFor } from './widget-props'

const entry: TipLogEntry = {
  actualPct: 12.4,
  claim: { claimedPct: 40, window: '24h' },
  createdAt: '2026-12-06T11:59:00.000Z',
  flags: ['Thin liquidity'],
  id: 'mint@time',
  mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  name: 'Bonk',
  symbol: 'BONK',
  verdict: 'mismatch',
}

describe('widgetPropsFor', () => {
  it('says there is nothing to show before the first check', () => {
    const props = widgetPropsFor(undefined, 'en')

    expect(props.hasData).toBe(false)
    expect(props.symbol).toBe('')
  })

  it('carries the symbol, the localised verdict and both changes', () => {
    const props = widgetPropsFor(entry, 'en')

    expect(props.hasData).toBe(true)
    expect(props.symbol).toBe('BONK')
    expect(props.verdict).toBe(STRINGS.en.verdictMismatch)
    expect(props.verdictColor).toBe('#FF6B6B')
    expect(props.change).toBe('+40.0% / 24h → +12.4%')
    expect(props.warning).toBe('⚠ Thin liquidity')
    expect(props.fetched).toBe('2026-12-06 11:59 UTC')
  })

  it('writes the verdict in Tamil when that is the chosen language', () => {
    expect(widgetPropsFor(entry, 'ta').verdict).toBe(STRINGS.ta.verdictMismatch)
  })

  it('leaves the change empty for a check with no claim', () => {
    const props = widgetPropsFor({ ...entry, claim: undefined, actualPct: undefined }, 'en')

    expect(props.change).toBe('')
    expect(props.symbol).toBe('BONK')
  })

  it('shows no warning line when no flag fired', () => {
    expect(widgetPropsFor({ ...entry, flags: [] }, 'en').warning).toBe('')
  })
})
