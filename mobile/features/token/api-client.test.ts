import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  clearApiCache,
  GECKO_TERMINAL_BASE_URL,
  getJson,
  normalizeProxyBaseUrl,
  poolPaths,
  tokenPaths,
} from './api-client'

function respond(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status: 200,
    ...init,
  })
}

beforeEach(() => clearApiCache())

describe('getJson', () => {
  it('calls the public GeckoTerminal API without a configured proxy or API key', async () => {
    const fetcher = vi.fn(async () => respond({ data: { ok: true } }))

    const result = await getJson<{ data: { ok: boolean } }>(tokenPaths.info('abc'), { fetcher })

    expect(fetcher).toHaveBeenCalledWith(
      `${GECKO_TERMINAL_BASE_URL}/networks/solana/tokens/abc/info`,
      expect.objectContaining({
        headers: { accept: 'application/json;version=20230203' },
      }),
    )
    expect(result.data).toEqual({ data: { ok: true } })
    expect(result.upstream).toBe('/networks/solana/tokens/abc/info')
    expect(result.source).toBe('public')
  })

  it('serves the same URL from the client cache for 60 seconds', async () => {
    let clock = 10_000
    const fetcher = vi.fn(async () => respond({ data: { count: fetcher.mock.calls.length } }))

    await getJson(tokenPaths.token('abc'), { fetcher, now: () => clock })
    clock += 59_999
    await getJson(tokenPaths.token('abc'), { fetcher, now: () => clock })
    expect(fetcher).toHaveBeenCalledTimes(1)

    clock += 1
    await getJson(tokenPaths.token('abc'), { fetcher, now: () => clock })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('retries HTTP 429 with backoff and gives a clear rate-limit message', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(respond({}, { status: 429 }))
      .mockResolvedValueOnce(respond({}, { status: 429 }))
      .mockResolvedValueOnce(respond({ data: { ok: true } }))
    const sleep = vi.fn(async () => undefined)

    await getJson('/networks/solana/tokens/abc', { fetcher, sleep })

    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(sleep).toHaveBeenCalledTimes(2)

    fetcher.mockReset()
    fetcher.mockResolvedValue(respond({}, { status: 429 }))
    const error = await getJson('/networks/solana/tokens/xyz', { fetcher, sleep }).catch((caught) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('RATE_LIMITED')
    expect(error.status).toBe(429)
    expect(error.message).toContain('rate-limited')
  })

  it('falls back to a readable message for a non-JSON failure', async () => {
    const fetcher = vi.fn(async () => new Response('<html>bad gateway</html>', { status: 502 }))
    const error = await getJson('/networks/solana/tokens/abc', { fetcher }).catch((caught) => caught)

    expect(error.code).toBe('HTTP_502')
    expect(error.message).toContain('could not answer')
  })

  it('reports a network failure instead of hanging or throwing raw', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('Network request failed')
    })
    const error = await getJson('/networks/solana/tokens/abc', { fetcher }).catch((caught) => caught)

    expect(error.code).toBe('OFFLINE')
    expect(error.message).toContain('Check your connection')
  })
})

describe('public paths', () => {
  it('normalizes a Vercel host with or without /api to the same proxy prefix', () => {
    expect(normalizeProxyBaseUrl('https://proxy.example.vercel.app')).toBe('https://proxy.example.vercel.app/api')
    expect(normalizeProxyBaseUrl('https://proxy.example.vercel.app/api/')).toBe('https://proxy.example.vercel.app/api')
  })

  it('builds network-scoped token and pool paths', () => {
    expect(tokenPaths.token('abc')).toBe('/networks/solana/tokens/abc')
    expect(tokenPaths.info('abc')).toBe('/networks/solana/tokens/abc/info')
    expect(tokenPaths.pools('abc')).toBe('/networks/solana/tokens/abc/pools')
    expect(poolPaths.ohlcv('pool', 'day')).toBe('/networks/solana/pools/pool/ohlcv/day?limit=1000')
  })
})
