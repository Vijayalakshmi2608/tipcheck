import { memo, useMemo, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { coingeckoAttribution, colors, fonts, radius, space, touchTarget, type } from '@/constants/theme'
import { stringsFor, type Language } from '@/features/i18n/strings'
import { formatAge, formatPct, formatUsd } from '../format'
import { calculateExitEstimate, constantProductPriceImpactPct } from '../price-impact'
import type { HypeReplay } from '../hype-replay'

export const HypeReplayCard = memo(function HypeReplayCard({
  language,
  replay,
}: {
  language: Language
  replay?: HypeReplay
}) {
  const strings = stringsFor(language)
  if (!replay) {
    return (
      <View
        style={{
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radius.card,
          borderWidth: 1,
          gap: space(1),
          padding: space(2),
        }}
      >
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
          {strings.hypeReplay}
        </Text>
        <Text accessibilityRole="alert" style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.cannotVerify}: price history is unavailable for this window.
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {coingeckoAttribution}
        </Text>
      </View>
    )
  }

  const prices = replay.points.map((point) => point.price)
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  const span = Math.max(0.00000001, maximum - minimum)

  return (
    <View
      accessible
      accessibilityLabel={`${strings.hypeReplay}. ${strings.peakPrice} ${formatUsd(replay.peakPrice)}. ${strings.currentPrice} ${formatUsd(replay.currentPrice)}. ${strings.dropFromPeak} ${formatPct(-replay.dropPct)}.`}
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
        borderRadius: radius.card,
        borderWidth: 1,
        gap: space(1),
        padding: space(2),
      }}
      testID="hype-replay"
    >
      <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>{strings.hypeReplay}</Text>
      <View
        accessibilityLabel="OHLCV close chart"
        style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 3, height: 72 }}
      >
        {replay.points.map((point) => (
          <View
            key={point.timestamp}
            style={{
              backgroundColor: colors.primary,
              borderRadius: 2,
              flex: 1,
              height: `${Math.max(8, ((point.price - minimum) / span) * 100)}%`,
            }}
          />
        ))}
      </View>
      <View style={{ gap: space(0.5) }}>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.peakPrice}: {formatUsd(replay.peakPrice)}
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.timeSincePeak}: {formatAge(replay.hoursSincePeak)} ago
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.currentPrice}: {formatUsd(replay.currentPrice)}
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.dropFromPeak}: {formatPct(-replay.dropPct)}
        </Text>
      </View>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        {coingeckoAttribution}
      </Text>
    </View>
  )
})

export const RupeeExitCard = memo(function RupeeExitCard({
  language,
  liquidityUsd,
  usdPerInr,
}: {
  language: Language
  liquidityUsd?: number
  usdPerInr?: number
}) {
  const strings = stringsFor(language)
  const [selected, setSelected] = useState('1000')
  const [custom, setCustom] = useState('')
  const [usdOverride, setUsdOverride] = useState('')
  const isCustom = selected === 'custom'
  const amountInr = isCustom ? Number(custom) : Number(selected)
  const estimate = useMemo(() => {
    const calculated = calculateExitEstimate(amountInr, usdPerInr, liquidityUsd)
    if (calculated.amountUsd !== undefined) return calculated
    const fallbackUsd = Number(usdOverride)
    return {
      amountUsd: Number.isFinite(fallbackUsd) && fallbackUsd > 0 ? fallbackUsd : undefined,
      impactPct: undefined,
    }
  }, [amountInr, custom, liquidityUsd, selected, usdOverride, usdPerInr])
  const impact =
    estimate.amountUsd !== undefined && liquidityUsd !== undefined && liquidityUsd >= 50_000
      ? constantProductPriceImpactPct(estimate.amountUsd, liquidityUsd)
      : undefined

  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
        borderRadius: radius.card,
        borderWidth: 1,
        gap: space(1),
        padding: space(2),
      }}
      testID="rupee-exit-test"
    >
      <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
        {strings.rupeeExitTest}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        Constant-product approximation using the main pool's reserve. {strings.estimateNotGuarantee}.
      </Text>
      <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
        {strings.rupeeAmount}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
        {['1000', '10000', 'custom'].map((value) => {
          const active = selected === value
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setSelected(value)}
              style={{
                alignItems: 'center',
                backgroundColor: active ? colors.primary : colors.cardRaised,
                borderColor: active ? colors.primary : colors.border,
                borderRadius: radius.pill,
                borderWidth: 1,
                justifyContent: 'center',
                minHeight: touchTarget,
                paddingHorizontal: space(1.5),
              }}
            >
              <Text
                style={{ color: active ? colors.onPrimary : colors.text, fontFamily: fonts.body, fontSize: type.body }}
              >
                {value === 'custom' ? 'Custom' : `₹${Number(value).toLocaleString('en-IN')}`}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {isCustom ? (
        <TextInput
          accessibilityLabel="Custom rupee amount"
          keyboardType="decimal-pad"
          onChangeText={setCustom}
          placeholder="₹ amount"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: colors.border,
            borderRadius: radius.card,
            borderWidth: 1,
            color: colors.text,
            minHeight: touchTarget,
            paddingHorizontal: space(1),
          }}
          value={custom}
        />
      ) : null}
      {usdPerInr === undefined ? (
        <TextInput
          accessibilityLabel={strings.enterUsd}
          keyboardType="decimal-pad"
          onChangeText={setUsdOverride}
          placeholder={strings.enterUsd}
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: colors.border,
            borderRadius: radius.card,
            borderWidth: 1,
            color: colors.text,
            minHeight: touchTarget,
            paddingHorizontal: space(1),
          }}
          value={usdOverride}
        />
      ) : null}
      <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
        {strings.usdEquivalent}:{' '}
        {estimate.amountUsd === undefined ? strings.cannotVerify : formatUsd(estimate.amountUsd)}
      </Text>
      <Text
        accessibilityRole="alert"
        style={{
          color: impact === undefined ? colors.unknown : colors.primary,
          fontFamily: fonts.heading,
          fontSize: type.body,
        }}
      >
        {strings.estimatedImpact}: {impact === undefined ? strings.cannotVerify : `~${impact.toFixed(2)}%`}
      </Text>
      {liquidityUsd !== undefined && liquidityUsd < 50_000 ? (
        <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
          Cannot verify: main-pool liquidity is below $50,000.
        </Text>
      ) : null}
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        {coingeckoAttribution}
      </Text>
    </View>
  )
})
