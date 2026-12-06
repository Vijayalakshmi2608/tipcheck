import { useQuery } from '@tanstack/react-query'
import { CLAIM_WINDOWS, type Claim } from '@/features/claim/claim'
import { getJson, poolPaths, tokenPaths } from './api-client'
import { buildTokenReport } from './report'
import { toNumber } from './format'
import type { OhlcvResponse, TokenDataResponse, TokenInfoResponse, TokenPoolsResponse } from './types'

function primaryPool(response: TokenPoolsResponse | undefined) {
  return [...(response?.data ?? [])].sort(
    (a, b) => (toNumber(b.attributes.reserve_in_usd) ?? 0) - (toNumber(a.attributes.reserve_in_usd) ?? 0),
  )[0]
}

export function useTokenReport(mint: string | undefined, claim?: Claim) {
  const claimTimeframe = claim ? CLAIM_WINDOWS[claim.window].timeframe : undefined

  return useQuery({
    enabled: Boolean(mint),
    queryKey: ['token-report', mint, claim?.window ?? null, claim?.claimedPct ?? null],
    queryFn: async () => {
      if (!mint) throw new Error('No token address')

      const [token, info, pools] = await Promise.allSettled([
        getJson<TokenDataResponse>(tokenPaths.token(mint)),
        getJson<TokenInfoResponse>(tokenPaths.info(mint)),
        getJson<TokenPoolsResponse>(tokenPaths.pools(mint)),
      ])

      // Token data is the spine of the card: without it there is nothing to show.
      if (token.status === 'rejected') throw token.reason

      const poolsResponse = pools.status === 'fulfilled' ? pools.value : undefined
      const pool = primaryPool(poolsResponse?.data)
      const [ohlcv, hourly] = await Promise.allSettled([
        pool ? getJson<OhlcvResponse>(poolPaths.ohlcv(pool.attributes.address, 'day')) : Promise.resolve(null),
        claimTimeframe === 'hour' && pool
          ? getJson<OhlcvResponse>(poolPaths.ohlcv(pool.attributes.address, 'hour'))
          : Promise.resolve(null),
      ])

      const dailyResponse = ohlcv.status === 'fulfilled' && ohlcv.value ? ohlcv.value : undefined
      const hourlyResponse = hourly.status === 'fulfilled' && hourly.value ? hourly.value : undefined
      const infoResponse = info.status === 'fulfilled' ? info.value : undefined

      return buildTokenReport({
        claim,
        claimOhlcv: claimTimeframe === 'day' ? dailyResponse?.data : hourlyResponse?.data,
        info: infoResponse?.data,
        mint,
        now: Date.now(),
        ohlcv: dailyResponse?.data,
        pools: poolsResponse?.data,
        sources: {
          claimOhlcv: claimTimeframe === 'day' ? dailyResponse : hourlyResponse,
          info: infoResponse,
          ohlcv: dailyResponse,
          pools: poolsResponse,
          token: token.value,
        },
        token: token.value.data,
      })
    },
  })
}
