import { DEFAULT_CLAIM_WINDOW, type Claim, type ClaimWindow } from './claim'

/**
 * Pulls a claim out of a tip, on the device.
 *
 * Nothing leaves the phone here: the text the user pasted or shared is read
 * with patterns, and the Confirm screen shows every field so the user can fix
 * anything that was read wrongly before the check runs.
 */

const MINT_PATTERN = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
const TICKER_PATTERN = /\$([A-Za-z][A-Za-z0-9]{1,9})\b/g
const PERCENT_PATTERN = /([+-]?\d+(?:[.,]\d+)?)\s*(?:%|percent\b)/gi

const WINDOW_PATTERNS: Array<{ pattern: RegExp; window: ClaimWindow }> = [
  { pattern: /\b(?:last|past)\s+hour\b|\b1\s*h(?:ou)?r\b|\b1h\b/i, window: '1h' },
  {
    pattern: /\btoday\b|\byesterday\b|\b24\s*h(?:ou)?rs?\b|\b(?:last|past)\s+day\b|\b24h\b/i,
    window: '24h',
  },
  {
    pattern: /\bthis week\b|\b(?:last|past)\s+week\b|\b7\s*days?\b|\bweekly\b|\b7d\b/i,
    window: '7d',
  },
  {
    pattern: /\bthis month\b|\b(?:last|past)\s+month\b|\b30\s*days?\b|\bmonthly\b|\b30d\b/i,
    window: '30d',
  },
]

const URGENCY_PATTERNS: RegExp[] = [
  /\b(?:buy|act|get in|ape)\s+now\b/i,
  /\blast chance\b/i,
  /\b(?:do not|don['’]t)\s+miss\b/i,
  /\bhurry\b/i,
  /\bbefore it(?:['’]s| is) too late\b/i,
  /\bguaranteed\b/i,
  /\brisk[- ]free\b/i,
  /\bmoonshot\b/i,
  /\b\d+\s*x\b/i,
  /\bonly \d+ spots?\b/i,
]

export interface ExtractedTip {
  /** Every Solana address in the text, in the order it appears. */
  mints: string[]
  /** $TICKER mentions, uppercased and de-duplicated. */
  tickers: string[]
  /** The change the tip states, signed, or undefined when it states none. */
  claimedPct?: number
  /** The window the tip names, or the default when it names none. */
  window: ClaimWindow
  windowStated: boolean
  /** Phrases written to rush the reader, quoted exactly as they appear. */
  urgency: string[]
  text: string
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)]
}

const FALL_WORDS =
  /\b(down|dump(?:ed|ing|s)?|drop(?:ped|ping|s)?|fell|fall(?:ing)?|crash(?:ed|ing|es)?|lost|lose|losing|plunge[ds]?|tank(?:ed|ing)?|bearish)\b/i

/**
 * "40%" is a rise by convention, but "dumped 25%" is a fall: the direction is
 * in the words around the number, so they are read too.
 */
function parsePercent(text: string): number | undefined {
  for (const match of text.matchAll(PERCENT_PATTERN)) {
    const value = Number(match[1].replace(',', '.'))
    if (!Number.isFinite(value)) continue
    // An explicit sign already says which way it went.
    if (/^[+-]/.test(match[1]) || value === 0) return value

    const start = match.index ?? 0
    const before = text.slice(Math.max(0, start - 30), start)
    const after = text.slice(start + match[0].length, start + match[0].length + 24)
    if (FALL_WORDS.test(before) || FALL_WORDS.test(after)) return -Math.abs(value)
    return value
  }
  return undefined
}

function parseWindow(text: string): { stated: boolean; window: ClaimWindow } {
  for (const { pattern, window } of WINDOW_PATTERNS) {
    if (pattern.test(text)) return { stated: true, window }
  }
  return { stated: false, window: DEFAULT_CLAIM_WINDOW }
}

function parseUrgency(text: string): string[] {
  const found: string[] = []
  for (const pattern of URGENCY_PATTERNS) {
    const match = text.match(pattern)
    if (match?.[0]) found.push(match[0].trim())
  }
  return unique(found).slice(0, 5)
}

export function extractTip(text: string): ExtractedTip {
  const clean = text.trim()
  const { stated, window } = parseWindow(clean)

  return {
    claimedPct: parsePercent(clean),
    mints: unique([...clean.matchAll(MINT_PATTERN)].map((match) => match[0])),
    text: clean,
    tickers: unique(
      [...clean.matchAll(TICKER_PATTERN)].map((match) => match[1].toUpperCase()),
    ),
    urgency: parseUrgency(clean),
    window,
    windowStated: stated,
  }
}

/** The claim worth checking, or undefined when the tip states no percentage. */
export function claimFromExtracted(tip: ExtractedTip): Claim | undefined {
  if (tip.claimedPct === undefined) return undefined
  return { claimedPct: tip.claimedPct, window: tip.window }
}
