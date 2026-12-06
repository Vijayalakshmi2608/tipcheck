import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { AppButton, Card } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { CLAIM_WINDOW_ORDER, CLAIM_WINDOWS, type ClaimWindow } from '@/features/claim/claim'
import { extractTip } from '@/features/claim/extract'
import { isMint, normaliseMintInput } from '@/features/token/mint'
import { shortAddress } from '@/features/token/format'
import { colors, fonts, radius, space, touchTarget, type } from '@/constants/theme'

/**
 * Everything TipCheck read from a tip, shown as editable fields.
 *
 * Reading text is guesswork, so the guess is never hidden: the user confirms or
 * corrects the address, the percentage and the window before any check runs.
 */
export default function ConfirmScreen() {
  const params = useLocalSearchParams<{ mint?: string; text?: string }>()
  const incomingText = typeof params.text === 'string' ? params.text : ''
  const incomingMint = typeof params.mint === 'string' ? params.mint : ''
  const extracted = useMemo(() => extractTip(incomingText), [incomingText])

  const [mint, setMint] = useState(() => normaliseMintInput(incomingMint || extracted.mints[0] || ''))
  const [pct, setPct] = useState(() => (extracted.claimedPct === undefined ? '' : String(extracted.claimedPct)))
  const [window, setWindow] = useState<ClaimWindow>(extracted.window)
  const [ticker, setTicker] = useState<string | undefined>(extracted.tickers[0])

  const validMint = isMint(mint)
  const normalisedPct = pct.trim().replace(',', '.')
  const pctNumber = normalisedPct === '' ? undefined : Number(normalisedPct)
  const validPct = pctNumber === undefined || Number.isFinite(pctNumber)

  const check = () => {
    router.push({
      pathname: '/result',
      params: {
        claimPct: pctNumber === undefined ? '' : String(pctNumber),
        mint,
        ticker: ticker ?? '',
        window,
      },
    })
  }

  return (
    <Screen>
      <View style={{ gap: space(1) }}>
        <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}>
          Confirm the claim
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
          These are the details TipCheck read from the tip. Change anything that is wrong before checking.
        </Text>
      </View>

      {incomingText ? (
        <Card>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>The tip, as sent</Text>
          <Text selectable style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
            {incomingText}
          </Text>
        </Card>
      ) : null}

      <AppButton
        accessibilityHint="Opens the camera to scan a QR code holding the tip"
        onPress={() => router.push('/scan')}
        testID="scan-qr"
        title="Scan a QR code"
        variant="secondary"
      />

      {extracted.urgency.length > 0 ? (
        <View
          accessibilityLabel={`This tip uses rushing language: ${extracted.urgency.join(', ')}. Rushing is not evidence.`}
          style={{
            borderColor: colors.unknown,
            borderRadius: radius.card,
            borderWidth: 1,
            gap: space(0.5),
            padding: space(2),
          }}
        >
          <Text style={{ color: colors.unknown, fontFamily: fonts.heading, fontSize: type.body }}>⚠ Written to rush you</Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
            {extracted.urgency.map((phrase) => `“${phrase}”`).join(', ')}. Rushing is not evidence; the numbers are
            checked either way.
          </Text>
        </View>
      ) : null}

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>Token address</Text>
        <TextInput
          accessibilityLabel="Token address"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => setMint(normaliseMintInput(value))}
          placeholder="Token address (mint)"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: validMint ? colors.primary : colors.border,
            borderRadius: radius.card,
            borderWidth: 1,
            color: colors.text,
            fontFamily: fonts.mono,
            fontSize: type.caption,
            minHeight: touchTarget,
            paddingHorizontal: space(1.5),
            paddingVertical: space(1),
          }}
          testID="confirm-mint"
          value={mint}
        />
        {extracted.mints.length > 1 ? (
          <View style={{ gap: space(0.5) }}>
            <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
              The tip has more than one address. Tap the one it is about:
            </Text>
            {extracted.mints.map((option) => (
              <Pressable
                accessibilityLabel={`Use address ${option}`}
                accessibilityRole="button"
                accessibilityState={{ selected: option === mint }}
                key={option}
                onPress={() => setMint(option)}
                style={{
                  borderColor: option === mint ? colors.primary : colors.border,
                  borderRadius: radius.card,
                  borderWidth: 1,
                  minHeight: touchTarget,
                  paddingHorizontal: space(1.5),
                  paddingVertical: space(1),
                }}
              >
                <Text style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.caption }}>
                  {shortAddress(option, 8)}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {mint.length > 0 && !validMint ? (
          <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
            ⚠ That is not a token address yet. A mint is 32 to 44 characters.
          </Text>
        ) : null}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>Claimed change</Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
          The percentage the tip states. Leave it empty to check the token without a claim.
        </Text>
        <TextInput
          accessibilityLabel="Claimed price change, in percent"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
          onChangeText={setPct}
          placeholder="e.g. 40, or -25 for a fall"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: validPct ? colors.border : colors.unknown,
            borderRadius: radius.card,
            borderWidth: 1,
            color: colors.text,
            fontFamily: fonts.mono,
            fontSize: type.body,
            minHeight: touchTarget,
            paddingHorizontal: space(1.5),
            paddingVertical: space(1),
          }}
          testID="confirm-pct"
          value={pct}
        />
        {!validPct ? (
          <Text style={{ color: colors.unknown, fontFamily: fonts.body, fontSize: type.caption }}>
            ⚠ That is not a number. Use digits and a minus sign for a fall.
          </Text>
        ) : null}

        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>Over</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
          {CLAIM_WINDOW_ORDER.map((option) => {
            const selected = option === window
            return (
              <Pressable
                accessibilityLabel={`Window ${CLAIM_WINDOWS[option].label}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={option}
                onPress={() => setWindow(option)}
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
              >
                <Text
                  style={{
                    color: selected ? colors.onPrimary : colors.text,
                    fontFamily: fonts.heading,
                    fontSize: type.body,
                  }}
                >
                  {CLAIM_WINDOWS[option].short}
                </Text>
              </Pressable>
            )
          })}
        </View>
        {!extracted.windowStated && incomingText ? (
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
            The tip does not name a window, so {CLAIM_WINDOWS[window].label} is selected. Change it if the tip means
            another one.
          </Text>
        ) : null}
      </Card>

      {extracted.tickers.length > 0 ? (
        <Card>
          <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>Ticker in the tip</Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
            Tick symbols are easy to copy. The address, not the ticker, is what gets checked.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
            {extracted.tickers.map((option) => {
              const selected = option === ticker
              return (
                <Pressable
                  accessibilityLabel={`Ticker ${option}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={option}
                  onPress={() => setTicker(option)}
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
                >
                  <Text
                    style={{
                      color: selected ? colors.onPrimary : colors.text,
                      fontFamily: fonts.mono,
                      fontSize: type.body,
                    }}
                  >
                    ${option}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </Card>
      ) : null}

      <AppButton
        accessibilityHint="Fetches live CoinGecko data and opens the result"
        disabled={!validMint || !validPct}
        onPress={check}
        testID="confirm-check"
        title={pctNumber === undefined ? 'Check this token' : 'Check this claim'}
      />
    </Screen>
  )
}
