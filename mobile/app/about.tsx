import { useCallback, useState } from 'react'
import { Text } from 'react-native'
import { AppButton } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { colors, fonts, space, type } from '@/constants/theme'
import { lastApiRequestStatus, proxyBaseUrl } from '@/features/token/api-client'
import { router, useFocusEffect } from 'expo-router'

export default function AboutScreen() {
  const configuredProxy = proxyBaseUrl()
  const [requestStatus, setRequestStatus] = useState(lastApiRequestStatus)

  useFocusEffect(
    useCallback(() => {
      setRequestStatus(lastApiRequestStatus())
    }, []),
  )

  return (
    <Screen>
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}
      >
        About TipCheck
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
        TipCheck prefers the configured CoinGecko Pro proxy and uses the keyless public GeckoTerminal API only when the
        proxy fails or is rate-limited.
      </Text>
      <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
        Configured primary source: {configuredProxy ? 'Proxy' : 'Public API'}
      </Text>
      <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
        Proxy host: {configuredProxy ?? 'Not configured'}
      </Text>
      <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
        Last request: {requestStatus.label}
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        The proxy URL is public configuration. No CoinGecko key is included in the app or APK.
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        A completed Result screen also shows the source that answered that check: Proxy, Public API fallback, or Mixed.
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption, marginTop: space(1) }}>
        Data provided by Coingecko
      </Text>
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
        On-chain data provided by GeckoTerminal
      </Text>
      <AppButton onPress={() => router.back()} title="Back" variant="secondary" />
    </Screen>
  )
}
