import { describe, expect, it, vi } from 'vitest'
import { ApiError, getJson, tokenPaths } from './api-client'

const BASE = 'https://tipcheck-api.example'

function respond(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status: 200,
    ...init,
  })
}

describe('getJson', () => {
  it('refuses to run without a configured Worker URL', async () => {
    const fetcher = vi.fn()
    await expect(getJson('/v1/token/x', { baseUrl: '', fetcher })).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
    })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('returns the payload with the endpoint and timestamp from the Worker headers', async () => {
    const fetcher = vi.fn(async () =>
      respond(
        { data: { ok: true } },
        {
          headers: {
            'x-tipcheck-fetched-at': '2026-12-06T10:00:00.000Z',
            'x-tipcheck-upstream': '/onchain/networks/solana/tokens/abc/info',
          },
        },
      ),
    )

    const result = await getJson<{ data: { ok: boolean } }>(tokenPaths.info('abc'), { baseUrl: BASE, fetcher })

    expect(fetcher).toHaveBeenCalledWith(
      `${BASE}/v1/token/abc/info`,
      expect.objectContaining({ headers: { accept: 'application/json' } }),
    )
    expect(result.data).toEqual({ data: { ok: true } })
    expect(result.upstream).toBe('/onchain/networks/solana/tokens/abc/info')
    expect(result.fetchedAt).toBe('2026-12-06T10:00:00.000Z')
  })

  it('passes the Worker error code and message straight through', async () => {
    const fetcher = vi.fn(async () =>
      respond(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many checks right now. Try again in a minute.',
          },
        },
        { status: 429 },
      ),
    )

    const error = await getJson('/v1/token/abc', { baseUrl: BASE, fetcher }).catch((caught) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('RATE_LIMITED')
    expect(error.status).toBe(429)
    expect(error.message).toBe('Too many checks right now. Try again in a minute.')
  })

  it('falls back to a readable message for a non-JSON failure', async () => {
    const fetcher = vi.fn(async () => new Response('<html>bad gateway</html>', { status: 502 }))
    const error = await getJson('/v1/token/abc', { baseUrl: BASE, fetcher }).catch((caught) => caught)

    expect(error.code).toBe('HTTP_502')
    expect(error.message).toContain('could not answer')
  })

  it('reports a network failure instead of hanging or throwing raw', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('Network request failed')
    })
    const error = await getJson('/v1/token/abc', { baseUrl: BASE, fetcher }).catch((caught) => caught)

    expect(error.code).toBe('OFFLINE')
    expect(error.message).toContain('Check your connection')
  })
})

describe('tokenPaths', () => {
  it('builds only allowlisted Worker paths', () => {
    expect(tokenPaths.token('abc')).toBe('/v1/token/abc')
    expect(tokenPaths.info('abc')).toBe('/v1/token/abc/info')
    expect(tokenPaths.pools('abc')).toBe('/v1/token/abc/pools')
    expect(tokenPaths.holders('abc')).toBe('/v1/token/abc/holders')
    expect(tokenPaths.ohlcv('abc', 'day')).toBe('/v1/token/abc/ohlcv?timeframe=day')
  })
})
