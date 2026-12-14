import { useQuery } from '@tanstack/react-query'
import { memo, useMemo, useState } from 'react'
import { Linking, Pressable, Text, TextInput, View } from 'react-native'
import {
  colors,
  fonts,
  onChainDataAttribution,
  priceDataAttribution,
  radius,
  space,
  touchTarget,
  type,
} from '@/constants/theme'
import { stringsFor, type Language } from '@/features/i18n/strings'
import { formatAge, formatPct, formatUsd } from '../format'
import { calculateHypeReplay, type HypeReplay } from '../hype-replay'
import { getJson, poolPaths, simplePricePaths } from '../api-client'
import { calculateExitEstimate, constantProductPriceImpactPct, usdPerInrFromStablecoin } from '../price-impact'
import type { OhlcvResponse, SimplePriceResponse } from '../types'

const CARD_STYLE = {
  backgroundColor: colors.card,
  borderColor: colors.border,
  borderRadius: radius.card,
  borderWidth: 1,
  gap: space(1),
  padding: space(2),
} as const

function clockLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', hour12: false, minute: '2-digit' })
}

function GeckoTerminalCredit() {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL('https://www.geckoterminal.com/')}
      style={{ minHeight: touchTarget, justifyContent: 'center' }}
    >
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        On-chain data provided by GeckoTerminal
      </Text>
    </Pressable>
  )
}

export const HypeReplayCard = memo(function HypeReplayCard({
  language,
  poolAddress,
  replay,
  windowHours = 24,
}: {
  language: Language
  poolAddress?: string
  replay?: HypeReplay
  windowHours?: number
}) {
  const strings = stringsFor(language)
  const [open, setOpen] = useState(Boolean(replay))
  const query = useQuery({
    enabled: open && !replay && Boolean(poolAddress),
    queryFn: async ({ signal }) => {
      if (!poolAddress) return undefined
      const response = await getJson<OhlcvResponse>(poolPaths.ohlcv(poolAddress, windowHours <= 24 ? 'hour' : 'day'), {
        signal,
      })
      return calculateHypeReplay(response.data.data.attributes.ohlcv_list, windowHours, Date.now())
    },
    queryKey: ['hype-replay', poolAddress, windowHours],
    staleTime: 300_000,
  })
  const shown = replay ?? query.data

  if (!open) {
    return (
      <View style={CARD_STYLE} testID="hype-replay-closed">
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
          {strings.hypeReplay}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {strings.notLoadedYet}. Open to load the main-pool OHLCV replay.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={{ minHeight: touchTarget, justifyContent: 'center' }}
        >
          <Text style={{ color: colors.primary, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
            Open Hype Replay
          </Text>
        </Pressable>
      </View>
    )
  }

  if (!shown) {
    return (
      <View style={CARD_STYLE} testID="hype-replay">
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
          {strings.hypeReplay}
        </Text>
        <Text accessibilityRole="alert" style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.body }}>
          {query.isPending ? 'Loading OHLCV history…' : strings.cannotVerify}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {onChainDataAttribution}
        </Text>
      </View>
    )
  }

  const prices = shown.points.map((point) => point.price)
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  const span = Math.max(0.00000001, maximum - minimum)

  return (
    <View
      accessible
      accessibilityLabel={`${strings.hypeReplay}. ${strings.peakPrice} ${formatUsd(shown.peakPrice)}.`}
      style={CARD_STYLE}
      testID="hype-replay"
    >
      <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>{strings.hypeReplay}</Text>
      <View
        accessibilityLabel="OHLCV close chart"
        style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 3, height: 72 }}
      >
        {shown.points.map((point) => (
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
          {strings.peakPrice}: {formatUsd(shown.peakPrice)}
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.timeSincePeak}: {formatAge(shown.hoursSincePeak)} ago
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.currentPrice} (latest hourly close {clockLabel(shown.currentAt)}): {formatUsd(shown.currentPrice)}
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          {strings.dropFromPeak}: {formatPct(-shown.dropPct)}
        </Text>
      </View>
      <GeckoTerminalCredit />
    </View>
  )
})

export const RupeeExitCard = memo(function RupeeExitCard({
  language,
  liquidityUsd,
}: {
  language: Language
  liquidityUsd?: number
}) {
  const strings = stringsFor(language)
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('1000')
  const [custom, setCustom] = useState('')
  const [usdOverride, setUsdOverride] = useState('')
  const isCustom = selected === 'custom'
  const amountInr = isCustom ? Number(custom) : Number(selected)
  const priceQuery = useQuery({
    enabled: open,
    queryFn: ({ signal }) => getJson<SimplePriceResponse>(simplePricePaths.tetherCurrency, { signal }),
    queryKey: ['simple-price', 'tether-inr'],
    staleTime: 300_000,
  })
  const usdPerInr = usdPerInrFromStablecoin(priceQuery.data?.data.tether?.inr, priceQuery.data?.data.tether?.usd)
  const estimate = useMemo(() => {
    const calculated = calculateExitEstimate(amountInr, usdPerInr, liquidityUsd)
    if (calculated.amountUsd !== undefined) return calculated
    const fallbackUsd = Number(usdOverride)
    return {
      amountUsd: Number.isFinite(fallbackUsd) && fallbackUsd > 0 ? fallbackUsd : undefined,
      impactPct: undefined,
    }
  }, [amountInr, liquidityUsd, usdOverride, usdPerInr])
  const impact =
    estimate.amountUsd !== undefined && liquidityUsd !== undefined && liquidityUsd >= 50_000
      ? constantProductPriceImpactPct(estimate.amountUsd, liquidityUsd)
      : undefined

  if (!open) {
    return (
      <View style={CARD_STYLE} testID="rupee-exit-test-closed">
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
          {strings.rupeeExitTest}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {strings.notLoadedYet}. Open to fetch the public INR conversion.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={{ minHeight: touchTarget, justifyContent: 'center' }}
        >
          <Text style={{ color: colors.primary, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
            Open Rupee Exit Test
          </Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View style={CARD_STYLE} testID="rupee-exit-test">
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
        {priceDataAttribution}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        {onChainDataAttribution}
      </Text>
    </View>
  )
})
