import { formatAge, formatPct, formatUsd, toNumber } from './format'
import {
  buildClaimVerdict,
  CLAIM_WINDOWS,
  claimSentence,
  MATCH_TOLERANCE_PCT,
  type Claim,
  type ClaimWindow,
} from '@/features/claim/claim'
import type {
  OhlcvResponse,
  TokenDataResponse,
  TokenInfoResponse,
  TokenPoolsResponse,
  TopHoldersResponse,
} from './types'
import { calculateHypeReplay, type HypeReplay } from './hype-replay'
import type { ApiSource } from './api-client'

/**
 * The thresholds that turn a number into a warning. They are named constants
 * because every one of them is shown to the user next to the value it judged.
 */
export const THRESHOLDS = {
  lowLiquidityUsd: 50_000,
  newPoolHours: 24,
  freshPoolHours: 1,
  holderConcentrationPct: 50,
} as const

export interface EvidenceRow {
  id: string
  label: string
  value: string
  /** The rule that produced this row, in plain words. */
  rule: string
  /** The public GeckoTerminal path used for this row. */
  endpoint: string
  fetchedAt: string
}

export interface Flag {
  id: 'low_liquidity' | 'new_pool' | 'fresh_pool' | 'holder_concentration'
  label: string
  detail: string
}

export type VerdictStatus = 'match' | 'mismatch' | 'cannot_verify'

export interface Verdict {
  status: VerdictStatus
  label: string
  detail: string
}

export const NO_CLAIM_VERDICT: Verdict = {
  status: 'cannot_verify',
  label: 'Cannot verify',
  detail: 'No claim was checked yet, so there is nothing to compare. Share or paste a tip to check its numbers.',
}

export interface ReportSource {
  upstream: string
  fetchedAt: string
  source: ApiSource
}

export interface ReportSources {
  token?: ReportSource
  info?: ReportSource
  pools?: ReportSource
  ohlcv?: ReportSource
  /** The hourly history, when the claim needs it and the daily one cannot answer. */
  claimOhlcv?: ReportSource
  hypeOhlcv?: ReportSource
  simplePrice?: ReportSource
  topHolders?: ReportSource
}

export interface TokenReport {
  mint: string
  name: string
  symbol: string
  priceUsd?: number
  change24hPct?: number
  change7dPct?: number
  liquidityUsd?: number
  volume24hUsd?: number
  pool?: {
    address: string
    name: string
    dex?: string
    createdAt?: string
    ageHours?: number
    reserveUsd?: number
    volume24hUsd?: number
    change24hPct?: number
  }
  top10Pct?: number
  topHolderAddresses?: string[]
  security: {
    gtScore?: number
    honeypot?: boolean | 'unknown'
    mintAuthority: AuthorityStatus
    freezeAuthority: AuthorityStatus
  }
  flags: Flag[]
  evidence: EvidenceRow[]
  /** The tip claim that was checked, when there was one. */
  claim?: Claim
  /** The change CoinGecko measured over the claimed window. */
  claimActualPct?: number
  /** Names of the data sets that could not be loaded, so the card can say so. */
  missing: string[]
  verdict: Verdict
  fetchedAt: string
  hypeReplay?: HypeReplay
  /** USD value of one INR from the keyless public simple-price bridge. */
  usdPerInr?: number
  /** The source that supplied the report's successful data. */
  dataSource: ApiSource | 'mixed'
}

export interface BuildReportInput {
  mint: string
  now: number
  token?: TokenDataResponse
  info?: TokenInfoResponse
  pools?: TokenPoolsResponse
  ohlcv?: OhlcvResponse
  /** Hourly candles for the claimed window; daily ones answer longer claims. */
  claimOhlcv?: OhlcvResponse
  hypeOhlcv?: OhlcvResponse
  usdPerInr?: number
  topHolders?: TopHoldersResponse
  claim?: Claim
  sources: ReportSources
}

export type AuthorityStatus = 'retained' | 'revoked' | 'unknown'

/** CoinGecko uses both addresses and explicit `no` values for authorities. */
export function parseAuthority(value: unknown): AuthorityStatus {
  if (value === null) return 'revoked'
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === '' || normalized === 'unknown') return 'unknown'
    if (normalized === 'no' || normalized === 'none' || normalized === 'null') return 'revoked'
    return 'retained'
  }
  return 'unknown'
}

function authorityLabel(status: AuthorityStatus): string {
  return status === 'unknown' ? 'Cannot verify' : status
}

function round(value: number, places = 1): number {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

/** Close of the newest candle against the close at or before `hours` ago. */
export function changeOverHours(ohlcvList: number[][] | undefined, hours: number, now: number): number | undefined {
  if (!ohlcvList?.length) return undefined
  const candles = ohlcvList
    .filter((candle) => candle.length >= 5 && Number.isFinite(candle[0]) && Number.isFinite(candle[4]))
    .map((candle) => ({ close: candle[4], timestamp: candle[0] }))
  const latest = candles[0]
  if (!latest || !latest.close) return undefined

  const target = now / 1000 - hours * 3_600
  const past = candles.find((candle) => candle.timestamp <= target)
  if (!past || !past.close) return undefined
  return round(((latest.close - past.close) / past.close) * 100, 2)
}

/** Close of the newest candle against the close at or before `days` ago. */
export function changeOverDays(ohlcvList: number[][] | undefined, days: number, now: number): number | undefined {
  return changeOverHours(ohlcvList, days * 24, now)
}

function primaryPool(pools: TokenPoolsResponse | undefined) {
  const list = pools?.data ?? []
  if (list.length === 0) return undefined
  return [...list].sort(
    (a, b) => (toNumber(b.attributes.reserve_in_usd) ?? 0) - (toNumber(a.attributes.reserve_in_usd) ?? 0),
  )[0]
}

export function buildTokenReport(input: BuildReportInput): TokenReport {
  const attributes = input.token?.data.attributes
  const infoAttributes = input.info?.data.attributes

  const priceUsd = toNumber(attributes?.price_usd)
  const liquidityUsd = toNumber(attributes?.total_reserve_in_usd)
  const volume24hUsd = toNumber(attributes?.volume_usd?.h24)

  const pool = primaryPool(input.pools)
  const poolAttributes = pool?.attributes
  const poolCreatedAt = poolAttributes?.pool_created_at
  const createdMs = poolCreatedAt ? Date.parse(poolCreatedAt) : Number.NaN
  const ageHours = Number.isFinite(createdMs) ? Math.max(0, (input.now - createdMs) / 3_600_000) : undefined
  const poolReserveUsd = toNumber(poolAttributes?.reserve_in_usd)
  const poolVolume24hUsd = toNumber(poolAttributes?.volume_usd?.h24)
  const poolChange24hPct = toNumber(poolAttributes?.price_change_percentage?.h24)

  // The public keyless API does not expose holder addresses. The optional proxy
  // may return both addresses and percentages; use only fields CoinGecko returned.
  const holderRows = input.topHolders?.data?.attributes?.holders
  const topHolderAddresses = holderRows
    ?.map((holder) => holder.address)
    .filter((address): address is string => Boolean(address))
  const proxyTop10Pct = holderRows
    ?.slice(0, 10)
    .map((holder) => toNumber(holder.percentage))
    .filter((percentage): percentage is number => percentage !== undefined)
  const top10Pct =
    proxyTop10Pct && proxyTop10Pct.length > 0
      ? proxyTop10Pct.reduce((total, percentage) => total + percentage, 0)
      : toNumber(infoAttributes?.holders?.distribution_percentage?.top_10)

  const change7dPct = changeOverDays(input.ohlcv?.data.attributes.ohlcv_list, 7, input.now)

  const claimWindow: (typeof CLAIM_WINDOWS)[ClaimWindow] | undefined = input.claim
    ? CLAIM_WINDOWS[input.claim.window]
    : undefined
  const claimActualPct =
    input.claim && claimWindow
      ? changeOverHours(input.claimOhlcv?.data.attributes.ohlcv_list, claimWindow.hours, input.now)
      : undefined
  const hypeWindowHours = input.claim ? CLAIM_WINDOWS[input.claim.window].hours : 24
  const hypeReplay = calculateHypeReplay(
    (input.hypeOhlcv ?? (input.claim ? input.claimOhlcv : undefined))?.data.attributes.ohlcv_list,
    hypeWindowHours,
    input.now,
  )

  const security = {
    freezeAuthority: parseAuthority(infoAttributes?.freeze_authority),
    gtScore: infoAttributes?.gt_score,
    honeypot: infoAttributes?.is_honeypot,
    mintAuthority: parseAuthority(infoAttributes?.mint_authority),
  }

  const flags: Flag[] = []
  if (liquidityUsd !== undefined && liquidityUsd < THRESHOLDS.lowLiquidityUsd) {
    flags.push({
      detail: `Total liquidity is ${formatUsd(liquidityUsd)}, under the ${formatUsd(THRESHOLDS.lowLiquidityUsd)} line. Small pools move on small trades.`,
      id: 'low_liquidity',
      label: 'Thin liquidity',
    })
  }
  if (ageHours !== undefined && ageHours < THRESHOLDS.newPoolHours) {
    flags.push({
      detail: `The largest pool was created ${formatAge(ageHours)} ago, less than ${THRESHOLDS.newPoolHours} hours. There is little history to check.`,
      id: 'new_pool',
      label: 'New pool',
    })
  }
  if (ageHours !== undefined && ageHours < THRESHOLDS.freshPoolHours) {
    flags.push({
      detail: `The largest pool is under ${formatAge(THRESHOLDS.freshPoolHours)} old. Prices from it are still settling.`,
      id: 'fresh_pool',
      label: 'Fresh-pool warning',
    })
  }
  if (top10Pct !== undefined && top10Pct >= THRESHOLDS.holderConcentrationPct) {
    flags.push({
      detail: `The top 10 holders own ${top10Pct.toFixed(1)}% of supply, at or above the ${THRESHOLDS.holderConcentrationPct}% line. A few wallets can move the price.`,
      id: 'holder_concentration',
      label: 'Concentrated ownership',
    })
  }

  const evidence: EvidenceRow[] = []
  const add = (
    id: string,
    label: string,
    value: string | undefined,
    rule: string,
    source: ReportSource | undefined,
    fallbackEndpoint: string,
  ) => {
    if (value === undefined) return
    evidence.push({
      endpoint: source?.upstream ?? fallbackEndpoint,
      fetchedAt: source?.fetchedAt ?? new Date(input.now).toISOString(),
      id,
      label,
      rule,
      value,
    })
  }

  const tokenEndpoint = `/networks/solana/tokens/${input.mint}`
  const poolOhlcvEndpoint = (timeframe: 'hour' | 'day') =>
    pool === undefined
      ? `/networks/solana/pools/{pool}/ohlcv/${timeframe}`
      : `/networks/solana/pools/${pool.attributes.address}/ohlcv/${timeframe}`
  if (input.claim && claimWindow) {
    add(
      'claim_actual',
      `Change over ${claimWindow.label}`,
      claimActualPct === undefined ? undefined : formatPct(claimActualPct),
      `${claimWindow.timeframe === 'hour' ? 'Hourly' : 'Daily'} closes: the newest close against the close at or before ${claimWindow.hours} hours ago. ${claimSentence(input.claim)} A gap of up to ${MATCH_TOLERANCE_PCT} percentage points still counts as a match.`,
      // A day-length claim reuses the daily history; an hourly one has its own source.
      input.sources.claimOhlcv ?? (claimWindow.timeframe === 'day' ? input.sources.ohlcv : undefined),
      poolOhlcvEndpoint(claimWindow.timeframe),
    )
  }
  add(
    'price',
    'Price',
    priceUsd === undefined ? undefined : formatUsd(priceUsd),
    'price_usd from the token data endpoint.',
    input.sources.token,
    tokenEndpoint,
  )
  add(
    'change24h',
    '24h price change',
    poolChange24hPct === undefined ? undefined : formatPct(poolChange24hPct),
    'price_change_percentage.h24 of the largest pool for this token.',
    input.sources.pools,
    `/networks/solana/tokens/${input.mint}/pools`,
  )
  add(
    'change7d',
    '7-day price change',
    change7dPct === undefined ? undefined : formatPct(change7dPct),
    'Newest daily close against the close at or before 7 days ago, from token OHLCV.',
    input.sources.ohlcv,
    poolOhlcvEndpoint('day'),
  )
  add(
    'hype_replay',
    'Hype Replay',
    hypeReplay === undefined
      ? undefined
      : `Peak ${formatUsd(hypeReplay.peakPrice)} · ${formatAge(hypeReplay.hoursSincePeak)} ago · current ${formatUsd(hypeReplay.currentPrice)} · drop ${formatPct(-hypeReplay.dropPct)}`,
    `Highest OHLCV candle high since the tip window began (${hypeWindowHours} hours), compared with the newest close. This replays public history; it is not a prediction.`,
    input.sources.hypeOhlcv ?? input.sources.claimOhlcv ?? input.sources.ohlcv,
    poolOhlcvEndpoint(hypeWindowHours <= 24 ? 'hour' : 'day'),
  )
  add(
    'liquidity',
    'Liquidity',
    liquidityUsd === undefined ? undefined : formatUsd(liquidityUsd),
    'total_reserve_in_usd, summed across every pool CoinGecko tracks for this token.',
    input.sources.token,
    tokenEndpoint,
  )
  add(
    'volume24h',
    '24h volume',
    volume24hUsd === undefined ? undefined : formatUsd(volume24hUsd),
    'volume_usd.h24 from the token data endpoint.',
    input.sources.token,
    tokenEndpoint,
  )
  add(
    'pool_age',
    'Largest pool age',
    ageHours === undefined ? undefined : formatAge(ageHours),
    `Now minus pool_created_at of the largest pool. A pool under ${THRESHOLDS.newPoolHours} hours old raises a flag.`,
    input.sources.pools,
    `/networks/solana/tokens/${input.mint}/pools`,
  )
  add(
    'top10',
    'Top 10 holder concentration',
    top10Pct === undefined ? undefined : `${top10Pct.toFixed(1)}%`,
    proxyTop10Pct && proxyTop10Pct.length > 0
      ? 'Sum of the percentages returned for the first ten holders by the optional CoinGecko Pro top_holders endpoint.'
      : 'Aggregate top-10 holder distribution from token info. At or above the threshold raises a flag; holder addresses are not available on the public API.',
    proxyTop10Pct && proxyTop10Pct.length > 0 ? input.sources.topHolders : input.sources.info,
    `/networks/solana/tokens/${input.mint}/info`,
  )
  add(
    'top_holders',
    'Top holder addresses',
    topHolderAddresses?.length ? `${topHolderAddresses.length} addresses` : undefined,
    'Holder addresses returned by the optional CoinGecko Pro top_holders endpoint. If the proxy is unavailable, this check is Cannot verify.',
    input.sources.topHolders,
    `/networks/solana/tokens/${input.mint}/top_holders`,
  )
  add(
    'gt_score',
    'GT score',
    security.gtScore === undefined ? undefined : String(round(security.gtScore, 1)),
    'GeckoTerminal security score from the token info endpoint. Reported as-is; TipCheck does not reinterpret it.',
    input.sources.info,
    `/networks/solana/tokens/${input.mint}/info`,
  )
  add(
    'honeypot',
    'Honeypot check',
    security.honeypot === undefined
      ? undefined
      : security.honeypot === 'unknown'
        ? 'Unknown'
        : security.honeypot
          ? 'Reported'
          : 'Not reported',
    'is_honeypot from the token info endpoint.',
    input.sources.info,
    `/networks/solana/tokens/${input.mint}/info`,
  )
  add(
    'authorities',
    'Mint & freeze authority',
    infoAttributes === undefined
      ? undefined
      : `Mint: ${authorityLabel(security.mintAuthority)} · Freeze: ${authorityLabel(security.freezeAuthority)}`,
    'mint_authority and freeze_authority from the token info endpoint. An address means retained; explicit no, none, or null means revoked; missing or unknown values cannot be verified.',
    input.sources.info,
    `/networks/solana/tokens/${input.mint}/info`,
  )

  const missing: string[] = []
  if (!input.token) missing.push('token data')
  if (!input.pools || (input.pools.data?.length ?? 0) === 0) missing.push('pools')
  if (!topHolderAddresses?.length) missing.push('top holder addresses')
  if (top10Pct === undefined) missing.push('holder concentration')
  if (security.mintAuthority === 'unknown' || security.freezeAuthority === 'unknown') {
    missing.push('mint/freeze authority (Cannot verify)')
  }
  if (!input.ohlcv || change7dPct === undefined) missing.push('price history')
  if (!input.info) missing.push('token info')
  if (input.claim && claimActualPct === undefined) missing.push('price history for the claimed window')

  const successfulSources = Object.values(input.sources)
    .filter((source): source is ReportSource => Boolean(source))
    .map((source) => source.source)
  const sourceSet = new Set(successfulSources)

  return {
    change24hPct: poolChange24hPct,
    change7dPct,
    claim: input.claim,
    claimActualPct,
    evidence,
    fetchedAt: input.sources.token?.fetchedAt ?? new Date(input.now).toISOString(),
    flags,
    liquidityUsd,
    mint: input.mint,
    missing: [...new Set(missing)],
    name: attributes?.name ?? infoAttributes?.name ?? 'Unknown token',
    pool:
      pool === undefined
        ? undefined
        : {
            address: pool.attributes.address,
            ageHours,
            change24hPct: poolChange24hPct,
            createdAt: poolCreatedAt,
            dex: pool.relationships?.dex?.data?.id,
            name: pool.attributes.name,
            reserveUsd: poolReserveUsd,
            volume24hUsd: poolVolume24hUsd,
          },
    priceUsd,
    security,
    symbol: attributes?.symbol ?? infoAttributes?.symbol ?? '???',
    top10Pct,
    topHolderAddresses,
    hypeReplay,
    usdPerInr: input.usdPerInr,
    verdict: input.claim ? buildClaimVerdict(input.claim, claimActualPct) : NO_CLAIM_VERDICT,
    volume24hUsd,
    dataSource: sourceSet.size === 1 ? (successfulSources[0] ?? 'public') : 'mixed',
  }
}
