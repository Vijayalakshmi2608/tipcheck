import { router, useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { Linking, Share, Text, View } from 'react-native'
import { AppButton, Card } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { useLanguage } from '@/features/i18n/language-provider'
import { useTipLog } from '@/features/log/tip-log-provider'
import { buildReceiptText, verifyReceipt, type ReceiptCheck, type ReceiptRecord } from '@/features/receipt/receipt'
import { formatTimestamp } from '@/features/token/format'
import { Attribution, ErrorNotice } from '@/features/token/ui/report-ui'
import { colors, fonts, onChainDataAttribution, priceDataAttribution, radius, space, type } from '@/constants/theme'

const CHECK_STYLE: Record<ReceiptCheck, { color: string; icon: string }> = {
  invalid: { color: colors.mismatch, icon: '✕' },
  unreadable: { color: colors.unknown, icon: '?' },
  valid: { color: colors.match, icon: '✓' },
}

/**
 * Verifies a signed receipt on the device: the address is the public key, and
 * the text in front of you has to be byte-for-byte what the wallet signed.
 */
export default function VerifyScreen() {
  const params = useLocalSearchParams<{ address?: string; id?: string; message?: string; signature?: string }>()
  const { entries } = useTipLog()
  const { t } = useLanguage()

  const entryId = typeof params.id === 'string' ? params.id : undefined
  const stored = entryId ? entries.find((entry) => entry.id === entryId) : undefined

  // A receipt comes either from the log (the usual path) or straight from the
  // screen that just signed it.
  const receipt = useMemo<ReceiptRecord | undefined>(() => {
    if (stored?.receipt) return stored.receipt
    const address = typeof params.address === 'string' ? params.address : undefined
    const message = typeof params.message === 'string' ? params.message : undefined
    const signature = typeof params.signature === 'string' ? params.signature : undefined
    if (!address || !message || !signature) return undefined
    return { address, message, signature, signedAt: '' }
  }, [params.address, params.message, params.signature, stored?.receipt])

  const check = useMemo(() => (receipt ? verifyReceipt(receipt) : undefined), [receipt])

  if (!receipt || !check) {
    return (
      <Screen>
        <ErrorNotice message="No signed receipt is saved for this check yet. Open a result and sign it with a connected wallet." />
        <AppButton onPress={() => router.back()} title="Go back" variant="secondary" />
      </Screen>
    )
  }

  const style = CHECK_STYLE[check]
  const label =
    check === 'valid' ? t('signatureValid') : check === 'invalid' ? t('signatureInvalid') : t('signatureUnreadable')

  return (
    <Screen>
      <View style={{ gap: space(1) }}>
        <Text
          accessibilityRole="header"
          style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.display }}
        >
          {t('receipt')}
        </Text>
        <View
          accessible
          accessibilityLabel={`${label}. Signature check: ${check}.`}
          style={{
            backgroundColor: colors.card,
            borderColor: style.color,
            borderRadius: radius.card,
            borderWidth: 1,
            flexDirection: 'row',
            gap: space(1),
            padding: space(2),
          }}
          testID={`receipt-${check}`}
        >
          <Text style={{ color: style.color, fontFamily: fonts.heading, fontSize: type.title }}>{style.icon}</Text>
          <Text style={{ color: style.color, flex: 1, fontFamily: fonts.heading, fontSize: type.body }}>{label}</Text>
        </View>
      </View>

      <Card>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>{t('signer')}</Text>
        <Text selectable style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.caption }}>
          {receipt.address}
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>{t('signature')}</Text>
        <Text selectable style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.caption }}>
          {receipt.signature}
        </Text>
        {receipt.transactionSignature ? (
          <Text
            accessibilityRole="link"
            onPress={() =>
              void Linking.openURL(`https://explorer.solana.com/tx/${receipt.transactionSignature}?cluster=devnet`)
            }
            selectable
            style={{ color: colors.primary, fontFamily: fonts.mono, fontSize: type.caption }}
          >
            Devnet Memo: {receipt.transactionSignature}
          </Text>
        ) : null}
        {receipt.signedAt ? (
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
            Signed {formatTimestamp(receipt.signedAt)}
          </Text>
        ) : null}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>The signed text</Text>
        <Text selectable style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.caption }}>
          {receipt.message}
        </Text>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.body }}>What this proves</Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
          The wallet holding this address signed exactly this text. The same text was also submitted as a Memo on Solana
          devnet. Changing a single character would break the local signature check.
        </Text>
        <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.body }}>
          What it does not prove
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
          That the numbers are right. They are the values CoinGecko reported at the time written in the text. A
          signature is not a judgement about the token, and never a reason to buy or sell.
        </Text>
      </Card>

      <AppButton
        onPress={() =>
          void Share.share({
            message: buildReceiptText(receipt, check, {
              attribution: `${priceDataAttribution}\n${onChainDataAttribution}`,
              notFinancialAdvice: 'Not financial advice',
            }),
          })
        }
        testID="share-receipt"
        title={t('share')}
        variant="secondary"
      />
      <AppButton onPress={() => router.back()} title="Done" variant="secondary" />

      <Attribution disclaimer={t('notFinancialAdvice')} />
    </Screen>
  )
}
