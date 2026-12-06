import { CLAIM_WINDOWS } from '@/features/claim/claim'
import { stringsFor, verdictKey, type Language } from '@/features/i18n/strings'
import type { TipLogEntry } from '@/features/log/log'
import { formatPct, formatTimestamp } from '@/features/token/format'
import type { TipCheckWidgetProps } from '../../widgets/tip-check-widget'

/**
 * Turns the newest saved check into widget props.
 *
 * Kept pure and separate from the widget itself: the widget runs in its own
 * runtime with no app state, so everything it shows is worked out here first.
 */

export const WIDGET_VERDICT_COLOR: Record<TipLogEntry['verdict'], string> = {
  cannot_verify: '#FFC857',
  match: '#3DDC97',
  mismatch: '#FF6B6B',
}

export function widgetPropsFor(entry: TipLogEntry | undefined, language: Language): TipCheckWidgetProps {
  if (!entry) {
    return {
      change: '',
      fetched: '',
      hasData: false,
      symbol: '',
      verdict: '',
      verdictColor: '#9AA8B6',
      warning: '',
    }
  }

  const strings = stringsFor(language)
  const change = entry.claim
    ? `${formatPct(entry.claim.claimedPct)} / ${CLAIM_WINDOWS[entry.claim.window].short} → ${
        entry.actualPct === undefined ? '—' : formatPct(entry.actualPct)
      }`
    : ''

  return {
    change,
    fetched: formatTimestamp(entry.createdAt),
    hasData: true,
    symbol: entry.symbol,
    verdict: strings[verdictKey(entry.verdict)],
    verdictColor: WIDGET_VERDICT_COLOR[entry.verdict],
    warning: entry.flags[0] ? `⚠ ${entry.flags[0]}` : '',
  }
}
