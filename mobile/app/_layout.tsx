import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import 'react-native-reanimated'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Inter_400Regular, Inter_500Medium } from '@expo-google-fonts/inter'
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono'
import { NotoSansTamil_400Regular } from '@expo-google-fonts/noto-sans-tamil'
import { SpaceGrotesk_400Regular, SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk'
import { AppProviders } from '@/components/app-providers'
import { colors } from '@/constants/theme'

export default function RootLayout() {
  // Until the fonts are ready the app renders nothing, so the first paint is
  // never the fallback face. `error` keeps a missing font from blanking the app.
  const [fontsLoaded, fontError] = useFonts({
    [FontKeys.body]: Inter_400Regular,
    [FontKeys.bodyMedium]: Inter_500Medium,
    [FontKeys.heading]: SpaceGrotesk_600SemiBold,
    [FontKeys.headingRegular]: SpaceGrotesk_400Regular,
    [FontKeys.mono]: JetBrainsMono_400Regular,
    [FontKeys.tamil]: NotoSansTamil_400Regular,
  })

  if (!fontsLoaded && !fontError) {
    return <View style={{ backgroundColor: colors.background, flex: 1 }} />
  }

  return (
    <SafeAreaProvider>
      <AppProviders>
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: colors.background },
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: 'SpaceGrotesk_600SemiBold' },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="confirm" options={{ title: 'Confirm' }} />
          <Stack.Screen name="scan" options={{ title: 'Scan a code' }} />
          <Stack.Screen name="share" options={{ title: 'Shared tip' }} />
          <Stack.Screen name="result" options={{ title: 'Result' }} />
          <Stack.Screen name="evidence" options={{ title: 'Evidence' }} />
          <Stack.Screen name="card" options={{ title: 'Share card' }} />
          <Stack.Screen name="log" options={{ title: 'Tip log' }} />
          <Stack.Screen name="verify" options={{ title: 'Verify' }} />
          <Stack.Screen name="about" options={{ title: 'Settings · About' }} />
        </Stack>
        <StatusBar style="light" />
      </AppProviders>
    </SafeAreaProvider>
  )
}

/** Local names, so the font keys and the token names cannot drift apart. */
const FontKeys = {
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  heading: 'SpaceGrotesk_600SemiBold',
  headingRegular: 'SpaceGrotesk_400Regular',
  mono: 'JetBrainsMono_400Regular',
  tamil: 'NotoSansTamil_400Regular',
} as const
