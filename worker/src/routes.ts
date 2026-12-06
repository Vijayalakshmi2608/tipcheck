/**
 * The only paths this proxy will ever fetch from CoinGecko.
 *
 * The app speaks /v1/... and each of those maps to exactly one documented
 * CoinGecko Onchain endpoint. Anything else is rejected here, before a request
 * is made, so the deployed Worker can never be used as an open proxy and the
 * key can only ever be spent on the handful of endpoints TipCheck needs.
 *
 * Docs: https://docs.coingecko.com/reference/endpoint-overview
 */

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

const TIMEFRAMES = new Set(['minute', 'hour', 'day'])

const TOKEN_INFO = /^\/v1\/token\/([^/]+)\/info$/
const TOKEN_DATA = /^\/v1\/token\/([^/]+)$/
const TOKEN_POOLS = /^\/v1\/token\/([^/]+)\/pools$/
const TOKEN_HOLDERS = /^\/v1\/token\/([^/]+)\/holders$/
const TOKEN_OHLCV = /^\/v1\/token\/([^/]+)\/ohlcv$/
const POOL_OHLCV = /^\/v1\/pool\/([^/]+)\/ohlcv$/
const POOL_TRADES = /^\/v1\/pool\/([^/]+)\/trades$/
const SEARCH = /^\/v1\/search$/

export interface ResolvedRoute {
  /** Stable id the app can show in an evidence row. */
  id: string
  /** Path on pro-api.coingecko.com/api/v3, without the query string. */
  upstreamPath: string
  /** Validated query string, already URL-encoded. Empty string when none. */
  query: string
}

export type RouteResult =
  | { ok: true; route: ResolvedRoute }
  | { ok: false; reason: 'unknown_path' }
  | { ok: false; reason: 'bad_request'; detail: string }

function mint(raw: string | undefined): string | null {
  return raw !== undefined && BASE58.test(raw) ? raw : null
}

function int(value: string | undefined, min: number, max: number): boolean {
  if (value === undefined || !/^\d+$/.test(value)) return false
  const n = Number(value)
  return n >= min && n <= max
}

interface Ohlcv {
  timeframe: string
  query: string
}

/**
 * Shared validation for the two OHLCV endpoints. `timeframe` is required so a
 * caller cannot silently get CoinGecko's default bucket and report a price
 * change over a window it did not ask for.
 */
function ohlcvQuery(params: URLSearchParams): Ohlcv | string {
  const timeframe = params.get('timeframe')
  if (!timeframe || !TIMEFRAMES.has(timeframe)) {
    return 'timeframe must be one of: minute, hour, day'
  }

  const out = new URLSearchParams()
  for (const [key, value] of params) {
    switch (key) {
      case 'timeframe':
        break
      case 'aggregate':
        if (!int(value, 1, 1440)) return 'aggregate must be an integer between 1 and 1440'
        out.set('aggregate', value)
        break
      case 'limit':
        if (!int(value, 1, 1000)) return 'limit must be an integer between 1 and 1000'
        out.set('limit', value)
        break
      case 'before_timestamp':
        if (!int(value, 1, 4_102_444_800)) return 'before_timestamp must be a unix timestamp'
        out.set('before_timestamp', value)
        break
      case 'currency':
        // TipCheck reports everything in USD; refuse to mix currencies.
        if (value !== 'usd') return 'currency must be usd'
        out.set('currency', value)
        break
      default:
        return `unsupported query parameter: ${key}`
    }
  }
  return { timeframe, query: out.toString() }
}

export function resolveRoute(pathname: string, params: URLSearchParams): RouteResult {
  const search = SEARCH.exec(pathname)
  if (search) {
    for (const key of params.keys()) {
      if (key !== 'q') return { ok: false, reason: 'bad_request', detail: `unsupported query parameter: ${key}` }
    }
    const q = params.get('q')?.trim() ?? ''
    if (q.length < 1 || q.length > 64) {
      return { ok: false, reason: 'bad_request', detail: 'q must be 1 to 64 characters' }
    }
    return { ok: true, route: { id: 'search', upstreamPath: '/search', query: new URLSearchParams({ query: q }).toString() } }
  }

  const tokenInfo = TOKEN_INFO.exec(pathname)
  if (tokenInfo) return tokenRoute('token.info', tokenInfo[1], '/info')

  const tokenPools = TOKEN_POOLS.exec(pathname)
  if (tokenPools) {
    const address = mint(tokenPools[1])
    if (!address) return { ok: false, reason: 'bad_request', detail: 'token address must be base58' }
    for (const key of params.keys()) {
      if (key !== 'page') return { ok: false, reason: 'bad_request', detail: `unsupported query parameter: ${key}` }
    }
    const page = params.get('page') ?? '1'
    if (!int(page, 1, 10)) return { ok: false, reason: 'bad_request', detail: 'page must be an integer between 1 and 10' }
    return {
      ok: true,
      route: {
        id: 'token.pools',
        upstreamPath: `/onchain/networks/solana/tokens/${address}/pools`,
        query: new URLSearchParams({ page }).toString(),
      },
    }
  }

  const tokenHolders = TOKEN_HOLDERS.exec(pathname)
  if (tokenHolders) {
    const address = mint(tokenHolders[1])
    if (!address) return { ok: false, reason: 'bad_request', detail: 'token address must be base58' }
    for (const key of params.keys()) {
      return { ok: false, reason: 'bad_request', detail: `unsupported query parameter: ${key}` }
    }
    return {
      ok: true,
      route: { id: 'token.holders', upstreamPath: `/onchain/networks/solana/tokens/${address}/top_holders`, query: '' },
    }
  }

  const tokenOhlcv = TOKEN_OHLCV.exec(pathname)
  if (tokenOhlcv) {
    const address = mint(tokenOhlcv[1])
    if (!address) return { ok: false, reason: 'bad_request', detail: 'token address must be base58' }
    const chart = ohlcvQuery(params)
    if (typeof chart === 'string') return { ok: false, reason: 'bad_request', detail: chart }
    return {
      ok: true,
      route: {
        id: 'token.ohlcv',
        upstreamPath: `/onchain/networks/solana/tokens/${address}/ohlcv/${chart.timeframe}`,
        query: chart.query,
      },
    }
  }

  const poolOhlcv = POOL_OHLCV.exec(pathname)
  if (poolOhlcv) {
    const address = mint(poolOhlcv[1])
    if (!address) return { ok: false, reason: 'bad_request', detail: 'pool address must be base58' }
    const chart = ohlcvQuery(params)
    if (typeof chart === 'string') return { ok: false, reason: 'bad_request', detail: chart }
    return {
      ok: true,
      route: {
        id: 'pool.ohlcv',
        upstreamPath: `/onchain/networks/solana/pools/${address}/ohlcv/${chart.timeframe}`,
        query: chart.query,
      },
    }
  }

  const poolTrades = POOL_TRADES.exec(pathname)
  if (poolTrades) {
    const address = mint(poolTrades[1])
    if (!address) return { ok: false, reason: 'bad_request', detail: 'pool address must be base58' }
    for (const key of params.keys()) {
      if (key !== 'trade_volume_in_usd_greater_than') {
        return { ok: false, reason: 'bad_request', detail: `unsupported query parameter: ${key}` }
      }
    }
    const minVolume = params.get('trade_volume_in_usd_greater_than')
    if (minVolume !== null && !int(minVolume, 1, 100_000_000)) {
      return { ok: false, reason: 'bad_request', detail: 'trade_volume_in_usd_greater_than must be a positive integer' }
    }
    return {
      ok: true,
      route: {
        id: 'pool.trades',
        upstreamPath: `/onchain/networks/solana/pools/${address}/trades`,
        query: minVolume === null ? '' : new URLSearchParams({ trade_volume_in_usd_greater_than: minVolume }).toString(),
      },
    }
  }

  const tokenData = TOKEN_DATA.exec(pathname)
  if (tokenData) return tokenRoute('token.data', tokenData[1], '')

  return { ok: false, reason: 'unknown_path' }
}

function tokenRoute(id: string, raw: string | undefined, suffix: string): RouteResult {
  const address = mint(raw)
  if (!address) return { ok: false, reason: 'bad_request', detail: 'token address must be base58' }
  return {
    ok: true,
    route: { id, upstreamPath: `/onchain/networks/solana/tokens/${address}${suffix}`, query: '' },
  }
}
