import { router } from 'expo-router'
import { Alert, FlatList, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppButton, Card } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { CLAIM_WINDOWS } from '@/features/claim/claim'
import { useLanguage } from '@/features/i18n/language-provider'
import { verdictKey } from '@/features/i18n/strings'
import { useTipLog } from '@/features/log/tip-log-provider'
import type { TipLogEntry } from '@/features/log/log'
import { formatPct, formatTimestamp } from '@/features/token/format'
import { Attribution, Skeleton } from '@/features/token/ui/report-ui'
import { colors, fonts, space, type } from '@/constants/theme'

const VERDICT_COLOR = {
  cannot_verify: colors.unknown,
  match: colors.match,
  mismatch: colors.mismatch,
} as const

const VERDICT_ICON = { cannot_verify: '?', match: '✓', mismatch: '✕' } as const

/** The local tip log: what was checked, what it concluded, and what was signed. */
export default function LogScreen() {
  const { clear, entries, flagged, ready, remove } = useTipLog()
  const { t } = useLanguage()
  const insets = useSafeAreaInsets()

  const confirmClear = () => {
    Alert.alert(t('clearLog'), 'This removes every saved check from this phone. It cannot be undone.', [
      { style: 'cancel', text: t('cancel') },
      { onPress: clear, style: 'destructive', text: t('remove') },
    ])
  }

  const confirmRemove = (id: string) => {
    Alert.alert(t('remove'), 'Remove this check from the log?', [
      { style: 'cancel', text: t('cancel') },
      { onPress: () => remove(id), style: 'destructive', text: t('remove') },
    ])
  }

  const renderEntry = ({ item: entry }: { item: TipLogEntry }) => (
    <Card testID={`log-${entry.id}`}>
      <View
        accessible
        accessibilityLabel={[
          entry.symbol,
          t(verdictKey(entry.verdict)),
          entry.claim
            ? `tip claimed ${formatPct(entry.claim.claimedPct)} over ${CLAIM_WINDOWS[entry.claim.window].short}, CoinGecko measured ${entry.actualPct === undefined ? 'nothing' : formatPct(entry.actualPct)}`
            : undefined,
          entry.flags.length > 0 ? entry.flags.join(', ') : 'no warnings',
          entry.receipt ? 'signed' : undefined,
        ]
          .filter(Boolean)
          .join('. ')}
        style={{ alignItems: 'center', flexDirection: 'row', gap: space(1) }}
      >
        <Text style={{ color: colors.text, flex: 1, fontFamily: fonts.heading, fontSize: type.title }}>
          {entry.symbol}
        </Text>
        <Text style={{ color: VERDICT_COLOR[entry.verdict], fontFamily: fonts.heading, fontSize: type.body }}>
          {VERDICT_ICON[entry.verdict]} {t(verdictKey(entry.verdict))}
        </Text>
      </View>

      {entry.claim ? (
        <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.caption }}>
          {formatPct(entry.claim.claimedPct)} / {CLAIM_WINDOWS[entry.claim.window].short} →{' '}
          {entry.actualPct === undefined ? '—' : formatPct(entry.actualPct)}
        </Text>
      ) : null}

      {entry.flags.length > 0 ? (
        <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
          ⚠ {entry.flags.join(' · ')}
        </Text>
      ) : null}

      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        {formatTimestamp(entry.createdAt)}
        {entry.walletSource === 'seeker' ? ' · ◆ Seeker' : ''}
        {entry.receipt ? ' · ✓ signed' : ''}
      </Text>

      <View style={{ flexDirection: 'row', gap: space(1) }}>
        {entry.receipt ? (
          <AppButton
            onPress={() => router.push({ params: { id: entry.id }, pathname: '/verify' })}
            style={{ flex: 1 }}
            title={t('openCheck')}
            variant="secondary"
          />
        ) : null}
        <AppButton
          onPress={() => confirmRemove(entry.id)}
          style={{ flex: 1 }}
          title={t('remove')}
          variant="secondary"
        />
      </View>
    </Card>
  )

  return (
    <Screen scroll={false}>
      <FlatList
        contentContainerStyle={{ gap: space(2), paddingBottom: 24 + insets.bottom }}
        data={ready ? entries : []}
        keyExtractor={(entry) => entry.id}
        ListEmptyComponent={
          ready ? (
            <Card>
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>{t('logEmpty')}</Text>
            </Card>
          ) : (
            <Skeleton label="Opening the log on this phone…" />
          )
        }
        ListFooterComponent={
          <View style={{ gap: space(2) }}>
            {entries.length > 0 ? (
              <AppButton onPress={confirmClear} testID="clear-log" title={t('clearLog')} variant="secondary" />
            ) : null}
            <Attribution disclaimer={t('notFinancialAdvice')} />
          </View>
        }
        ListHeaderComponent={
          <View style={{ gap: space(1) }}>
            <Text
              accessibilityRole="header"
              style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}
            >
              {t('tipLog')}
            </Text>
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
              {entries.length} {t('savedChecks')} · {flagged} {t('alerts')}
            </Text>
          </View>
        }
        renderItem={renderEntry}
      />
    </Screen>
  )
}
