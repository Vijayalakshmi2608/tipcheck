/**
 * The slice of CoinGecko's Onchain responses TipCheck reads.
 *
 * Field names come from the published OpenAPI schemas for
 * /onchain/networks/{network}/tokens/{address}, .../info, .../pools,
 * .../top_holders and .../ohlcv/{timeframe}. Everything numeric arrives as a
 * string, so parsing happens in one place (see report.ts).
 */

export interface TokenDataResponse {
  data: {
    id: string
    type: string
    attributes: {
      address: string
      name: string
      symbol: string
      decimals: number
      image_url: string | null
      coingecko_coin_id: string | null
      total_supply: string
      price_usd: string | null
      fdv_usd: string | null
      total_reserve_in_usd: string
      volume_usd: { h24: string }
      market_cap_usd: string | null
      last_trade_timestamp?: string
      launchpad_details?: {
        graduation_percentage?: number
        completed?: boolean
        completed_at?: string | null
      }
    }
  }
}

export interface TokenInfoResponse {
  data: {
    id: string
    type: string
    attributes: {
      address: string
      name: string
      symbol: string
      decimals: number
      image_url: string | null
      coingecko_coin_id: string | null
      gt_score?: number
      gt_score_details?: {
        pool?: number
        transaction?: number
        creation?: number
        info?: number
        holders?: number
      }
      gt_verified?: boolean
      /** Distribution keys vary by chain; Solana reports top_10. */
      holders?: {
        count?: number
        distribution_percentage?: Record<string, string>
      }
      mint_authority?: string | null
      freeze_authority?: string | null
      is_honeypot?: boolean | 'unknown'
      websites?: string[]
      twitter_handle?: string | null
      telegram_handle?: string | null
      description?: string | null
    }
  }
}

export interface PoolAttributes {
  address: string
  name: string
  pool_created_at: string
  base_token_price_usd: string
  quote_token_price_usd: string
  reserve_in_usd: string | null
  fdv_usd: string | null
  market_cap_usd: string | null
  price_change_percentage: { m5?: string; m15?: string; m30?: string; h1?: string; h6?: string; h24?: string }
  volume_usd: { m5?: string; m15?: string; m30?: string; h1?: string; h6?: string; h24?: string }
  last_trade_timestamp?: string
}

export interface TokenPoolsResponse {
  data: Array<{
    id: string
    type: string
    attributes: PoolAttributes
    relationships?: { base_token?: { data?: { id?: string } }; dex?: { data?: { id?: string } } }
  }>
}

export interface TokenHoldersResponse {
  data: {
    id: string
    type: string
    attributes: {
      last_updated_at: string
      holders: Array<{
        rank: number
        address: string
        label: string | null
        amount: string
        percentage: string
        value: string
      }>
    }
  }
}

export interface OhlcvResponse {
  data: {
    id: string
    type: string
    attributes: {
      /** [timestamp, open, high, low, close, volume], newest first. */
      ohlcv_list: number[][]
    }
  }
  meta?: {
    base?: { name?: string; symbol?: string; address?: string }
    quote?: { name?: string; symbol?: string; address?: string }
  }
}
