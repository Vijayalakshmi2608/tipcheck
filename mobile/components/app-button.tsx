import { Pressable, Text, View, ViewStyle } from 'react-native'
import { colors, fonts, radius, space, touchTarget, type } from '@/constants/theme'

type Variant = 'primary' | 'secondary'

/**
 * The app's one button. 48dp minimum, a press state that does not rely on
 * colour alone, and a label screen readers can announce.
 */
export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled,
  accessibilityHint,
  testID,
  style,
}: {
  title: string
  onPress: () => void
  variant?: Variant
  disabled?: boolean
  accessibilityHint?: string
  testID?: string
  style?: ViewStyle
}) {
  const isPrimary = variant === 'primary'
  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={title}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          backgroundColor: isPrimary ? colors.primary : colors.cardRaised,
          borderColor: isPrimary ? colors.primary : colors.border,
          borderRadius: radius.card,
          borderWidth: 1,
          justifyContent: 'center',
          minHeight: touchTarget + 4,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          paddingHorizontal: space(2),
          paddingVertical: space(1),
        },
        style,
      ]}
      testID={testID}
    >
      <Text
        style={{
          color: isPrimary ? colors.onPrimary : colors.text,
          fontFamily: fonts.heading,
          fontSize: type.body,
        }}
      >
        {title}
      </Text>
    </Pressable>
  )
}

export function Card({
  accessibilityLabel,
  children,
  style,
  testID,
}: {
  accessibilityLabel?: string
  children: React.ReactNode
  style?: ViewStyle
  testID?: string
}) {
  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radius.card,
          borderWidth: 1,
          gap: space(1),
          padding: space(2),
        },
        style,
      ]}
      testID={testID}
    >
      {children}
    </View>
  )
}
