import { getAddMemoInstruction } from '@solana-program/memo'
import { getBase58Decoder } from '@solana/kit'
import { SeekerConnect, SeekerConnectError, WalletAvailability } from '@solana-mobile/seeker-connect-react-native'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { AppState } from 'react-native'
import { createContext, PropsWithChildren, useContext, useEffect, useRef, useState } from 'react'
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
  sessionEnded: boolean
  error?: string
  connect: () => Promise<void>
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
  const [sessionEnded, setSessionEnded] = useState(false)
  const wasBackgrounded = useRef(false)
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

  // Mobile Wallet Adapter's default wallet-kit cache persists authorization in
  // AsyncStorage. On foreground, the hook rehydrates that cache; if the wallet
  // removed the authorization while TipCheck was backgrounded, make that state
  // explicit instead of presenting a stale connected address.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        wasBackgrounded.current = true
        return
      }
      if (state !== 'active' || !wasBackgrounded.current) return
      wasBackgrounded.current = false

      if (mobileWallet.account) {
        setConnection({
          address: mobileWallet.account.address,
          label: mobileWallet.account.label ?? 'Mobile wallet',
          source: 'mwa',
        })
        setSessionEnded(false)
      } else if (connection?.source === 'mwa' && mobileWallet.accounts !== null) {
        setConnection(undefined)
        setSessionEnded(true)
      } else if (seeker.account) {
        setConnection({ address: seeker.account.address, label: seeker.account.label, source: 'seeker' })
        setSessionEnded(false)
      } else if (connection?.source === 'seeker') {
        setConnection(undefined)
        setSessionEnded(true)
      }
    })
    return () => subscription.remove()
  }, [connection, mobileWallet.account, mobileWallet.accounts, seeker.account])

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
    setSessionEnded(false)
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
    setSessionEnded(false)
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
      setSessionEnded(false)
    }
  }

  async function connect() {
    if (availability === 'certified') return connectWithSeeker()
    return connectWithMobileWallet()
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
    return signMessage(`TipCheck wallet check\nAddress: ${connection.address}\nIssued: ${new Date().toISOString()}`)
  }

  return (
    <WalletContext.Provider
      value={{
        availability,
        connect,
        connectWithMobileWallet,
        connectWithSeeker,
        connecting,
        connection,
        disconnect,
        error,
        sessionEnded,
        sendMemo,
        signMessage,
        signProof,
      }}
    >
      {children}
    </WalletContext.Provider>
  )
}
