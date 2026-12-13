import { PropsWithChildren } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, space } from '@/constants/theme'

/** The shared page frame: dark surface, 8-point padding, one scroll owner. */
export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const insets = useSafeAreaInsets()
  const contentStyle = [styles.content, { paddingBottom: space(5) + insets.bottom }]
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.safe}>
      {scroll ? (
        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={contentStyle}>{children}</View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  content: {
    gap: space(2),
    padding: space(2),
    paddingBottom: 0,
  },
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
})
