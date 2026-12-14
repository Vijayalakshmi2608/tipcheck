import { Pressable, Text, View } from 'react-native'
import { useEffect, useState } from 'react'
import { AppButton, Card } from '@/components/app-button'
import type { EvidenceRow, Flag, TokenReport, Verdict } from '@/features/token/report'
import { formatPct, formatTimestamp, formatUsd, shortAddress } from '@/features/token/format'
import {
  colors,
  fonts,
  notFinancialAdvice,
  onChainDataAttribution,
  priceDataAttribution,
  radius,
  space,
  touchTarget,
  type,
} from '@/constants/theme'

const VERDICT_STYLE = {
  cannot_verify: { color: colors.unknown, icon: '?' },
  match: { color: colors.match, icon: '✓' },
  mismatch: { color: colors.mismatch, icon: '✕' },
} as const

/** Colour is never the only signal: every verdict carries an icon and a word. */
export function VerdictBanner({ verdict, testID, label }: { verdict: Verdict; testID?: string; label?: string }) {
  const style = VERDICT_STYLE[verdict.status]
  const shown = label ?? verdict.label
  return (
    <View
      accessible
      accessibilityLabel={`${shown}. ${verdict.detail}`}
      accessibilityLiveRegion="polite"
      accessibilityRole="summary"
      style={{
        backgroundColor: colors.card,
        borderColor: style.color,
        borderRadius: radius.card,
        borderWidth: 1,
        gap: space(1),
        padding: space(2),
      }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: space(1) }}>
        <Text style={{ color: style.color, fontFamily: fonts.heading, fontSize: type.title }}>{style.icon}</Text>
        <Text style={{ color: style.color, fontFamily: fonts.heading, fontSize: type.title }}>{shown}</Text>
      </View>
      <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>{verdict.detail}</Text>
    </View>
  )
}

export function FlagsList({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) {
    return (
      <View style={{ flexDirection: 'row', gap: space(1) }}>
        <Text style={{ color: colors.match, fontFamily: fonts.body, fontSize: type.body }}>✓</Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
          No warning flags were triggered by the rules below.
        </Text>
      </View>
    )
  }
  return (
    <View style={{ gap: space(1) }}>
      {flags.map((flag) => (
        <View
          accessible
          accessibilityLabel={`Warning: ${flag.label}. ${flag.detail}`}
          key={flag.id}
          style={{
            backgroundColor: colors.card,
            borderColor: colors.unknown,
            borderRadius: radius.card,
            borderWidth: 1,
            flexDirection: 'row',
            gap: space(1),
            padding: space(1.5),
          }}
          testID={`flag-${flag.id}`}
        >
          <Text style={{ color: colors.unknown, fontFamily: fonts.heading, fontSize: type.body }}>⚠</Text>
          <View style={{ flex: 1, gap: space(0.5), minWidth: 0 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.body }}>{flag.label}</Text>
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>{flag.detail}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

export function NumberRow({ label, onPress, value }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityHint="Opens the rule, endpoint, value and timestamp behind this number"
      accessibilityLabel={`${label}: ${value}. Show evidence`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        borderBottomColor: colors.border,
        borderBottomWidth: 1,
        gap: space(1),
        minHeight: touchTarget,
        opacity: pressed ? 0.7 : 1,
        paddingVertical: space(1),
      })}
    >
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>{label}</Text>
      <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.body, minWidth: 0, width: '100%' }}>
        {value}
      </Text>
      <Text style={{ alignSelf: 'flex-end', color: colors.primary, fontFamily: fonts.body, fontSize: type.caption }}>
        Evidence ›
      </Text>
    </Pressable>
  )
}

export function Section({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <View style={{ gap: space(1) }}>
      <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
        {title}
      </Text>
      {children}
    </View>
  )
}

export function TokenHeading({ report }: { report: TokenReport }) {
  return (
    <View style={{ gap: space(0.5) }}>
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}
      >
        {report.symbol}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>{report.name}</Text>
      <Text
        accessibilityLabel={`Token address ${report.mint}`}
        style={{ color: colors.muted, fontFamily: fonts.mono, fontSize: type.caption }}
      >
        {shortAddress(report.mint, 6)}
      </Text>
    </View>
  )
}

export function Attribution({ fetchedAt, disclaimer }: { fetchedAt?: string; disclaimer?: string }) {
  return (
    <View style={{ gap: space(0.5), paddingTop: space(1) }}>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        {priceDataAttribution}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        {onChainDataAttribution}
      </Text>
      {fetchedAt ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.mono, fontSize: type.caption }}>
          Fetched {formatTimestamp(fetchedAt)}
        </Text>
      ) : null}
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>{notFinancialAdvice}</Text>
      {disclaimer && disclaimer !== notFinancialAdvice ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>{disclaimer}</Text>
      ) : null}
    </View>
  )
}

export function Skeleton({ label }: { label: string }) {
  return (
    <View
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      style={{ gap: space(1) }}
    >
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>{label}</Text>
      {[120, 72, 96, 140].map((height, index) => (
        <View key={index} style={{ backgroundColor: colors.card, borderRadius: radius.card, height, opacity: 0.6 }} />
      ))}
    </View>
  )
}

export function ErrorNotice({
  message,
  onRetry,
  retryAfterSeconds,
}: {
  message: string
  onRetry?: () => void
  retryAfterSeconds?: number
}) {
  const [remaining, setRemaining] = useState(retryAfterSeconds ?? 0)
  useEffect(() => {
    setRemaining(retryAfterSeconds ?? 0)
    if (!retryAfterSeconds || retryAfterSeconds <= 0) return
    const timer = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1_000)
    return () => clearInterval(timer)
  }, [retryAfterSeconds])
  return (
    <Card>
      <Text style={{ color: colors.mismatch, fontFamily: fonts.heading, fontSize: type.title }}>✕ Could not check</Text>
      <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>{message}</Text>
      {remaining > 0 ? (
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          Try again in {remaining} seconds.
        </Text>
      ) : null}
      {onRetry ? <AppButton disabled={remaining > 0} onPress={onRetry} title="Try again" variant="secondary" /> : null}
    </Card>
  )
}

export function MissingNotice({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null
  const holderMissing = missing.includes('top holder addresses')
  const remaining = missing.filter((item) => item !== 'top holder addresses')
  const message = holderMissing
    ? `Cannot verify: top holder addresses. Those numbers are left out rather than guessed. Reason: not returned by the data source, rate limited, or proxy unavailable.${remaining.length > 0 ? ` Cannot verify: ${remaining.join(', ')}. Those numbers are left out rather than guessed.` : ''}`
    : `Cannot verify: ${remaining.join(', ')}. Those numbers are left out rather than guessed.`
  return (
    <Text accessibilityRole="alert" style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
      ⚠ {message}
    </Text>
  )
}

export function EvidenceRowView({ row, focus }: { row: EvidenceRow; focus?: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`${row.label}: ${row.value}. Rule: ${row.rule}. Endpoint ${row.endpoint}. Fetched ${formatTimestamp(row.fetchedAt)}.`}
      style={{
        backgroundColor: colors.card,
        borderColor: focus ? colors.primary : colors.border,
        borderRadius: radius.card,
        borderWidth: 1,
        gap: space(1),
        padding: space(2),
      }}
      testID={`evidence-${row.id}`}
    >
      <View style={{ gap: space(0.5) }}>
        <Text
          style={{
            color: colors.muted,
            fontFamily: fonts.body,
            fontSize: type.body,
          }}
        >
          {row.label}
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.body, minWidth: 0 }}>
          {row.value}
        </Text>
      </View>
      <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.caption }}>Rule: {row.rule}</Text>
      <Text style={{ color: colors.primary, fontFamily: fonts.mono, fontSize: type.caption }}>{row.endpoint}</Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        Fetched {formatTimestamp(row.fetchedAt)}
      </Text>
    </View>
  )
}

/** Shown when the ticker in the tip is not the ticker at the address checked. */
export function TickerMismatch({ symbol, ticker }: { symbol: string; ticker: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`The tip says ${ticker}, but this address is ${symbol}. Check the address itself.`}
      style={{
        borderColor: colors.unknown,
        borderRadius: radius.card,
        borderWidth: 1,
        gap: space(0.5),
        padding: space(2),
      }}
      testID="ticker-mismatch"
    >
      <Text style={{ color: colors.unknown, fontFamily: fonts.heading, fontSize: type.body }}>⚠ Different ticker</Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
        The tip says ${ticker}, but this address is {symbol}. Tick symbols are copied easily; the address is what was
        checked.
      </Text>
    </View>
  )
}

export function PriceChangeLabel({ report }: { report: TokenReport }) {
  return (
    <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
      {formatUsd(report.priceUsd)} · 24h {formatPct(report.change24hPct)}
    </Text>
  )
}
