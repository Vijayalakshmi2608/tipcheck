import { useQuery } from '@tanstack/react-query'
import { CLAIM_WINDOWS, type Claim } from '@/features/claim/claim'
import { getJson, poolPaths, simplePricePaths, tokenPaths } from './api-client'
import { buildTokenReport } from './report'
import { usdPerInrFromStablecoin } from './price-impact'
import { toNumber } from './format'
import type {
  OhlcvResponse,
  SimplePriceResponse,
  TokenDataResponse,
  TokenInfoResponse,
  TokenPoolsResponse,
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
    queryKey: ['token-report', mint, claim?.window ?? null, claim?.claimedPct ?? null],
    queryFn: async ({ signal }) => {
      if (!mint) throw new Error('No token address')
      const now = Date.now()

      const [token, info, pools, simplePrice] = await Promise.allSettled([
        getJson<TokenDataResponse>(tokenPaths.token(mint), { signal }),
        getJson<TokenInfoResponse>(tokenPaths.info(mint), { signal }),
        getJson<TokenPoolsResponse>(tokenPaths.pools(mint), { signal }),
        getJson<SimplePriceResponse>(simplePricePaths.tetherCurrency, {
          baseUrl: 'https://api.coingecko.com/api/v3',
          signal,
        }),
      ])

      // Token data is the spine of the card: without it there is nothing to show.
      if (token.status === 'rejected') throw token.reason

      const poolsResponse = pools.status === 'fulfilled' ? pools.value : undefined
      const pool = primaryPool(poolsResponse?.data)
      const hypeWindowHours = claim ? CLAIM_WINDOWS[claim.window].hours : 24
      const hypeTimeframe = hypeWindowHours <= 24 ? 'hour' : 'day'
      const [ohlcv, hourly] = await Promise.allSettled([
        pool
          ? getJson<OhlcvResponse>(poolPaths.ohlcv(pool.attributes.address, 'day'), { signal })
          : Promise.resolve(null),
        pool && (claimTimeframe === 'hour' || hypeTimeframe === 'hour')
          ? getJson<OhlcvResponse>(poolPaths.ohlcv(pool.attributes.address, 'hour'), { signal })
          : Promise.resolve(null),
      ])

      const dailyResponse = ohlcv.status === 'fulfilled' && ohlcv.value ? ohlcv.value : undefined
      const hourlyResponse = hourly.status === 'fulfilled' && hourly.value ? hourly.value : undefined
      const infoResponse = info.status === 'fulfilled' ? info.value : undefined
      const simplePriceResponse = simplePrice.status === 'fulfilled' ? simplePrice.value : undefined
      const usdPerInr = usdPerInrFromStablecoin(
        simplePriceResponse?.data.tether?.inr,
        simplePriceResponse?.data.tether?.usd,
      )

      return buildTokenReport({
        claim,
        claimOhlcv: claimTimeframe === 'day' ? dailyResponse?.data : hourlyResponse?.data,
        hypeOhlcv: hypeTimeframe === 'hour' ? hourlyResponse?.data : dailyResponse?.data,
        info: infoResponse?.data,
        mint,
        now,
        ohlcv: dailyResponse?.data,
        pools: poolsResponse?.data,
        sources: {
          claimOhlcv: claimTimeframe === 'day' ? dailyResponse : hourlyResponse,
          hypeOhlcv: hypeTimeframe === 'hour' ? hourlyResponse : dailyResponse,
          info: infoResponse,
          ohlcv: dailyResponse,
          pools: poolsResponse,
          simplePrice: simplePriceResponse,
          token: token.value,
        },
        token: token.value.data,
        usdPerInr,
      })
    },
  })
}
