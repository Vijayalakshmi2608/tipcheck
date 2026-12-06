import { resolveRoute } from './routes'

export interface Env {
  /** Set with `wrangler secret put COINGECKO_API_KEY`. Never sent to the app. */
  COINGECKO_API_KEY?: string
}

export interface HandlerDeps {
  fetcher: (input: string, init?: RequestInit) => Promise<Response>
  now: () => number
  /** Cache API stand-in; null disables caching (tests). */
  cache: Cache | null
  waitUntil: (promise: Promise<unknown>) => void
}

const UPSTREAM_BASE = 'https://pro-api.coingecko.com/api/v3'
/** Long enough to spare the key on a burst of taps, short enough to be a live check. */
const CACHE_SECONDS = 60
const SERVICE = 'tipcheck-api'
const VERSION = '1'

/** Every error the app can show, in plain language, with no upstream detail leaked. */
type ErrorCode =
  | 'BAD_PATH'
  | 'BAD_REQUEST'
  | 'METHOD_NOT_ALLOWED'
  | 'NOT_CONFIGURED'
  | 'NO_DATA'
  | 'RATE_LIMITED'
  | 'UPSTREAM_AUTH'
  | 'UPSTREAM_ERROR'
  | 'UPSTREAM_UNREACHABLE'

const MESSAGES: Record<ErrorCode, string> = {
  BAD_PATH: 'This service only answers the TipCheck endpoints.',
  BAD_REQUEST: 'That request is not valid.',
  METHOD_NOT_ALLOWED: 'Only GET is supported.',
  NOT_CONFIGURED: 'Live data is not configured on this server yet.',
  NO_DATA: 'CoinGecko has no data for that token yet.',
  RATE_LIMITED: 'Too many checks right now. Try again in a minute.',
  UPSTREAM_AUTH: 'Live data is unavailable: the data provider rejected our credentials, which usually means the API key is missing or has expired.',
  UPSTREAM_ERROR: 'The data provider returned an error. Try again shortly.',
  UPSTREAM_UNREACHABLE: 'Could not reach the data provider. Check your connection and try again.',
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  })
}

function fail(code: ErrorCode, status: number, detail?: string): Response {
  return json(
    { error: { code, message: MESSAGES[code], ...(detail ? { detail } : {}) } },
    status,
    { 'cache-control': 'no-store' },
  )
}

function defaultCache(): Cache | null {
  try {
    return typeof caches !== 'undefined' && caches.default ? caches.default : null
  } catch {
    return null
  }
}

export async function handleRequest(
  request: Request,
  env: Env,
  overrides: Partial<HandlerDeps> = {},
): Promise<Response> {
  const fetcher = overrides.fetcher ?? ((input: string, init?: RequestInit) => fetch(input, init))
  const now = overrides.now ?? (() => Date.now())
  const cache = overrides.cache === undefined ? defaultCache() : overrides.cache
  const waitUntil = overrides.waitUntil ?? (() => {})

  const url = new URL(request.url)

  // Health says only that the process is alive. No key state, no plan, no account.
  if (url.pathname === '/health') {
    return json({ ok: true, service: SERVICE, version: VERSION }, 200)
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'content-type',
        'access-control-max-age': '86400',
      },
    })
  }

  if (request.method !== 'GET') {
    return fail('METHOD_NOT_ALLOWED', 405)
  }

  const resolved = resolveRoute(url.pathname, url.searchParams)
  if (!resolved.ok) {
    return resolved.reason === 'unknown_path' ? fail('BAD_PATH', 404) : fail('BAD_REQUEST', 400, resolved.detail)
  }

  const key = env.COINGECKO_API_KEY
  if (!key) {
    return fail('NOT_CONFIGURED', 503)
  }

  const route = resolved.route
  const upstreamUrl = `${UPSTREAM_BASE}${route.upstreamPath}${route.query ? `?${route.query}` : ''}`

  const cacheKey = new Request(upstreamUrl, { method: 'GET' })
  if (cache) {
    const hit = await cache.match(cacheKey)
    if (hit) {
      const headers = new Headers(hit.headers)
      headers.set('x-tipcheck-cache', 'HIT')
      return new Response(hit.body, { status: hit.status, headers })
    }
  }

  let upstream: Response
  try {
    upstream = await fetcher(upstreamUrl, {
      headers: { accept: 'application/json', 'x-cg-pro-api-key': key },
    })
  } catch {
    return fail('UPSTREAM_UNREACHABLE', 502)
  }

  if (!upstream.ok) {
    // Deliberately does not include the upstream body: CoinGecko error payloads
    // can echo request details, and none of it belongs in the app or a log.
    if (upstream.status === 401 || upstream.status === 403) return fail('UPSTREAM_AUTH', 503)
    if (upstream.status === 404) return fail('NO_DATA', 404)
    if (upstream.status === 429) return fail('RATE_LIMITED', 429)
    if (upstream.status === 400) return fail('BAD_REQUEST', 400)
    return fail('UPSTREAM_ERROR', 502)
  }

  const body = await upstream.text()
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'x-content-type-options': 'nosniff',
    'cache-control': `public, max-age=${CACHE_SECONDS}`,
    'x-tipcheck-upstream': route.upstreamPath,
    'x-tipcheck-route': route.id,
    'x-tipcheck-fetched-at': new Date(now()).toISOString(),
    'x-tipcheck-cache': 'MISS',
  })

  const response = new Response(body, { status: 200, headers })
  if (cache) {
    waitUntil(cache.put(cacheKey, response.clone()).catch(() => undefined))
  }
  return response
}
