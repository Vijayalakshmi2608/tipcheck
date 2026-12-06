import { describe, expect, it } from 'vitest'
import { resolveRoute } from '../src/routes'

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const POOL = '8sLbNZoA1cfnvMJLPfp98ZLAnFSYCFApfJKMbiXNLwxj'

function route(pathname: string, query = '') {
  return resolveRoute(pathname, new URLSearchParams(query))
}

describe('allowlist', () => {
  it('maps a token info request to the documented CoinGecko path', () => {
    const result = route(`/v1/token/${MINT}/info`)
    expect(result).toEqual({
      ok: true,
      route: { id: 'token.info', upstreamPath: `/onchain/networks/solana/tokens/${MINT}/info`, query: '' },
    })
  })

  it('maps token data, pools, holders, ohlcv, pool ohlcv, trades and search', () => {
    expect(route(`/v1/token/${MINT}`)).toMatchObject({
      ok: true,
      route: { id: 'token.data', upstreamPath: `/onchain/networks/solana/tokens/${MINT}` },
    })
    expect(route(`/v1/token/${MINT}/pools`)).toMatchObject({
      ok: true,
      route: { id: 'token.pools', upstreamPath: `/onchain/networks/solana/tokens/${MINT}/pools`, query: 'page=1' },
    })
    expect(route(`/v1/token/${MINT}/holders`)).toMatchObject({
      ok: true,
      route: { id: 'token.holders', upstreamPath: `/onchain/networks/solana/tokens/${MINT}/top_holders` },
    })
    expect(route(`/v1/token/${MINT}/ohlcv`, 'timeframe=hour&limit=48')).toMatchObject({
      ok: true,
      route: {
        id: 'token.ohlcv',
        upstreamPath: `/onchain/networks/solana/tokens/${MINT}/ohlcv/hour`,
        query: 'limit=48',
      },
    })
    expect(route(`/v1/pool/${POOL}/ohlcv`, 'timeframe=day')).toMatchObject({
      ok: true,
      route: { id: 'pool.ohlcv', upstreamPath: `/onchain/networks/solana/pools/${POOL}/ohlcv/day` },
    })
    expect(route(`/v1/pool/${POOL}/trades`)).toMatchObject({
      ok: true,
      route: { id: 'pool.trades', upstreamPath: `/onchain/networks/solana/pools/${POOL}/trades` },
    })
    expect(route('/v1/search', 'q=bonk')).toMatchObject({
      ok: true,
      route: { id: 'search', upstreamPath: '/search', query: 'query=bonk' },
    })
  })

  it('rejects paths that are not on the list, so the key cannot be spent on them', () => {
    for (const pathname of [
      '/',
      '/v1/admin',
      '/v1/token',
      `/v1/token/${MINT}/insights`,
      '/onchain/networks/solana/tokens/anything',
      '/coins/markets',
      '/api/v3/onchain/networks/solana/tokens/x/info',
    ]) {
      expect(route(pathname), pathname).toEqual({ ok: false, reason: 'unknown_path' })
    }
  })

  it('rejects addresses that are not base58 mints', () => {
    for (const bad of ['0OIl', 'short', 'x'.repeat(45), 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1!']) {
      expect(route(`/v1/token/${bad}/info`), bad).toEqual({
        ok: false,
        reason: 'bad_request',
        detail: 'token address must be base58',
      })
    }
  })

  it('rejects query parameters it does not understand, including key-shaped ones', () => {
    expect(route(`/v1/token/${MINT}/ohlcv`, 'timeframe=hour&vs_currency=eur')).toMatchObject({
      ok: false,
      reason: 'bad_request',
    })
    expect(route('/v1/search', 'q=bonk&x_cg_pro_api_key=leak')).toMatchObject({ ok: false, reason: 'bad_request' })
    expect(route(`/v1/token/${MINT}/pools`, 'page=1&include=networks')).toMatchObject({ ok: false, reason: 'bad_request' })
  })

  it('requires an explicit, supported timeframe instead of taking CoinGecko default', () => {
    expect(route(`/v1/token/${MINT}/ohlcv`)).toMatchObject({
      ok: false,
      reason: 'bad_request',
      detail: 'timeframe must be one of: minute, hour, day',
    })
    expect(route(`/v1/token/${MINT}/ohlcv`, 'timeframe=week')).toMatchObject({ ok: false, reason: 'bad_request' })
  })

  it('refuses currencies other than usd', () => {
    expect(route(`/v1/token/${MINT}/ohlcv`, 'timeframe=hour&currency=eur')).toMatchObject({
      ok: false,
      reason: 'bad_request',
      detail: 'currency must be usd',
    })
  })
})
