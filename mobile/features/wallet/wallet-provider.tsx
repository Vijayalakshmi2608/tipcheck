import { getAddMemoInstruction } from '@solana-program/memo'
import { getBase58Decoder } from '@solana/kit'
import { SeekerConnect, SeekerConnectError, WalletAvailability } from '@solana-mobile/seeker-connect-react-native'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { createContext, PropsWithChildren, useContext, useEffect, useState } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'

export type WalletSource = 'seeker' | 'mwa'

export interface WalletConnection {
  address: string
  label: string
  source: WalletSource
}

export interface SignedProof {
  message: string
  signature: string
}

export interface WalletContextValue {
  /** Whichever wallet currently holds an authorization, if any. */
  connection?: WalletConnection
  /** What a Seeker Connect press would reach on this device. */
  availability: WalletAvailability | 'checking'
  connecting: WalletSource | null
  error?: string
  connectWithSeeker: () => Promise<void>
  connectWithMobileWallet: () => Promise<void>
  disconnect: () => Promise<void>
  /** Signs a fresh message so the user can prove the wallet really answered. */
  signProof: () => Promise<SignedProof>
  /** Signs an exact string; the receipt depends on the bytes never changing. */
  signMessage: (message: string) => Promise<SignedProof>
  /** Publishes the exact receipt text as a devnet Memo transaction. */
  sendMemo: (message: string) => Promise<string>
}

const WalletContext = createContext<WalletContextValue>({} as WalletContextValue)

export function useWallet() {
  return useContext(WalletContext)
}

/** Seeker Connect's failures, in words a first-time user can act on. */
function describeError(error: unknown): string | undefined {
  if (error instanceof SeekerConnectError) {
    switch (error.code) {
      case 'cancelled':
        return undefined
      case 'authorization-declined':
      case 'request-declined':
        return 'You declined in the wallet. Nothing was shared.'
      case 'no-wallet-found':
        return 'No wallet app answered. Install a Solana wallet, then try again.'
      case 'association-failed':
        return 'Could not reach the wallet app. Unlock it and try again.'
      case 'not-configured':
        return 'The wallet module is not in this build. Rebuild the Android dev client.'
      case 'no-activity':
        return 'Try again once the app is on screen.'
      default:
        return 'The wallet could not finish that. Nothing was sent.'
    }
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return 'The wallet could not finish that. Nothing was sent.'
}

export function WalletProvider({ children }: PropsWithChildren) {
  const seeker = useSeekerWallet()
  const mobileWallet = useMobileWallet()
  const [availability, setAvailability] = useState<WalletAvailability | 'checking'>('checking')
  const [connecting, setConnecting] = useState<WalletSource | null>(null)
  const [error, setError] = useState<string | undefined>()
  // The connection is held here rather than derived from the two providers on
  // every render: a connect() that just succeeded must show its account even
  // before the provider it came from happens to re-render.
  const [connection, setConnection] = useState<WalletConnection | undefined>()

  // A returning user's cached authorization, with no wallet launch.
  useEffect(() => {
    if (connection) return
    if (seeker.account) {
      setConnection({ address: seeker.account.address, label: seeker.account.label, source: 'seeker' })
    } else if (mobileWallet.account) {
      setConnection({
        address: mobileWallet.account.address,
        label: mobileWallet.account.label ?? 'Mobile wallet',
        source: 'mwa',
      })
    }
  }, [connection, mobileWallet.account, seeker.account])

  // Ask which wallet this phone would reach. This launches nothing.
  useEffect(() => {
    let cancelled = false
    async function probe() {
      try {
        await SeekerConnect.configure({ chain: seeker.chain, identity: AppConfig.identity })
        const found = await SeekerConnect.walletAvailability()
        if (!cancelled) setAvailability(found)
      } catch {
        if (!cancelled) setAvailability('none')
      }
    }
    void probe()
    return () => {
      cancelled = true
    }
  }, [seeker.chain])

  async function connectWithSeeker() {
    setError(undefined)
    setConnecting('seeker')
    try {
      const account = await seeker.connect()
      setConnection({ address: account.address, label: account.label, source: 'seeker' })
    } catch (caught) {
      setError(describeError(caught))
    } finally {
      setConnecting(null)
    }
  }

  async function connectWithMobileWallet() {
    setError(undefined)
    setConnecting('mwa')
    try {
      const account = await mobileWallet.connect()
      setConnection({
        address: account.address,
        label: account.label ?? 'Mobile wallet',
        source: 'mwa',
      })
    } catch (caught) {
      setError(describeError(caught))
    } finally {
      setConnecting(null)
    }
  }

  async function disconnect() {
    setError(undefined)
    try {
      // Only the wallet that produced the connection is asked to forget it.
      if (connection?.source === 'seeker') await seeker.disconnect()
      if (connection?.source === 'mwa') await mobileWallet.disconnect()
    } catch (caught) {
      setError(describeError(caught))
    } finally {
      setConnection(undefined)
    }
  }

  async function signMessage(message: string): Promise<SignedProof> {
    if (!connection) throw new Error('Connect a wallet first')
    const bytes = new TextEncoder().encode(message)
    const signature =
      connection.source === 'seeker' ? await seeker.signMessages(bytes) : await mobileWallet.signMessage(bytes)
    return { message, signature: getBase58Decoder().decode(signature) }
  }

  async function sendMemo(message: string): Promise<string> {
    if (!connection) throw new Error('Connect a wallet first')
    const instruction = getAddMemoInstruction({ memo: message })
    return connection.source === 'seeker'
      ? await seeker.sendTransactions([instruction])
      : await mobileWallet.sendTransactions([instruction])
  }

  async function signProof(): Promise<SignedProof> {
    if (!connection) throw new Error('Connect a wallet first')
    return signMessage(
      `TipCheck wallet check\nAddress: ${connection.address}\nIssued: ${new Date().toISOString()}`,
    )
  }

  return (
    <WalletContext.Provider
      value={{
        availability,
        connectWithMobileWallet,
        connectWithSeeker,
        connecting,
        connection,
        disconnect,
        error,
        sendMemo,
        signMessage,
        signProof,
      }}
    >
      {children}
    </WalletContext.Provider>
  )
}
