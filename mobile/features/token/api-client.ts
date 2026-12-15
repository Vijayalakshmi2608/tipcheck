/**
 * CoinGecko client with an optional Vercel Pro proxy.
 *
 * The proxy URL is public configuration only; the CoinGecko credential remains
 * exclusively in Vercel's server environment. If the proxy is absent, fails,
 * or is rate-limited, the keyless public GeckoTerminal API is used.
 */

export const GECKO_TERMINAL_BASE_URL = 'https://api.geckoterminal.com/api/v2'
export const PUBLIC_CACHE_TTL_MS = 60_000
export const MINT_CACHE_TTL_MS = 300_000
const MAX_RATE_LIMIT_RETRIES = 2
const RETRY_DELAYS_MS = [250, 750]
const PUBLIC_API_VERSION = '20230203'

function normalizeProxyBaseUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/\/+$/, '')
  if (!trimmed) return undefined
  return /\/api$/i.test(trimmed) ? trimmed : `${trimmed}/api`
}

const configuredProxyBaseUrl = normalizeProxyBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL)

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number = 0,
    readonly retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export type ApiSource = 'proxy' | 'public'

export type ApiRequestStatus =
  | { kind: 'not-attempted'; label: 'No request yet' }
  | { kind: 'proxy-ok'; label: 'Proxy ok' }
  | { kind: 'proxy-failed'; label: string; code: string }
  | { kind: 'public-fallback'; label: 'Fell back to public API' }

export interface ApiResponse<T> {
  data: T
  /** The proxy or public CoinGecko path used for this response. */
  upstream: string
  /** Which configured data source answered this request. */
  source: ApiSource
  /** Client fetch time; upstream timestamp headers are not required. */
  fetchedAt: string
}

export interface RequestOptions {
  baseUrl?: string
  fetcher?: typeof fetch
  now?: () => number
  sleep?: (milliseconds: number) => Promise<void>
  signal?: AbortSignal
  cacheTtlMs?: number
  /** Internal escape hatch for the proxy's public fallback request. */
  allowProxyFallback?: boolean
}

interface CacheEntry {
  expiresAt: number
  response: ApiResponse<unknown>
}

const cache = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<ApiResponse<unknown>>>()
let lastRequestStatus: ApiRequestStatus = { kind: 'not-attempted', label: 'No request yet' }

const RATE_LIMIT_MESSAGE = 'CoinGecko public data is rate-limited right now.'
const defaultSleep = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

export function clearApiCache() {
  cache.clear()
  lastRequestStatus = { kind: 'not-attempted', label: 'No request yet' }
}

export function proxyBaseUrl(): string | undefined {
  return configuredProxyBaseUrl
}

export { normalizeProxyBaseUrl }

export function lastApiRequestStatus(): ApiRequestStatus {
  return lastRequestStatus
}

export async function getJson<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const shouldTryProxy = !options.baseUrl && Boolean(configuredProxyBaseUrl) && options.allowProxyFallback !== false
  if (shouldTryProxy) {
    try {
      const response = await getJsonAtBase<T>(path, {
        ...options,
        allowProxyFallback: false,
        baseUrl: configuredProxyBaseUrl,
      })
      lastRequestStatus = { kind: 'proxy-ok', label: 'Proxy ok' }
      return response
    } catch (error) {
      if (isAbortError(error)) throw error
      const code = error instanceof ApiError ? String(error.status || error.code) : 'unknown'
      lastRequestStatus = { kind: 'proxy-failed', label: `Proxy failed with code ${code}`, code }
      const response = await getJsonAtBase<T>(path, {
        ...options,
        allowProxyFallback: false,
        baseUrl: GECKO_TERMINAL_BASE_URL,
      })
      lastRequestStatus = { kind: 'public-fallback', label: 'Fell back to public API' }
      return response
    }
  }
  const response = await getJsonAtBase<T>(path, options)
  if (response.source === 'public') lastRequestStatus = { kind: 'public-fallback', label: 'Fell back to public API' }
  return response
}

async function getJsonAtBase<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const baseUrl = options.baseUrl ?? GECKO_TERMINAL_BASE_URL
  const source: ApiSource = configuredProxyBaseUrl && baseUrl === configuredProxyBaseUrl ? 'proxy' : 'public'
  const now = options.now ?? Date.now
  const fetcher = options.fetcher ?? fetch
  const sleep = options.sleep ?? defaultSleep
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`
  const cacheTtlMs = options.cacheTtlMs ?? PUBLIC_CACHE_TTL_MS
  if (options.signal?.aborted) throw new DOMException('The request was cancelled.', 'AbortError')
  const cached = cache.get(url)
  if (cached && cached.expiresAt > now()) return cached.response as ApiResponse<T>
  if (cached) cache.delete(url)

  const existing = inFlight.get(url)
  if (existing) return await abortable(existing as Promise<ApiResponse<T>>, options.signal)

  const request = fetchAndCache<T>(url, path, source, fetcher, now, sleep, cacheTtlMs)
  inFlight.set(url, request as Promise<ApiResponse<unknown>>)
  try {
    return await abortable(request, options.signal)
  } finally {
    if (inFlight.get(url) === request) inFlight.delete(url)
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

async function abortable<T>(request: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) return request
  if (signal.aborted) throw new DOMException('The request was cancelled.', 'AbortError')
  return await Promise.race([
    request,
    new Promise<T>((_, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('The request was cancelled.', 'AbortError')), {
        once: true,
      })
    }),
  ])
}

async function fetchAndCache<T>(
  url: string,
  path: string,
  source: ApiSource,
  fetcher: typeof fetch,
  now: () => number,
  sleep: (milliseconds: number) => Promise<void>,
  cacheTtlMs: number,
): Promise<ApiResponse<T>> {
  let response: Response | undefined
  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15_000)
    try {
      response = await fetcher(url, {
        headers: { accept: `application/json;version=${PUBLIC_API_VERSION}` },
        signal: controller.signal,
      })
    } catch {
      throw new ApiError('OFFLINE', 'Could not reach CoinGecko. Check your connection and try again.')
    } finally {
      clearTimeout(timeout)
    }
    if (response.status !== 429 || attempt === MAX_RATE_LIMIT_RETRIES) break
    await sleep(RETRY_DELAYS_MS[attempt])
  }

  if (!response) throw new ApiError('OFFLINE', 'Could not reach CoinGecko. Check your connection and try again.')
  if (!response.ok) {
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('retry-after'))
      const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 60
      throw new ApiError(
        'RATE_LIMITED',
        `${RATE_LIMIT_MESSAGE} Try again in ${seconds} seconds.`,
        response.status,
        seconds,
      )
    }
    let message = 'CoinGecko could not answer that check. Try again shortly.'
    try {
      const body = (await response.json()) as { error?: { message?: string }; status?: { error_message?: string } }
      message = body.error?.message ?? body.status?.error_message ?? message
    } catch {
      // A non-JSON body changes nothing.
    }
    throw new ApiError(`HTTP_${response.status}`, message, response.status)
  }

  const result: ApiResponse<T> = {
    data: (await response.json()) as T,
    fetchedAt: new Date(now()).toISOString(),
    source,
    upstream: path,
  }
  cache.set(url, { expiresAt: now() + cacheTtlMs, response: result })
  return result
}

export const tokenPaths = {
  info: (mint: string) => `/networks/solana/tokens/${mint}/info`,
  pools: (mint: string) => `/networks/solana/tokens/${mint}/pools`,
  token: (mint: string) => `/networks/solana/tokens/${mint}`,
  topHolders: (mint: string) => `/networks/solana/tokens/${mint}/top_holders`,
}

export const poolPaths = {
  ohlcv: (pool: string, timeframe: 'hour' | 'day') => `/networks/solana/pools/${pool}/ohlcv/${timeframe}?limit=1000`,
}

export const simplePricePaths = {
  tetherCurrency: '/simple/price?ids=tether&vs_currencies=usd,inr',
}
