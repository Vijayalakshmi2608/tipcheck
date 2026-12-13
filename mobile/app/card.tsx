import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { Share, Text, View } from 'react-native'
import { AppButton } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { CLAIM_WINDOWS, claimFromParams } from '@/features/claim/claim'
import { useLanguage } from '@/features/i18n/language-provider'
import { verdictKey } from '@/features/i18n/strings'
import { buildCardText } from '@/features/share/card-text'
import { formatPct } from '@/features/token/format'
import { isMint } from '@/features/token/mint'
import { useTokenReport } from '@/features/token/use-token-report'
import { ApiError } from '@/features/token/api-client'
import { ErrorNotice, Skeleton } from '@/features/token/ui/report-ui'
import { colors, fonts, onChainDataAttribution, priceDataAttribution, radius, space, type } from '@/constants/theme'

const VERDICT_COLOR = {
  cannot_verify: colors.unknown,
  match: colors.match,
  mismatch: colors.mismatch,
} as const

const VERDICT_ICON = { cannot_verify: '?', match: '✓', mismatch: '✕' } as const

/**
 * The shareable card. It reads the same cached check as the result screen, so
 * opening it costs no request, and everything it shows can leave the app as
 * text with the required notices attached.
 */
export default function CardScreen() {
  const params = useLocalSearchParams<{ claimPct?: string; mint?: string; window?: string }>()
  const mint = typeof params.mint === 'string' ? params.mint : ''
  const claimPct = typeof params.claimPct === 'string' ? params.claimPct : undefined
  const window = typeof params.window === 'string' ? params.window : undefined
  const claim = useMemo(() => claimFromParams(claimPct, window), [claimPct, window])
  const query = useTokenReport(isMint(mint) ? mint : undefined, claim)
  const { language, t } = useLanguage()

  if (!isMint(mint)) {
    return (
      <Screen>
        <ErrorNotice message="There is no token address for this card." />
      </Screen>
    )
  }

  if (query.isPending) {
    return (
      <Screen>
        <Skeleton label="Building the card from the cached check…" />
      </Screen>
    )
  }

  if (query.error || !query.data) {
    const message = query.error instanceof Error ? query.error.message : 'The card could not be built.'
    return (
      <Screen>
        <ErrorNotice
          message={message}
          onRetry={() => void query.refetch()}
          retryAfterSeconds={query.error instanceof ApiError ? query.error.retryAfterSeconds : undefined}
        />
      </Screen>
    )
  }

  const report = query.data
  const verdictLabel = t(verdictKey(report.verdict.status))
  const flagLabels = report.flags.map((flag) => flag.label)
  const windowLabel = claim ? CLAIM_WINDOWS[claim.window].short : ''

  const share = () =>
    Share.share({
      message: buildCardText({
        actualPct: report.claimActualPct,
        claim,
        fetchedAt: report.fetchedAt,
        flags: flagLabels,
        hypeReplay: report.hypeReplay,
        language,
        liquidityUsd: report.pool?.reserveUsd,
        name: report.name,
        symbol: report.symbol,
        usdPerInr: report.usdPerInr,
        verdict: report.verdict.status,
      }),
    })

  return (
    <Screen>
      <View
        accessible
        accessibilityLabel={`TipCheck card for ${report.symbol}. ${verdictLabel}.`}
        style={{
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radius.card,
          borderWidth: 1,
          gap: space(1.5),
          padding: space(2.5),
        }}
        testID="share-card"
      >
        <Text style={{ color: colors.primary, fontFamily: fonts.heading, fontSize: type.caption, letterSpacing: 1 }}>
          TIPCHECK
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}>{report.symbol}</Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>{report.name}</Text>

        <Text style={{ color: VERDICT_COLOR[report.verdict.status], fontFamily: fonts.heading, fontSize: type.title }}>
          {VERDICT_ICON[report.verdict.status]} {verdictLabel}
        </Text>

        {claim ? (
          <View style={{ gap: space(0.5) }}>
            <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.body }}>
              {t('tipClaims')}: {formatPct(claim.claimedPct)} / {windowLabel}
            </Text>
            <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.body }}>
              {t('coinGeckoShows')}: {report.claimActualPct === undefined ? '—' : formatPct(report.claimActualPct)} /{' '}
              {windowLabel}
            </Text>
          </View>
        ) : null}

        <View style={{ gap: space(0.5) }}>
          <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.body }}>{t('warnings')}</Text>
          {report.flags.length === 0 ? (
            <Text style={{ color: colors.match, fontFamily: fonts.body, fontSize: type.caption }}>
              ✓ No warning flags were triggered.
            </Text>
          ) : (
            report.flags.map((flag) => (
              <Text key={flag.id} style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
                ⚠ {flag.label}
              </Text>
            ))
          )}
        </View>

        <View style={{ gap: space(0.5) }}>
          <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.body }}>{t('hypeReplay')}</Text>
          <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.caption }}>
            {report.hypeReplay
              ? `${t('peakPrice')}: ${report.hypeReplay.peakPrice} · ${t('timeSincePeak')}: ${Math.round(report.hypeReplay.hoursSincePeak)}h · ${t('currentPrice')}: ${report.hypeReplay.currentPrice} · ${t('dropFromPeak')}: −${report.hypeReplay.dropPct.toFixed(1)}%`
              : t('cannotVerify')}
          </Text>
        </View>

        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {priceDataAttribution}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {onChainDataAttribution}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          Not financial advice · {t('notFinancialAdvice')}
        </Text>
      </View>

      <AppButton onPress={() => void share()} testID="share-card-button" title={t('share')} />
    </Screen>
  )
}
