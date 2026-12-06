/**
 * The only network client in the app: talks to the TipCheck Worker, never to
 * CoinGecko directly, so no key can end up in the bundle.
 */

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
  /** The CoinGecko path the Worker actually called, from x-tipcheck-upstream. */
  upstream: string
  /** When the Worker fetched it, from x-tipcheck-fetched-at. */
  fetchedAt: string
}

export interface RequestOptions {
  baseUrl?: string
  fetcher?: typeof fetch
}

const CONFIG_MESSAGE =
  'This build has no data service. Set EXPO_PUBLIC_API_BASE_URL to the TipCheck Worker URL and rebuild.'

export function resolveBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '')
}

export async function getJson<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const baseUrl = options.baseUrl ?? resolveBaseUrl()
  if (!baseUrl) throw new ApiError('NOT_CONFIGURED', CONFIG_MESSAGE)

  const fetcher = options.fetcher ?? fetch
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)

  let response: Response
  try {
    response = await fetcher(`${baseUrl}${path}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
  } catch {
    throw new ApiError('OFFLINE', 'Could not reach TipCheck. Check your connection and try again.')
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok) {
    let code = `HTTP_${response.status}`
    let message = 'The data service could not answer that. Try again shortly.'
    try {
      const body = (await response.json()) as { error?: { code?: string; message?: string } }
      if (body.error?.code) code = body.error.code
      if (body.error?.message) message = body.error.message
    } catch {
      // A non-JSON body changes nothing: the status already says it failed.
    }
    throw new ApiError(code, message, response.status)
  }

  const data = (await response.json()) as T
  return {
    data,
    fetchedAt: response.headers.get('x-tipcheck-fetched-at') ?? new Date().toISOString(),
    upstream: response.headers.get('x-tipcheck-upstream') ?? path,
  }
}

/** The token paths the Worker allowlists. */
export const tokenPaths = {
  holders: (mint: string) => `/v1/token/${mint}/holders`,
  info: (mint: string) => `/v1/token/${mint}/info`,
  ohlcv: (mint: string, timeframe: 'hour' | 'day') => `/v1/token/${mint}/ohlcv?timeframe=${timeframe}`,
  pools: (mint: string) => `/v1/token/${mint}/pools`,
  token: (mint: string) => `/v1/token/${mint}`,
}
