import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { AppButton } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { CLAIM_WINDOWS, claimFromParams } from '@/features/claim/claim'
import { useLanguage } from '@/features/i18n/language-provider'
import { verdictKey } from '@/features/i18n/strings'
import { makeEntryId } from '@/features/log/log'
import { useTipLog } from '@/features/log/tip-log-provider'
import { buildReceiptMemo } from '@/features/receipt/receipt'
import { isMint } from '@/features/token/mint'
import { useTokenReport } from '@/features/token/use-token-report'
import { ApiError } from '@/features/token/api-client'
import { HypeReplayCard, RupeeExitCard } from '@/features/token/ui/market-insights'
import { useWallet } from '@/features/wallet/wallet-provider'
import {
  Attribution,
  ErrorNotice,
  FlagsList,
  MissingNotice,
  NumberRow,
  Section,
  Skeleton,
  TickerMismatch,
  TokenHeading,
  VerdictBanner,
} from '@/features/token/ui/report-ui'
import { colors, fonts, space, type } from '@/constants/theme'
import { shortAddress } from '@/features/token/format'

export default function ResultScreen() {
  const params = useLocalSearchParams<{ claimPct?: string; mint?: string; ticker?: string; window?: string }>()
  const mint = typeof params.mint === 'string' ? params.mint : ''
  const claimPctParam = typeof params.claimPct === 'string' ? params.claimPct : undefined
  const windowParam = typeof params.window === 'string' ? params.window : undefined
  const claim = useMemo(() => claimFromParams(claimPctParam, windowParam), [claimPctParam, windowParam])
  const tipTicker = typeof params.ticker === 'string' ? params.ticker.trim() : ''
  const query = useTokenReport(isMint(mint) ? mint : undefined, claim)
  const { connect, connection, disconnect, sendMemo, sessionEnded, signMessage } = useWallet()
  const { language, t } = useLanguage()
  const log = useTipLog()
  const [signing, setSigning] = useState(false)
  const [signError, setSignError] = useState<string>()

  const report = query.data
  const entryId = report ? makeEntryId(report.mint, report.fetchedAt) : undefined
  const saved = entryId ? log.entries.find((entry) => entry.id === entryId) : undefined

  // Every finished check goes into the local log on its own, once per fetched
  // check, so the log is a record of what was seen rather than a to-do list.
  useEffect(() => {
    if (!report || !entryId) return
    log.record({
      actualPct: report.claimActualPct,
      claim,
      createdAt: new Date().toISOString(),
      flags: report.flags.map((flag) => flag.label),
      id: entryId,
      mint: report.mint,
      name: report.name,
      symbol: report.symbol,
      verdict: report.verdict.status,
      walletSource: connection?.source,
    })
  }, [claim, connection?.source, entryId, log, report])

  async function signReceipt() {
    if (!report || !entryId || !connection) return
    setSigning(true)
    setSignError(undefined)
    try {
      const message = buildReceiptMemo({
        claim,
        claimActualPct: report.claimActualPct,
        fetchedAt: report.fetchedAt,
        mint: report.mint,
        symbol: report.symbol,
        verdict: report.verdict.status,
      })
      const signed = await signMessage(message)
      const transactionSignature = await sendMemo(message)
      log.attach(entryId, {
        address: connection.address,
        message: signed.message,
        signature: signed.signature,
        transactionSignature,
        signedAt: new Date().toISOString(),
      })
      // The receipt travels in the params too, so Verify shows it even before the
      // log write has been rendered.
      router.push({
        params: {
          address: connection.address,
          id: entryId,
          message: signed.message,
          signature: signed.signature,
        },
        pathname: '/verify',
      })
    } catch {
      setSignError('The wallet did not complete the signature or devnet Memo. Check your wallet and try again.')
    } finally {
      setSigning(false)
    }
  }

  if (!isMint(mint)) {
    return (
      <Screen>
        <ErrorNotice message="That is not a Solana token address. A mint is 32 to 44 base58 characters." />
      </Screen>
    )
  }

  if (query.isPending) {
    return (
      <Screen>
        <Skeleton label="Checking live CoinGecko data…" />
        <Attribution />
      </Screen>
    )
  }

  if (query.error || !report) {
    const message = query.error instanceof Error ? query.error.message : 'The check did not finish.'
    return (
      <Screen>
        <ErrorNotice
          message={message}
          onRetry={() => void query.refetch()}
          retryAfterSeconds={query.error instanceof ApiError ? query.error.retryAfterSeconds : undefined}
        />
        <Attribution />
      </Screen>
    )
  }

  return (
    <Screen>
      <TokenHeading report={report} />
      <VerdictBanner label={t(verdictKey(report.verdict.status))} testID="result-verdict" verdict={report.verdict} />

      {tipTicker && tipTicker.toUpperCase() !== report.symbol.toUpperCase() ? (
        <TickerMismatch symbol={report.symbol} ticker={tipTicker} />
      ) : null}

      <Section title={t('warnings')}>
        <FlagsList flags={report.flags} />
      </Section>

      <Section title={t('numbers')}>
        {report.evidence.map((row) => (
          <NumberRow
            key={row.id}
            label={row.label}
            onPress={() => router.push({ params: { focus: row.id, mint }, pathname: '/evidence' })}
            value={row.value}
          />
        ))}
        <MissingNotice missing={report.missing} />
      </Section>

      {!report.claim ? (
        <AppButton
          onPress={() => router.push({ params: { focus: 'tip' }, pathname: '/' })}
          testID="open-tip-box"
          title="Paste a tip to check its claim"
          variant="secondary"
        />
      ) : null}

      <HypeReplayCard
        language={language}
        poolAddress={report.pool?.address}
        replay={report.hypeReplay}
        windowHours={claim ? CLAIM_WINDOWS[claim.window].hours : 24}
      />
      <RupeeExitCard language={language} liquidityUsd={report.pool?.reserveUsd} />

      <AppButton
        onPress={() => router.push({ params: { mint }, pathname: '/evidence' })}
        title={t('showAllEvidence')}
        variant="secondary"
      />

      <AppButton
        onPress={() =>
          router.push({
            params: {
              claimPct: claimPctParam ?? '',
              mint,
              window: windowParam ?? '',
            },
            pathname: '/card',
          })
        }
        testID="open-card"
        title={t('shareCard')}
        variant="secondary"
      />

      {connection ? (
        <AppButton
          accessibilityHint="Signs the check with your wallet, so anyone can verify the text later"
          disabled={signing}
          onPress={() => void signReceipt()}
          testID="sign-check"
          title={signing ? 'Waiting for wallet…' : t('signCheck')}
        />
      ) : null}

      {saved?.receipt ? (
        <AppButton
          onPress={() => router.push({ params: { id: entryId }, pathname: '/verify' })}
          testID="view-receipt"
          title={t('receipt')}
          variant="secondary"
        />
      ) : null}

      {signError ? (
        <Text style={{ color: colors.mismatch, fontFamily: fonts.body, fontSize: type.caption }}>✕ {signError}</Text>
      ) : null}

      <View style={{ gap: space(0.5) }} testID="result-wallet-status">
        {connection ? (
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: space(1) }}>
            <Text style={{ color: colors.muted, flex: 1, fontFamily: fonts.body, fontSize: type.caption }}>
              Wallet connected: {shortAddress(connection.address)}
            </Text>
            <AppButton
              onPress={() => void disconnect()}
              testID="result-disconnect"
              title="Disconnect"
              variant="secondary"
            />
          </View>
        ) : (
          <AppButton onPress={() => void connect()} testID="result-connect" title="Connect" variant="secondary" />
        )}
        {sessionEnded ? (
          <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
            Wallet session ended. Reconnect.
          </Text>
        ) : null}
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          Checks work without a wallet.
        </Text>
      </View>

      <Attribution disclaimer={t('notFinancialAdvice')} fetchedAt={report.fetchedAt} />
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        Data source used:{' '}
        {report.dataSource === 'proxy'
          ? 'Proxy'
          : report.dataSource === 'public'
            ? 'Public API fallback'
            : 'Mixed proxy and public fallback'}
      </Text>
    </Screen>
  )
}
