import { CLAIM_WINDOWS, type Claim } from '@/features/claim/claim'
import { stringsFor, verdictKey, type Language } from '@/features/i18n/strings'
import { formatAge, formatPct, formatTimestamp, formatUsd } from '@/features/token/format'
import type { HypeReplay } from '@/features/token/hype-replay'
import { calculateExitEstimate } from '@/features/token/price-impact'
import type { VerdictStatus } from '@/features/token/report'

export interface CardTextInput {
  symbol: string
  name: string
  verdict: VerdictStatus
  claim?: Claim
  actualPct?: number
  flags: string[]
  fetchedAt: string
  language: Language
  hypeReplay?: HypeReplay
  liquidityUsd?: number
  usdPerInr?: number
}

/**
 * The share card as text: the same lines the card shows, with the two notices
 * that have to travel with CoinGecko data, and a clear statement of what was
 * and was not checked.
 */
export function buildCardText(input: CardTextInput): string {
  const strings = stringsFor(input.language)
  const lines = [`TipCheck · ${input.symbol}`, input.name, '', strings[verdictKey(input.verdict)], '']

  if (input.claim) {
    const window = CLAIM_WINDOWS[input.claim.window].short
    lines.push(`${strings.tipClaims}: ${formatPct(input.claim.claimedPct)} / ${window}`)
    if (input.actualPct !== undefined) {
      lines.push(`${strings.coinGeckoShows}: ${formatPct(input.actualPct)} / ${window}`)
    }
  }

  lines.push('')
  if (input.hypeReplay) {
    lines.push(`${strings.hypeReplay}:`)
    lines.push(`${strings.peakPrice}: ${formatUsd(input.hypeReplay.peakPrice)}`)
    lines.push(`${strings.timeSincePeak}: ${formatAge(input.hypeReplay.hoursSincePeak)} ago`)
    lines.push(`${strings.currentPrice}: ${formatUsd(input.hypeReplay.currentPrice)}`)
    lines.push(`${strings.dropFromPeak}: ${formatPct(-input.hypeReplay.dropPct)}`)
  } else {
    lines.push(`${strings.hypeReplay}: ${strings.cannotVerify}`)
  }

  const exit = calculateExitEstimate(1_000, input.usdPerInr, input.liquidityUsd)
  lines.push(
    `${strings.rupeeExitTest}: ₹1,000 → ${exit.amountUsd === undefined ? strings.cannotVerify : formatUsd(exit.amountUsd)}; ${strings.estimatedImpact}: ${exit.impactPct === undefined ? strings.cannotVerify : `~${exit.impactPct.toFixed(2)}%`}. ${strings.estimateNotGuarantee}.`,
  )

  if (input.flags.length > 0) {
    lines.push(`${strings.warnings}:`)
    for (const flag of input.flags) lines.push(`• ${flag}`)
  } else {
    lines.push(`${strings.warnings}: ✓`)
  }

  lines.push(
    '',
    `${strings.fetched}: ${formatTimestamp(input.fetchedAt)}`,
    'Data provided by Coingecko (https://www.coingecko.com/)',
    'On-chain data provided by GeckoTerminal (https://www.geckoterminal.com/)',
    'Not financial advice',
  )
  if (input.language !== 'en') lines.push(strings.notFinancialAdvice)

  return lines.join('\n')
}
