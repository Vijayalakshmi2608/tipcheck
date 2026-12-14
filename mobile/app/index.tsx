import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { AppButton, Card } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { useLanguage } from '@/features/i18n/language-provider'
import { LANGUAGES } from '@/features/i18n/strings'
import { useTipLog } from '@/features/log/tip-log-provider'
import { isMint, normaliseMintInput } from '@/features/token/mint'
import { WalletPanel } from '@/features/wallet/wallet-panel'
import {
  colors,
  fonts,
  notFinancialAdvice,
  onChainDataAttribution,
  radius,
  space,
  touchTarget,
  type,
} from '@/constants/theme'

export default function HomeScreen() {
  const [input, setInput] = useState('')
  const [tip, setTip] = useState('')
  const mint = normaliseMintInput(input)
  const valid = isMint(mint)
  const { language, setLanguage, t } = useLanguage()
  const { flagged } = useTipLog()

  return (
    <Screen>
      <View style={{ gap: space(1), paddingTop: space(2) }}>
        <Text
          accessibilityRole="header"
          style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}
        >
          TipCheck
        </Text>
        <Text style={{ color: colors.primary, fontFamily: fonts.headingRegular, fontSize: type.title }}>
          Check the tip before you trust it.
        </Text>
      </View>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
          A tip says a token went up. Paste the token address to see what the chain actually did, and where every number
          comes from.
        </Text>
        <TextInput
          accessibilityHint="Paste a Solana token address, 32 to 44 base58 characters."
          accessibilityLabel="Token address"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setInput}
          placeholder="Token address (mint)"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: valid ? colors.primary : colors.border,
            borderRadius: radius.card,
            borderWidth: 1,
            color: colors.text,
            fontFamily: fonts.mono,
            fontSize: type.caption,
            minHeight: touchTarget,
            paddingHorizontal: space(1.5),
            paddingVertical: space(1),
          }}
          testID="mint-input"
          value={input}
        />
        {input.length > 0 && !valid ? (
          <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
            ⚠ That is not a token address yet. A mint is 32 to 44 characters, no spaces.
          </Text>
        ) : null}
        <AppButton
          accessibilityHint="Fetches live data from CoinGecko and opens the result"
          disabled={!valid}
          onPress={() => router.push({ params: { mint }, pathname: '/result' })}
          testID="check-mint"
          title="Check this token"
        />
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.bodyMedium, fontSize: type.body }}>
          Got a tip? Paste what you were sent and TipCheck will read the claim out of it, then check it against
          CoinGecko.
        </Text>
        <TextInput
          accessibilityHint="Paste the message you were sent. TipCheck reads the address, the percentage and the time window on this device."
          accessibilityLabel="The tip you were sent"
          multiline
          onChangeText={setTip}
          placeholder="e.g. $BONK is up 40% in the last 24 hours…"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: colors.border,
            borderRadius: radius.card,
            borderWidth: 1,
            color: colors.text,
            fontFamily: fonts.body,
            fontSize: type.body,
            minHeight: touchTarget * 2,
            paddingHorizontal: space(1.5),
            paddingVertical: space(1),
            textAlignVertical: 'top',
          }}
          testID="tip-input"
          value={tip}
        />
        <AppButton
          accessibilityHint="Opens the confirm screen with the claim read from this tip"
          disabled={tip.trim().length === 0}
          onPress={() => router.push({ params: { text: tip }, pathname: '/confirm' })}
          testID="read-tip"
          title="Read this tip"
          variant="secondary"
        />
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>{t('tipLog')}</Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
          {flagged > 0 ? `${flagged} ${t('alerts')}` : t('logEmpty')}
        </Text>
        <AppButton onPress={() => router.push('/log')} testID="open-log" title={t('tipLog')} variant="secondary" />
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
        <Text
          style={{
            alignSelf: 'center',
            color: colors.muted,
            fontFamily: fonts.body,
            fontSize: type.caption,
            minWidth: 72,
          }}
        >
          {t('language')}
        </Text>
        {LANGUAGES.map((option) => {
          const selected = option.id === language
          return (
            <Pressable
              accessibilityLabel={`Language ${option.label}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option.id}
              onPress={() => setLanguage(option.id)}
              style={{
                alignItems: 'center',
                backgroundColor: selected ? colors.primary : colors.cardRaised,
                borderColor: selected ? colors.primary : colors.border,
                borderRadius: radius.pill,
                borderWidth: 1,
                justifyContent: 'center',
                minHeight: touchTarget,
                paddingHorizontal: space(2),
              }}
              testID={`language-${option.id}`}
            >
              <Text
                style={{
                  color: selected ? colors.onPrimary : colors.text,
                  fontFamily: option.id === 'ta' ? fonts.tamil : fonts.heading,
                  fontSize: type.body,
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <WalletPanel />

      <AppButton onPress={() => router.push('/about')} title="Settings · About" variant="secondary" />

      <View style={{ gap: space(0.5), paddingTop: space(1) }}>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {onChainDataAttribution}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          {notFinancialAdvice}
        </Text>
      </View>
    </Screen>
  )
}
