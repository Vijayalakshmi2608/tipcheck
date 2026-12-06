import { describe, expect, it, vi } from 'vitest'
import { handleRequest } from '../src/handler'

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const KEY = 'CG-TEST-SECRET-VALUE'

type Call = { url: string; headers: Record<string, string> }
type ErrorBody = { error: { code: string; message: string; detail?: string } }

function stubFetcher(response: () => Response) {
  const calls: Call[] = []
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, headers: { ...(init?.headers as Record<string, string>) } })
    return response()
  })
  return { calls, fetcher }
}

function request(path: string) {
  return new Request(`https://tipcheck.example${path}`)
}

function baseDeps(fetcher: ReturnType<typeof stubFetcher>['fetcher']) {
  return { fetcher, now: () => 1_800_000_000_000, cache: null, waitUntil: () => {} }
}

async function errorBody(res: Response): Promise<ErrorBody['error']> {
  return ((await res.json()) as ErrorBody).error
}

describe('/health', () => {
  it('reveals nothing about configuration or keys', async () => {
    const res = await handleRequest(request('/health'), { COINGECKO_API_KEY: KEY }, baseDeps(vi.fn()))
    const text = await res.text()
    expect(res.status).toBe(200)
    expect(JSON.parse(text)).toEqual({ ok: true, service: 'tipcheck-api', version: '1' })
    expect(text).not.toContain(KEY)
    expect(res.headers.get('x-tipcheck-upstream')).toBeNull()
  })
})

describe('requests', () => {
  it('404s an unlisted path without calling upstream', async () => {
    const { calls, fetcher } = stubFetcher(() => Response.json({ nope: true }))
    const res = await handleRequest(request('/v1/admin'), { COINGECKO_API_KEY: KEY }, baseDeps(fetcher))
    expect(res.status).toBe(404)
    expect((await errorBody(res)).code).toBe('BAD_PATH')
    expect(calls).toHaveLength(0)
  })

  it('rejects a non-GET method', async () => {
    const { calls, fetcher } = stubFetcher(() => Response.json({}))
    const res = await handleRequest(
      new Request(`https://tipcheck.example/v1/token/${MINT}/info`, { method: 'POST' }),
      { COINGECKO_API_KEY: KEY },
      baseDeps(fetcher),
    )
    expect(res.status).toBe(405)
    expect(calls).toHaveLength(0)
  })

  it('sends the key only in the upstream header', async () => {
    const { calls, fetcher } = stubFetcher(() => Response.json({ data: { id: 'usd-coin' } }))
    const res = await handleRequest(
      request(`/v1/token/${MINT}/info`),
      { COINGECKO_API_KEY: KEY },
      baseDeps(fetcher),
    )
    const body = await res.text()
    const call = calls[0]!

    expect(call.url).toBe(`https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/${MINT}/info`)
    expect(call.headers['x-cg-pro-api-key']).toBe(KEY)
    expect(body).not.toContain(KEY)
    for (const [, value] of res.headers) expect(value).not.toContain(KEY)
    expect(res.headers.get('x-tipcheck-upstream')).toBe(`/onchain/networks/solana/tokens/${MINT}/info`)
    expect(res.headers.get('x-tipcheck-fetched-at')).toBe(new Date(1_800_000_000_000).toISOString())
  })

  it('passes the upstream payload through unchanged so every number is traceable', async () => {
    const payload = { data: { attributes: { price_usd: '1.0002' } }, meta: {} }
    const { fetcher } = stubFetcher(() => Response.json(payload))
    const res = await handleRequest(request(`/v1/token/${MINT}`), { COINGECKO_API_KEY: KEY }, baseDeps(fetcher))
    expect(await res.json()).toEqual(payload)
  })
})

describe('failures', () => {
  it('says the service is not configured when the secret is missing', async () => {
    const res = await handleRequest(request(`/v1/token/${MINT}/info`), {}, baseDeps(vi.fn()))
    expect(res.status).toBe(503)
    expect((await errorBody(res)).code).toBe('NOT_CONFIGURED')
  })

  it('maps a rejected key to a friendly auth message and hides the upstream body', async () => {
    const { fetcher } = stubFetcher(
      () => new Response('{"status":{"error_code":10002,"error_message":"invalid key ' + KEY + '"}}', { status: 401 }),
    )
    const res = await handleRequest(request(`/v1/token/${MINT}/info`), { COINGECKO_API_KEY: KEY }, baseDeps(fetcher))
    const text = await res.text()
    expect(res.status).toBe(503)
    expect(JSON.parse(text).error).toEqual({
      code: 'UPSTREAM_AUTH',
      message:
        'Live data is unavailable: the data provider rejected our credentials, which usually means the API key is missing or has expired.',
    })
    expect(text).not.toContain(KEY)
  })

  it('maps rate limiting, missing data and server errors', async () => {
    const cases: Array<[number, number, string]> = [
      [429, 429, 'RATE_LIMITED'],
      [404, 404, 'NO_DATA'],
      [500, 502, 'UPSTREAM_ERROR'],
    ]
    for (const [upstreamStatus, status, code] of cases) {
      const { fetcher } = stubFetcher(() => new Response('{}', { status: upstreamStatus }))
      const res = await handleRequest(request(`/v1/token/${MINT}/info`), { COINGECKO_API_KEY: KEY }, baseDeps(fetcher))
      expect(res.status, code).toBe(status)
      expect((await errorBody(res)).code).toBe(code)
      expect(res.headers.get('cache-control')).toBe('no-store')
    }
  })

  it('reports an unreachable provider instead of throwing', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('network down')
    })
    const res = await handleRequest(request(`/v1/token/${MINT}/info`), { COINGECKO_API_KEY: KEY }, baseDeps(fetcher))
    expect(res.status).toBe(502)
    expect((await errorBody(res)).code).toBe('UPSTREAM_UNREACHABLE')
  })
})

describe('caching', () => {
  it('serves a second identical request from cache without spending the key twice', async () => {
    const store = new Map<string, Response>()
    const cache = {
      match: async (req: Request) => store.get(req.url)?.clone(),
      put: async (req: Request, res: Response) => {
        store.set(req.url, res)
      },
    } as unknown as Cache
    const { calls, fetcher } = stubFetcher(() => Response.json({ data: {} }))
    const deps = { fetcher, now: () => 0, cache, waitUntil: (p: Promise<unknown>) => void p }

    const first = await handleRequest(request(`/v1/token/${MINT}/info`), { COINGECKO_API_KEY: KEY }, deps)
    const second = await handleRequest(request(`/v1/token/${MINT}/info`), { COINGECKO_API_KEY: KEY }, deps)

    expect(first.headers.get('x-tipcheck-cache')).toBe('MISS')
    expect(second.headers.get('x-tipcheck-cache')).toBe('HIT')
    expect(calls).toHaveLength(1)
  })
})
