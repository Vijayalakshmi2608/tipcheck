import { describe, expect, it } from 'vitest'
import { buildTokenReport, changeOverDays, NO_CLAIM_VERDICT, parseAuthority, THRESHOLDS } from './report'
import type {
  OhlcvResponse,
  TokenDataResponse,
  TokenInfoResponse,
  TokenPoolsResponse,
  TopHoldersResponse,
} from './types'

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const NOW = Date.parse('2026-12-06T12:00:00.000Z')

const sources = {
  info: {
    fetchedAt: '2026-12-06T11:59:00.000Z',
    source: 'public' as const,
    upstream: `/networks/solana/tokens/${MINT}/info`,
  },
  ohlcv: {
    fetchedAt: '2026-12-06T11:59:00.000Z',
    source: 'public' as const,
    upstream: '/networks/solana/pools/PoolAddress111111111111111111111111111111/ohlcv/day?limit=1000',
  },
  pools: {
    fetchedAt: '2026-12-06T11:59:00.000Z',
    source: 'public' as const,
    upstream: `/networks/solana/tokens/${MINT}/pools`,
  },
  topHolders: {
    fetchedAt: '2026-12-06T11:59:00.000Z',
    source: 'proxy' as const,
    upstream: `/networks/solana/tokens/${MINT}/top_holders`,
  },
  token: {
    fetchedAt: '2026-12-06T11:59:00.000Z',
    source: 'public' as const,
    upstream: `/networks/solana/tokens/${MINT}`,
  },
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
        holders: { distribution_percentage: { top_10: '25' } },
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
    ohlcv?: OhlcvResponse
    claim?: { claimedPct: number; window: '1h' | '24h' | '7d' | '30d' }
    claimOhlcv?: OhlcvResponse
    topHolders?: TopHoldersResponse
  } = {},
) {
  // `in` rather than `??`, so a test can say "this data set is absent" by passing undefined.
  const pick = <K extends keyof typeof overrides>(key: K, fallback: NonNullable<(typeof overrides)[K]>) =>
    (key in overrides ? overrides[key] : fallback) as (typeof overrides)[K]

  return buildTokenReport({
    claim: overrides.claim,
    claimOhlcv: overrides.claimOhlcv,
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
    topHolders: overrides.topHolders,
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

  it('shows holder addresses when the optional proxy endpoint supplies them', () => {
    const address = 'Holder111111111111111111111111111111111111'
    const report = build({ topHolders: { data: { attributes: { holders: [{ address }] } } } })

    expect(report.topHolderAddresses).toEqual([address])
    expect(report.missing).not.toContain('top holder addresses')
    expect(report.evidence.find((row) => row.id === 'top_holders')?.value).toBe('1 addresses')
  })

  it('computes top-holder concentration from percentages returned by the proxy', () => {
    const report = build({
      topHolders: {
        data: {
          attributes: {
            holders: [
              { address: 'Holder111111111111111111111111111111111111', percentage: '32.5' },
              { address: 'Holder222222222222222222222222222222222222', percentage: '20' },
            ],
          },
        },
      },
    })

    expect(report.top10Pct).toBe(52.5)
    expect(report.evidence.find((row) => row.id === 'top10')?.value).toBe('52.5%')
    expect(report.evidence.find((row) => row.id === 'top10')?.endpoint).toBe(
      `/networks/solana/tokens/${MINT}/top_holders`,
    )
  })

  it('raises the documented flags with the value and the rule attached', () => {
    const report = build({
      pools: pools(2),
      token: tokenData({ total_reserve_in_usd: '49999' }),
      info: info({ holders: { distribution_percentage: { top_10: '65' } } }),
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
      info: info({ holders: { distribution_percentage: { top_10: '49.9' } } }),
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
      endpoint: `/networks/solana/tokens/${MINT}`,
      fetchedAt: sources.token.fetchedAt,
      id: 'price',
      label: 'Price',
      rule: 'price_usd from the token data endpoint.',
      value: '$1.00',
    })

    for (const row of report.evidence) {
      expect(row.endpoint.startsWith('/networks/solana/'), row.id).toBe(true)
      expect(row.fetchedAt, row.id).toBe(sources.token.fetchedAt)
      expect(row.rule.length, row.id).toBeGreaterThan(10)
    }
  })

  it('says which data is missing instead of guessing it', () => {
    const report = build({
      ohlcv: undefined,
      info: info({ holders: undefined }),
    })

    expect(report.missing).toEqual(['top holder addresses', 'holder concentration', 'price history'])
    expect(report.evidence.find((row) => row.id === 'top10')).toBeUndefined()
  })

  it('uses public aggregate top-10 concentration without pretending to have holder addresses', () => {
    const report = build({ info: info({ holders: { distribution_percentage: { top_10: '65' } } }) })
    expect(report.top10Pct).toBe(65)
    expect(report.evidence.find((row) => row.id === 'top10')?.label).toBe('Top 10 holder concentration')
    expect(report.flags.find((flag) => flag.id === 'holder_concentration')).toBeDefined()
    expect(report.missing).toContain('top holder addresses')
  })

  it('parses explicit revoked and retained authority values', () => {
    const report = build({
      info: info({ mint_authority: 'no', freeze_authority: 'MintAuthority111111111111111111111111111111' }),
    })

    expect(report.security.mintAuthority).toBe('revoked')
    expect(report.security.freezeAuthority).toBe('retained')
    expect(report.evidence.find((row) => row.id === 'authorities')?.value).toBe('Mint: revoked · Freeze: retained')
  })

  it('does not turn missing or unknown authority fields into retained values', () => {
    const report = build({ info: info({ mint_authority: undefined, freeze_authority: 'unknown' }) })

    expect(report.security.mintAuthority).toBe('unknown')
    expect(report.security.freezeAuthority).toBe('unknown')
    expect(report.evidence.find((row) => row.id === 'authorities')?.value).toBe(
      'Mint: Cannot verify · Freeze: Cannot verify',
    )
    expect(report.missing).toContain('mint/freeze authority (Cannot verify)')
  })

  it('supports Token-2022 responses without guessing absent authority fields', () => {
    const token2022Info = info({
      mint_authority: null,
      freeze_authority: 'none',
      gt_score_details: { info: 80 },
    })
    const report = build({ info: token2022Info })

    expect(parseAuthority(token2022Info.data.attributes.mint_authority)).toBe('revoked')
    expect(report.security.freezeAuthority).toBe('revoked')
    expect(report.evidence.find((row) => row.id === 'authorities')?.value).toBe('Mint: revoked · Freeze: revoked')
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
