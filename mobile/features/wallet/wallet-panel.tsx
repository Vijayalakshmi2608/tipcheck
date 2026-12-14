import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { AppButton, Card } from '@/components/app-button'
import { useWallet } from '@/features/wallet/wallet-provider'
import { colors, fonts, radius, space, type } from '@/constants/theme'

function shortAddress(address: string) {
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}

/**
 * The wallet card.
 *
 * Seeker Connect is the primary control when this phone would reach a Seeker
 * device's own wallet; every other phone falls back to plain Mobile Wallet
 * Adapter, which reaches any installed MWA wallet through Android's chooser.
 */
export function WalletPanel({ compact = false }: { compact?: boolean }) {
  const {
    availability,
    connect,
    connectWithMobileWallet,
    connectWithSeeker,
    connecting,
    connection,
    disconnect,
    error,
    signProof,
  } = useWallet()

  const [proof, setProof] = useState<string | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const [signing, setSigning] = useState(false)

  if (compact) {
    return (
      <View accessibilityLabel="Wallet status" style={{ gap: space(0.5) }} testID="home-wallet-status">
        {connection ? (
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: space(1) }}>
            <Text style={{ color: colors.muted, flex: 1, fontFamily: fonts.body, fontSize: type.caption }}>
              Wallet connected: {shortAddress(connection.address)}
            </Text>
            <AppButton
              onPress={() => void disconnect()}
              testID="home-disconnect"
              title="Disconnect"
              variant="secondary"
            />
          </View>
        ) : (
          <AppButton
            disabled={connecting !== null}
            onPress={() => void connect()}
            testID="home-connect"
            title={connecting === 'mwa' ? 'Waiting for wallet…' : 'Connect'}
            variant="secondary"
          />
        )}
        {error ? (
          <Text style={{ color: colors.mismatch, fontFamily: fonts.body, fontSize: type.caption }}>⚠ {error}</Text>
        ) : null}
      </View>
    )
  }

  async function onSign() {
    setSigning(true)
    setProofError(null)
    try {
      const signed = await signProof()
      setProof(signed.signature)
    } catch {
      setProofError('The wallet did not sign. Nothing was sent.')
    } finally {
      setSigning(false)
    }
  }

  return (
    <Card>
      <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>Wallet</Text>

      {availability === 'certified' ? (
        <View
          accessible
          accessibilityLabel="Seeker phone detected. Its own wallet can answer directly through Seeker Connect."
          style={{
            alignSelf: 'flex-start',
            backgroundColor: colors.cardRaised,
            borderColor: colors.primary,
            borderRadius: radius.pill,
            borderWidth: 1,
            paddingHorizontal: space(1.5),
            paddingVertical: space(0.5),
          }}
          testID="seeker-device-badge"
        >
          <Text style={{ color: colors.primary, fontFamily: fonts.heading, fontSize: type.caption }}>
            ◆ Seeker phone
          </Text>
        </View>
      ) : null}

      {connection ? (
        <View style={{ gap: space(1) }}>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
            Connected with {connection.source === 'seeker' ? 'Seeker Connect' : 'Mobile Wallet Adapter'}
          </Text>
          <Text
            accessibilityLabel={`Wallet address ${connection.address}`}
            style={{ color: colors.text, fontFamily: fonts.mono, fontSize: type.body }}
          >
            {shortAddress(connection.address)}
          </Text>
          {connection.source === 'seeker' ? (
            <Text style={{ color: colors.primary, fontFamily: fonts.body, fontSize: type.caption }}>
              ◆ Answered by the Seeker device wallet, with no app picker.
            </Text>
          ) : null}

          <AppButton
            accessibilityHint="Signs a short message so you can check the wallet answers. It costs nothing."
            disabled={signing}
            onPress={() => void onSign()}
            testID="sign-proof"
            title={signing ? 'Waiting for wallet…' : 'Sign a message'}
            variant="secondary"
          />

          {proof ? (
            <Text
              accessibilityLabel="Wallet check passed. The wallet signed the message."
              style={{ color: colors.match, fontFamily: fonts.body, fontSize: type.caption }}
            >
              ✓ Wallet check passed · signature {proof.slice(0, 8)}…
            </Text>
          ) : null}
          {proofError ? (
            <Text style={{ color: colors.mismatch, fontFamily: fonts.body, fontSize: type.caption }}>
              ✕ {proofError}
            </Text>
          ) : null}

          <AppButton
            onPress={() => void disconnect()}
            testID="disconnect-wallet"
            title="Disconnect"
            variant="secondary"
          />
        </View>
      ) : (
        <View style={{ gap: space(1) }}>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
            Connecting is optional. TipCheck works without a wallet; you only need one to sign a check.
          </Text>

          {availability === 'checking' ? (
            <View
              accessibilityLabel="Looking for a wallet on this phone"
              style={{ alignItems: 'center', minHeight: 56, justifyContent: 'center' }}
            >
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null}

          {availability === 'certified' ? (
            <View style={{ gap: space(1) }}>
              <SeekerConnectButton
                enabled={connecting === null}
                onPress={() => void connectWithSeeker()}
                style={{ height: 56 }}
                testID="connect-with-seeker"
                theme="dark"
              />
              <AppButton
                disabled={connecting !== null}
                onPress={() => void connectWithMobileWallet()}
                testID="connect-with-mwa"
                title="Use another wallet"
                variant="secondary"
              />
            </View>
          ) : null}

          {availability === 'other' || availability === 'none' ? (
            <View style={{ gap: space(1) }}>
              <AppButton
                disabled={connecting !== null}
                onPress={() => void connectWithMobileWallet()}
                testID="connect-with-mwa"
                title={connecting === 'mwa' ? 'Waiting for wallet…' : 'Connect a wallet'}
              />
              <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption }}>
                Seeker Connect appears on a Seeker phone, where it connects straight to the device wallet.
              </Text>
            </View>
          ) : null}
        </View>
      )}

      {error ? (
        <View
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: colors.cardRaised,
            borderColor: colors.mismatch,
            borderRadius: radius.card,
            borderWidth: 1,
            padding: space(1),
          }}
        >
          <Text style={{ color: colors.mismatch, fontFamily: fonts.body, fontSize: type.caption }}>⚠ {error}</Text>
        </View>
      ) : null}
    </Card>
  )
}
