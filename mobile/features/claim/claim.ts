import { formatPct } from '@/features/token/format'
import type { Verdict } from '@/features/token/report'

/**
 * A tip's claim: how much it says the price moved, and over what window.
 *
 * The verdict is only ever "matches", "does not match" or "cannot verify".
 * TipCheck compares the claim with CoinGecko's price history. It never says a
 * token is safe, a scam, or worth buying or selling.
 */

export type ClaimWindow = '1h' | '24h' | '7d' | '30d'

export const CLAIM_WINDOWS: Record<
  ClaimWindow,
  { hours: number; label: string; short: string; timeframe: 'hour' | 'day' }
> = {
  '1h': { hours: 1, label: 'the last hour', short: '1h', timeframe: 'hour' },
  '24h': { hours: 24, label: 'the last 24 hours', short: '24h', timeframe: 'hour' },
  '7d': { hours: 168, label: 'the last 7 days', short: '7d', timeframe: 'day' },
  '30d': { hours: 720, label: 'the last 30 days', short: '30d', timeframe: 'day' },
}

export const CLAIM_WINDOW_ORDER: ClaimWindow[] = ['1h', '24h', '7d', '30d']

/** Used when a tip states a change but names no window. */
export const DEFAULT_CLAIM_WINDOW: ClaimWindow = '24h'

/** How far the claim may sit from the real change and still count as a match. */
export const MATCH_TOLERANCE_PCT = 10

export interface Claim {
  /** Signed percentage the tip states. -25 means the tip says it fell 25%. */
  claimedPct: number
  window: ClaimWindow
}

export function isClaimWindow(value: unknown): value is ClaimWindow {
  return value === '1h' || value === '24h' || value === '7d' || value === '30d'
}

/**
 * A claim from two route params. An empty or unreadable percentage means the
 * tip made no claim, which is different from a claim of zero.
 */
export function claimFromParams(claimPct?: string, window?: string): Claim | undefined {
  if (!claimPct) return undefined
  const value = Number(claimPct)
  if (!Number.isFinite(value)) return undefined
  return { claimedPct: value, window: isClaimWindow(window) ? window : DEFAULT_CLAIM_WINDOW }
}

export function claimSentence(claim: Claim): string {
  return `The tip claims ${formatPct(claim.claimedPct)} over ${CLAIM_WINDOWS[claim.window].label}.`
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Compares the claim with the change CoinGecko measured over the same window.
 * `actualPct` is undefined when the history does not reach back that far, which
 * is a "cannot verify" rather than a guess.
 */
export function buildClaimVerdict(claim: Claim, actualPct: number | undefined): Verdict {
  const sentence = claimSentence(claim)

  if (actualPct === undefined) {
    return {
      detail: `${sentence} CoinGecko has no price history reaching back over ${CLAIM_WINDOWS[claim.window].label} for this token, so the claim cannot be checked.`,
      label: 'Cannot verify',
      status: 'cannot_verify',
    }
  }

  const gap = round1(Math.abs(claim.claimedPct - actualPct))
  const measured = `CoinGecko shows ${formatPct(actualPct)} over the same window.`

  if (gap <= MATCH_TOLERANCE_PCT) {
    return {
      detail: `${sentence} ${measured} The gap is ${gap} percentage points, within the ${MATCH_TOLERANCE_PCT}-point tolerance.`,
      label: 'Matches the data',
      status: 'match',
    }
  }

  return {
    detail: `${sentence} ${measured} The gap is ${gap} percentage points, more than the ${MATCH_TOLERANCE_PCT}-point tolerance.`,
    label: 'Does not match',
    status: 'mismatch',
  }
}
