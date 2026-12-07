/**
 * Direct client for CoinGecko's public GeckoTerminal API.
 *
 * This API is keyless. The app deliberately sends no CoinGecko credential.
 */

export const GECKO_TERMINAL_BASE_URL = 'https://api.geckoterminal.com/api/v2'
export const PUBLIC_CACHE_TTL_MS = 60_000
const MAX_RATE_LIMIT_RETRIES = 2
const RETRY_DELAYS_MS = [250, 750]
const PUBLIC_API_VERSION = '20230203'

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number = 0,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface ApiResponse<T> {
  data: T
  /** The public GeckoTerminal path used for this response. */
  upstream: string
  /** Client fetch time; the public API does not provide a TipCheck timestamp header. */
  fetchedAt: string
}

export interface RequestOptions {
  baseUrl?: string
  fetcher?: typeof fetch
  now?: () => number
  sleep?: (milliseconds: number) => Promise<void>
  signal?: AbortSignal
}

interface CacheEntry {
  expiresAt: number
  response: ApiResponse<unknown>
}

const cache = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<ApiResponse<unknown>>>()

const RATE_LIMIT_MESSAGE =
  'CoinGecko public data is rate-limited right now. Please wait about a minute before trying again.'

const defaultSleep = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

export function clearApiCache() {
  cache.clear()
}

export async function getJson<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const baseUrl = options.baseUrl ?? GECKO_TERMINAL_BASE_URL
  const now = options.now ?? Date.now
  const fetcher = options.fetcher ?? fetch
  const sleep = options.sleep ?? defaultSleep
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`
  if (options.signal?.aborted) throw new DOMException('The request was cancelled.', 'AbortError')
  const cached = cache.get(url)

  if (cached && cached.expiresAt > now()) {
    return cached.response as ApiResponse<T>
  }
  if (cached) cache.delete(url)

  const existing = inFlight.get(url)
  if (existing) return await abortable(existing as Promise<ApiResponse<T>>, options.signal)

  const request = fetchAndCache<T>(url, path, fetcher, now, sleep)
  inFlight.set(url, request as Promise<ApiResponse<unknown>>)
  try {
    return await abortable(request, options.signal)
  } finally {
    if (inFlight.get(url) === request) inFlight.delete(url)
  }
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
  fetcher: typeof fetch,
  now: () => number,
  sleep: (milliseconds: number) => Promise<void>,
): Promise<ApiResponse<T>> {
  let response: Response | undefined
  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15_000)
    try {
      response = await fetcher(url, {
        headers: {
          accept: `application/json;version=${PUBLIC_API_VERSION}`,
        },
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
    if (response.status === 429) throw new ApiError('RATE_LIMITED', RATE_LIMIT_MESSAGE, response.status)
    let message = 'CoinGecko could not answer that check. Try again shortly.'
    try {
      const body = (await response.json()) as { error?: { message?: string }; status?: { error_message?: string } }
      message = body.error?.message ?? body.status?.error_message ?? message
    } catch {
      // A non-JSON body changes nothing: the status already says it failed.
    }
    throw new ApiError(`HTTP_${response.status}`, message, response.status)
  }

  const result: ApiResponse<T> = {
    data: (await response.json()) as T,
    fetchedAt: new Date(now()).toISOString(),
    upstream: path,
  }
  cache.set(url, { expiresAt: now() + PUBLIC_CACHE_TTL_MS, response: result })
  return result
}

/** Public GeckoTerminal paths used by the app. */
export const tokenPaths = {
  info: (mint: string) => `/networks/solana/tokens/${mint}/info`,
  pools: (mint: string) => `/networks/solana/tokens/${mint}/pools`,
  token: (mint: string) => `/networks/solana/tokens/${mint}`,
}

export const poolPaths = {
  ohlcv: (pool: string, timeframe: 'hour' | 'day') => `/networks/solana/pools/${pool}/ohlcv/${timeframe}?limit=1000`,
}

/** Keyless public CoinGecko simple-price bridge for the rupee selector. */
export const simplePricePaths = {
  tetherCurrency: '/simple/price?ids=tether&vs_currencies=usd,inr',
}
