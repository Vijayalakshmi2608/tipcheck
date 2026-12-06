import { PropsWithChildren } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, space } from '@/constants/theme'

/** The shared page frame: dark surface, 8-point padding, one scroll owner. */
export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.safe}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  content: {
    gap: space(2),
    padding: space(2),
    paddingBottom: space(5),
  },
  safe: {
    backgroundColor: colors.background,
    flex: 1,
  },
})
