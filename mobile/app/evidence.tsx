import { useLocalSearchParams } from 'expo-router'
import { Text } from 'react-native'
import { Screen } from '@/components/screen'
import { isMint } from '@/features/token/mint'
import { useTokenReport } from '@/features/token/use-token-report'
import { Attribution, ErrorNotice, EvidenceRowView, Skeleton } from '@/features/token/ui/report-ui'
import { colors, fonts, type } from '@/constants/theme'

export default function EvidenceScreen() {
  const params = useLocalSearchParams<{ focus?: string; mint?: string }>()
  const mint = typeof params.mint === 'string' ? params.mint : ''
  const focus = typeof params.focus === 'string' ? params.focus : undefined
  const query = useTokenReport(isMint(mint) ? mint : undefined)

  if (!isMint(mint)) {
    return (
      <Screen>
        <ErrorNotice message="There is no token address to show evidence for." />
      </Screen>
    )
  }

  if (query.isPending) {
    return (
      <Screen>
        <Skeleton label="Loading the evidence behind each number…" />
      </Screen>
    )
  }

  if (query.error || !query.data) {
    const message = query.error instanceof Error ? query.error.message : 'The evidence did not load.'
    return (
      <Screen>
        <ErrorNotice message={message} onRetry={() => void query.refetch()} />
      </Screen>
    )
  }

  return (
    <Screen>
      <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
        Every number, and where it came from
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        Each row shows the rule that produced it, the CoinGecko endpoint, and when TipCheck fetched it.
      </Text>

      {query.data.evidence.length === 0 ? (
        <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.body }}>
          ⚠ No evidence rows were available for this token.
        </Text>
      ) : (
        query.data.evidence.map((row) => <EvidenceRowView focus={row.id === focus} key={row.id} row={row} />)
      )}

      <Attribution fetchedAt={query.data.fetchedAt} />
    </Screen>
  )
}
