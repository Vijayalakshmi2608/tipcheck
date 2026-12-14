import { useQuery } from '@tanstack/react-query'
import { CLAIM_WINDOWS, type Claim } from '@/features/claim/claim'
import { getJson, MINT_CACHE_TTL_MS, poolPaths, proxyBaseUrl, tokenPaths } from './api-client'
import { buildTokenReport } from './report'
import { toNumber } from './format'
import type {
  OhlcvResponse,
  TokenDataResponse,
  TokenInfoResponse,
  TokenPoolsResponse,
  TopHoldersResponse,
} from './types'

function primaryPool(response: TokenPoolsResponse | undefined) {
  return [...(response?.data ?? [])].sort(
    (a, b) => (toNumber(b.attributes.reserve_in_usd) ?? 0) - (toNumber(a.attributes.reserve_in_usd) ?? 0),
  )[0]
}

export function useTokenReport(mint: string | undefined, claim?: Claim) {
  const claimTimeframe = claim ? CLAIM_WINDOWS[claim.window].timeframe : undefined

  return useQuery({
    enabled: Boolean(mint),
    queryFn: async ({ signal }) => {
      if (!mint) throw new Error('No token address')
      const now = Date.now()
      const requestOptions = { cacheTtlMs: MINT_CACHE_TTL_MS, signal }
      const [token, info, pools, topHolders] = await Promise.allSettled([
        getJson<TokenDataResponse>(tokenPaths.token(mint), requestOptions),
        getJson<TokenInfoResponse>(tokenPaths.info(mint), requestOptions),
        getJson<TokenPoolsResponse>(tokenPaths.pools(mint), requestOptions),
        proxyBaseUrl()
          ? getJson<TopHoldersResponse>(tokenPaths.topHolders(mint), {
              ...requestOptions,
              baseUrl: proxyBaseUrl(),
            })
          : Promise.resolve(undefined),
      ])

      if (token.status === 'rejected') throw token.reason
      const poolsResponse = pools.status === 'fulfilled' ? pools.value : undefined
      const pool = primaryPool(poolsResponse?.data)
      const [ohlcv, hourly] = await Promise.allSettled([
        pool
          ? getJson<OhlcvResponse>(poolPaths.ohlcv(pool.attributes.address, 'day'), requestOptions)
          : Promise.resolve(null),
        pool && claimTimeframe === 'hour'
          ? getJson<OhlcvResponse>(poolPaths.ohlcv(pool.attributes.address, 'hour'), requestOptions)
          : Promise.resolve(null),
      ])

      const dailyResponse = ohlcv.status === 'fulfilled' && ohlcv.value ? ohlcv.value : undefined
      const hourlyResponse = hourly.status === 'fulfilled' && hourly.value ? hourly.value : undefined
      const infoResponse = info.status === 'fulfilled' ? info.value : undefined
      const topHoldersResponse = topHolders.status === 'fulfilled' ? topHolders.value : undefined

      return buildTokenReport({
        claim,
        claimOhlcv: claimTimeframe === 'day' ? dailyResponse?.data : hourlyResponse?.data,
        hypeOhlcv: claim ? (claimTimeframe === 'hour' ? hourlyResponse?.data : dailyResponse?.data) : undefined,
        info: infoResponse?.data,
        mint,
        now,
        ohlcv: dailyResponse?.data,
        pools: poolsResponse?.data,
        sources: {
          claimOhlcv: claimTimeframe === 'day' ? dailyResponse : hourlyResponse,
          hypeOhlcv: claim ? (claimTimeframe === 'hour' ? hourlyResponse : dailyResponse) : undefined,
          info: infoResponse,
          ohlcv: dailyResponse,
          pools: poolsResponse,
          topHolders: topHoldersResponse,
          token: token.value,
        },
        token: token.value.data,
        topHolders: topHoldersResponse?.data,
      })
    },
    queryKey: ['token-report', mint, claim?.window ?? null, claim?.claimedPct ?? null],
    staleTime: MINT_CACHE_TTL_MS,
  })
}
