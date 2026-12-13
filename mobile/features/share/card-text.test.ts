import { describe, expect, it } from 'vitest'
import { STRINGS } from '@/features/i18n/strings'
import { buildCardText } from './card-text'

const FETCHED_AT = '2026-12-06T11:59:00.000Z'

describe('buildCardText', () => {
  it('states the verdict, the claim and the measured change with both notices', () => {
    const text = buildCardText({
      actualPct: 12.4,
      claim: { claimedPct: 40, window: '24h' },
      fetchedAt: FETCHED_AT,
      flags: [],
      language: 'en',
      name: 'Bonk',
      symbol: 'BONK',
      verdict: 'mismatch',
    })

    expect(text).toContain('TipCheck · BONK')
    expect(text).toContain(STRINGS.en.verdictMismatch)
    expect(text).toContain('The tip claims: +40.0% / 24h')
    expect(text).toContain('CoinGecko shows: +12.4% / 24h')
    expect(text).toContain('Data provided by Coingecko (https://www.coingecko.com/)')
    expect(text).toContain('On-chain data provided by GeckoTerminal (https://www.geckoterminal.com/)')
    expect(text).toContain('Not financial advice')
    expect(text).toContain('2026-12-06 11:59 UTC')
  })

  it('lists the warning labels and keeps the English notices in Tamil mode', () => {
    const text = buildCardText({
      fetchedAt: FETCHED_AT,
      flags: ['Thin liquidity', 'New pool'],
      language: 'ta',
      name: 'Bonk',
      symbol: 'BONK',
      verdict: 'cannot_verify',
    })

    expect(text).toContain(STRINGS.ta.verdictCannot)
    expect(text).toContain('• Thin liquidity')
    expect(text).toContain('• New pool')
    // Provider attribution stays in English, and the disclaimer appears in both languages.
    expect(text).toContain('Data provided by Coingecko (https://www.coingecko.com/)')
    expect(text).toContain('On-chain data provided by GeckoTerminal (https://www.geckoterminal.com/)')
    expect(text).toContain('Not financial advice')
    expect(text).toContain(STRINGS.ta.notFinancialAdvice)
  })

  it('says plainly when no warning fired', () => {
    const text = buildCardText({
      fetchedAt: FETCHED_AT,
      flags: [],
      language: 'en',
      name: 'Bonk',
      symbol: 'BONK',
      verdict: 'match',
    })

    expect(text).toContain('Warnings: ✓')
  })
})
