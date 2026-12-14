import { formatAge } from './format'

export interface HypeReplayPoint {
  timestamp: number
  price: number
}

export interface HypeReplay {
  windowHours: number
  points: HypeReplayPoint[]
  peakPrice: number
  peakAt: string
  hoursSincePeak: number
  currentPrice: number
  currentAt: string
  dropPct: number
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function round(value: number, places = 2) {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

/**
 * Finds the highest OHLCV high and newest close in the requested window.
 * Candles are returned newest-first by GeckoTerminal, but ordering is made
 * explicit so this stays correct if the API changes its ordering.
 */
export function calculateHypeReplay(
  ohlcvList: number[][] | undefined,
  windowHours: number,
  now: number,
): HypeReplay | undefined {
  if (!ohlcvList?.length || !finite(windowHours) || windowHours <= 0) return undefined
  const nowSeconds = now / 1000
  const cutoff = nowSeconds - windowHours * 3_600
  const candles = ohlcvList
    .filter(
      (candle) =>
        candle.length >= 5 &&
        finite(candle[0]) &&
        finite(candle[2]) &&
        finite(candle[4]) &&
        candle[0] >= cutoff &&
        candle[0] <= nowSeconds + 3_600,
    )
    .map((candle) => ({ timestamp: candle[0], high: candle[2], close: candle[4] }))
    .sort((a, b) => a.timestamp - b.timestamp)

  if (candles.length === 0) return undefined
  const peak = candles.reduce((best, candle) => (candle.high > best.high ? candle : best), candles[0])
  const current = candles[candles.length - 1].close
  const dropPct = peak.high > 0 ? Math.max(0, round(((peak.high - current) / peak.high) * 100)) : undefined
  if (dropPct === undefined) return undefined

  // Keep the chart small while preserving the first, last, and peak candles.
  const step = Math.max(1, Math.ceil(candles.length / 24))
  const sampled = candles.filter((_, index) => index % step === 0 || index === candles.length - 1 || _ === peak)

  return {
    currentAt: new Date(candles[candles.length - 1].timestamp * 1000).toISOString(),
    currentPrice: current,
    dropPct,
    hoursSincePeak: Math.max(0, (nowSeconds - peak.timestamp) / 3_600),
    peakAt: new Date(peak.timestamp * 1000).toISOString(),
    peakPrice: peak.high,
    points: sampled.map(({ close, timestamp }) => ({ price: close, timestamp })),
    windowHours,
  }
}

export function hypeReplaySummary(replay: HypeReplay | undefined): string {
  if (!replay) return 'Cannot verify'
  return `Peak ${replay.peakPrice} · ${formatAge(replay.hoursSincePeak)} ago · current ${replay.currentPrice} · drop ${replay.dropPct}%`
}
