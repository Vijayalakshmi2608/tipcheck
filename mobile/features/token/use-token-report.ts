import { useQuery } from '@tanstack/react-query'
import { CLAIM_WINDOWS, type Claim } from '@/features/claim/claim'
import { getJson, tokenPaths } from './api-client'
import { buildTokenReport } from './report'
import type {
  OhlcvResponse,
  TokenDataResponse,
  TokenHoldersResponse,
  TokenInfoResponse,
  TokenPoolsResponse,
} from './types'

export function useTokenReport(mint: string | undefined, claim?: Claim) {
  const claimTimeframe = claim ? CLAIM_WINDOWS[claim.window].timeframe : undefined

  return useQuery({
    enabled: Boolean(mint),
    queryKey: ['token-report', mint, claim?.window ?? null, claim?.claimedPct ?? null],
    queryFn: async () => {
      if (!mint) throw new Error('No token address')
      const [token, info, pools, holders, ohlcv, hourly] = await Promise.allSettled([
        getJson<TokenDataResponse>(tokenPaths.token(mint)),
        getJson<TokenInfoResponse>(tokenPaths.info(mint)),
        getJson<TokenPoolsResponse>(tokenPaths.pools(mint)),
        getJson<TokenHoldersResponse>(tokenPaths.holders(mint)),
        getJson<OhlcvResponse>(tokenPaths.ohlcv(mint, 'day')),
        claimTimeframe === 'hour'
          ? getJson<OhlcvResponse>(tokenPaths.ohlcv(mint, 'hour'))
          : Promise.resolve(null),
      ])

      // Token data is the spine of the card: without it there is nothing to show.
      // Everything else is optional, and buildTokenReport names what is missing.
      if (token.status === 'rejected') throw token.reason

      const hourlyResponse = hourly.status === 'fulfilled' ? hourly.value : undefined

      return buildTokenReport({
        claim,
        claimOhlcv:
          claimTimeframe === 'day'
            ? (ohlcv.status === 'fulfilled' ? ohlcv.value.data : undefined)
            : hourlyResponse?.data,
        holders: holders.status === 'fulfilled' ? holders.value.data : undefined,
        info: info.status === 'fulfilled' ? info.value.data : undefined,
        mint,
        now: Date.now(),
        ohlcv: ohlcv.status === 'fulfilled' ? ohlcv.value.data : undefined,
        pools: pools.status === 'fulfilled' ? pools.value.data : undefined,
        sources: {
          claimOhlcv: hourlyResponse ?? undefined,
          holders: holders.status === 'fulfilled' ? holders.value : undefined,
          info: info.status === 'fulfilled' ? info.value : undefined,
          ohlcv: ohlcv.status === 'fulfilled' ? ohlcv.value : undefined,
          pools: pools.status === 'fulfilled' ? pools.value : undefined,
          token: token.value,
        },
        token: token.value.data,
      })
    },
  })
}
