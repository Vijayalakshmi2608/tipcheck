import { describe, expect, it } from 'vitest'
import { buildTokenReport, changeOverDays, NO_CLAIM_VERDICT, THRESHOLDS } from './report'
import type {
  OhlcvResponse,
  TokenDataResponse,
  TokenHoldersResponse,
  TokenInfoResponse,
  TokenPoolsResponse,
} from './types'

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const NOW = Date.parse('2026-12-06T12:00:00.000Z')

const sources = {
  holders: { fetchedAt: '2026-12-06T11:59:00.000Z', upstream: `/onchain/networks/solana/tokens/${MINT}/top_holders` },
  info: { fetchedAt: '2026-12-06T11:59:00.000Z', upstream: `/onchain/networks/solana/tokens/${MINT}/info` },
  ohlcv: { fetchedAt: '2026-12-06T11:59:00.000Z', upstream: `/onchain/networks/solana/tokens/${MINT}/ohlcv/day` },
  pools: { fetchedAt: '2026-12-06T11:59:00.000Z', upstream: `/onchain/networks/solana/tokens/${MINT}/pools` },
  token: { fetchedAt: '2026-12-06T11:59:00.000Z', upstream: `/onchain/networks/solana/tokens/${MINT}` },
}

function tokenData(overrides: Partial<TokenDataResponse['data']['attributes']> = {}): TokenDataResponse {
  return {
    data: {
      attributes: {
        address: MINT,
        coingecko_coin_id: 'usd-coin',
        decimals: 6,
        fdv_usd: '1000000',
        image_url: null,
        market_cap_usd: '1000000',
        name: 'USD Coin',
        price_usd: '1.0002',
        symbol: 'USDC',
        total_reserve_in_usd: '250000',
        total_supply: '1000000',
        volume_usd: { h24: '90000' },
        ...overrides,
      },
      id: `solana_${MINT}`,
      type: 'token',
    },
  }
}

function pools(
  createdHoursAgo: number,
  overrides: Partial<TokenPoolsResponse['data'][0]['attributes']> = {},
): TokenPoolsResponse {
  return {
    data: [
      {
        attributes: {
          address: 'PoolAddress111111111111111111111111111111',
          base_token_price_usd: '1.0002',
          fdv_usd: '1000000',
          market_cap_usd: '1000000',
          name: 'USDC / SOL',
          pool_created_at: new Date(NOW - createdHoursAgo * 3_600_000).toISOString(),
          price_change_percentage: { h24: '8.5' },
          quote_token_price_usd: '120',
          reserve_in_usd: '180000',
          volume_usd: { h24: '70000' },
          ...overrides,
        },
        id: 'solana_pool',
        relationships: { dex: { data: { id: 'raydium' } } },
        type: 'pool',
      },
    ],
  }
}

function holders(percentages: number[]): TokenHoldersResponse {
  return {
    data: {
      attributes: {
        holders: percentages.map((percentage, index) => ({
          address: `Holder${index}`,
          amount: '1000',
          label: null,
          percentage: String(percentage),
          rank: index + 1,
          value: '1000',
        })),
        last_updated_at: '2026-12-06T11:00:00.000Z',
      },
      id: `solana_${MINT}`,
      type: 'top_holder',
    },
  }
}

function info(overrides: Partial<TokenInfoResponse['data']['attributes']> = {}): TokenInfoResponse {
  return {
    data: {
      attributes: {
        address: MINT,
        coingecko_coin_id: 'usd-coin',
        decimals: 6,
        freeze_authority: null,
        gt_score: 71.5,
        gt_verified: true,
        image_url: null,
        is_honeypot: false,
        mint_authority: null,
        name: 'USD Coin',
        symbol: 'USDC',
        ...overrides,
      },
      id: `solana_${MINT}`,
      type: 'token',
    },
  }
}

function ohlcv(list: number[][]): OhlcvResponse {
  return { data: { attributes: { ohlcv_list: list }, id: 'req', type: 'ohlcv_request_response' } }
}

function build(
  overrides: {
    token?: TokenDataResponse
    info?: TokenInfoResponse
    pools?: TokenPoolsResponse
    holders?: TokenHoldersResponse
    ohlcv?: OhlcvResponse
    claim?: { claimedPct: number; window: '1h' | '24h' | '7d' | '30d' }
    claimOhlcv?: OhlcvResponse
  } = {},
) {
  // `in` rather than `??`, so a test can say "this data set is absent" by passing undefined.
  const pick = <K extends keyof typeof overrides>(key: K, fallback: NonNullable<(typeof overrides)[K]>) =>
    (key in overrides ? overrides[key] : fallback) as (typeof overrides)[K]

  return buildTokenReport({
    claim: overrides.claim,
    claimOhlcv: overrides.claimOhlcv,
    holders: pick('holders', holders([6, 5, 4, 3, 2, 1, 1, 1, 1, 1])),
    info: pick('info', info()),
    mint: MINT,
    now: NOW,
    ohlcv: pick(
      'ohlcv',
      ohlcv([
        [NOW / 1000, 1, 1.1, 0.9, 1.1, 1000],
        [NOW / 1000 - 8 * 86_400, 0.9, 1, 0.8, 0.9, 900],
      ]),
    ),
    pools: pick('pools', pools(72)),
    sources,
    token: pick('token', tokenData()),
  })
}

describe('buildTokenReport', () => {
  it('turns live payloads into the fact card numbers', () => {
    const report = build()

    expect(report.symbol).toBe('USDC')
    expect(report.priceUsd).toBe(1.0002)
    expect(report.liquidityUsd).toBe(250_000)
    expect(report.volume24hUsd).toBe(90_000)
    expect(report.change24hPct).toBe(8.5)
    expect(report.pool?.ageHours).toBeCloseTo(72, 5)
    expect(report.pool?.dex).toBe('raydium')
    expect(report.top10Pct).toBe(25)
    expect(report.security.gtScore).toBe(71.5)
  })

  it('raises the documented flags with the value and the rule attached', () => {
    const report = build({
      pools: pools(2),
      token: tokenData({ total_reserve_in_usd: '49999' }),
      holders: holders([30, 20, 10, 1, 1, 1, 1, 1, 1, 1]),
    })

    const ids = report.flags.map((flag) => flag.id)
    expect(ids).toContain('low_liquidity')
    expect(ids).toContain('new_pool')
    expect(ids).toContain('holder_concentration')
    expect(ids).not.toContain('fresh_pool')

    const liquidity = report.flags.find((flag) => flag.id === 'low_liquidity')
    expect(liquidity?.detail).toContain('$49,999')
    expect(liquidity?.detail).toContain('$50,000')
  })

  it('does not flag values that sit exactly on the threshold', () => {
    const report = build({
      holders: holders([49.9, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      pools: pools(24),
      token: tokenData({ total_reserve_in_usd: String(THRESHOLDS.lowLiquidityUsd) }),
    })

    expect(report.flags).toEqual([])
  })

  it('warns twice about a pool under an hour old', () => {
    const report = build({ pools: pools(0.5) })

    expect(report.flags.map((flag) => flag.id)).toEqual(['new_pool', 'fresh_pool'])
  })

  it('labels every evidence row with its rule, endpoint and timestamp', () => {
    const report = build()

    const price = report.evidence.find((row) => row.id === 'price')
    expect(price).toEqual({
      endpoint: `/onchain/networks/solana/tokens/${MINT}`,
      fetchedAt: sources.token.fetchedAt,
      id: 'price',
      label: 'Price',
      rule: 'price_usd from the token data endpoint.',
      value: '$1.00',
    })

    for (const row of report.evidence) {
      expect(row.endpoint.startsWith('/onchain/networks/solana/'), row.id).toBe(true)
      expect(row.fetchedAt, row.id).toBe(sources.token.fetchedAt)
      expect(row.rule.length, row.id).toBeGreaterThan(10)
    }
  })

  it('says which data is missing instead of guessing it', () => {
    const report = build({
      holders: undefined,
      ohlcv: undefined,
      info: info({ holders: undefined }),
    })

    expect(report.missing).toEqual(['holders', 'price history'])
    expect(report.evidence.find((row) => row.id === 'top10')).toBeUndefined()
  })

  it('names the number of holders it actually counted', () => {
    expect(build().evidence.find((row) => row.id === 'top10')?.label).toBe('Top 10 holders')

    const four = build({ holders: holders([30, 20, 10, 5]) })
    expect(four.holderCount).toBe(4)
    expect(four.evidence.find((row) => row.id === 'top10')?.label).toBe('Top 4 holders (all listed)')
    expect(four.flags.find((flag) => flag.id === 'holder_concentration')?.detail).toContain('4 largest holders')

    const one = build({ holders: holders([75]) })
    expect(one.evidence.find((row) => row.id === 'top10')?.label).toBe('Largest holder')
    expect(one.flags.find((flag) => flag.id === 'holder_concentration')?.detail).toContain('largest holder owns')

    // Only the ten largest are summed, so a longer list cannot inflate the figure.
    const fourteen = build({ holders: holders(Array.from({ length: 14 }, () => 2)) })
    expect(fourteen.holderCount).toBe(10)
    expect(fourteen.top10Pct).toBe(20)
    expect(fourteen.evidence.find((row) => row.id === 'top10')?.label).toBe('Top 10 holders')
  })

  it('checks a claim against the closes over the window it names', () => {
    const report = build({
      claim: { claimedPct: 40, window: '24h' },
      claimOhlcv: ohlcv([
        [NOW / 1000, 100, 112, 99, 110, 10],
        [NOW / 1000 - 25 * 3_600, 99, 101, 98, 100, 10],
      ]),
    })

    expect(report.claimActualPct).toBe(10)
    expect(report.verdict.status).toBe('mismatch')
    const row = report.evidence.find((item) => item.id === 'claim_actual')
    expect(row?.label).toBe('Change over the last 24 hours')
    expect(row?.value).toBe('+10.0%')
    expect(row?.endpoint.endsWith('/ohlcv/hour')).toBe(true)
    expect(row?.rule).toContain('The tip claims +40.0%')
  })

  it('cannot verify a claim the history does not cover, and says so', () => {
    const report = build({
      claim: { claimedPct: 40, window: '30d' },
      claimOhlcv: ohlcv([[NOW / 1000, 1, 1, 1, 1, 1]]),
    })

    expect(report.verdict.status).toBe('cannot_verify')
    expect(report.missing).toContain('price history for the claimed window')
  })

  it('keeps a verdict that says it cannot verify without a claim', () => {
    expect(build().verdict).toEqual(NO_CLAIM_VERDICT)
    expect(build().verdict.status).toBe('cannot_verify')
  })
})

describe('changeOverDays', () => {
  it('compares the newest close with the close at or before the window start', () => {
    const list = [
      [NOW / 1000, 100, 110, 99, 110, 10],
      [NOW / 1000 - 3 * 86_400, 95, 101, 94, 100, 10],
      [NOW / 1000 - 8 * 86_400, 88, 92, 87, 90, 10],
    ]

    expect(changeOverDays(list, 7, NOW)).toBeCloseTo(22.22, 2)
  })

  it('returns nothing when the history does not reach back that far', () => {
    expect(changeOverDays([[NOW / 1000, 1, 1, 1, 1, 1]], 7, NOW)).toBeUndefined()
    expect(changeOverDays([], 7, NOW)).toBeUndefined()
  })
})
