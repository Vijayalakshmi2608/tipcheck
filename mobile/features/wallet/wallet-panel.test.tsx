import { act, fireEvent } from '@testing-library/react-native'
import { AppState, Text } from 'react-native'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders, TEST_ADDRESS } from '@/test/test-utils'
import { WalletPanel } from '@/features/wallet/wallet-panel'
import { useWallet, WalletProvider } from '@/features/wallet/wallet-provider'

vi.mock('react-native', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-native')>()),
  AppState: { addEventListener: vi.fn(() => ({ remove: vi.fn() })) },
}))

// `vi.mock` is hoisted, so every shared value lives in a hoisted holder that each
// test reassigns before rendering.
const native = vi.hoisted(() => ({
  availability: 'other' as 'certified' | 'other' | 'none',
}))

const wallets = vi.hoisted(() => ({
  current: { mwa: null as any, seeker: null as any },
}))

vi.mock('@solana-mobile/seeker-connect-react-native', async () => {
  const React = await import('react')
  const { Pressable } = await import('react-native')
  return {
    SeekerConnect: {
      configure: async () => undefined,
      walletAvailability: async () => native.availability,
    },
    SeekerConnectError: class SeekerConnectError extends Error {
      code: string
      constructor(code: string) {
        super(code)
        this.code = code
      }
    },
    SeekerConnectButton: (props: Record<string, unknown>) =>
      React.createElement(Pressable, {
        ...props,
        accessibilityLabel: 'Connect with Seeker',
        accessibilityRole: 'button',
      }),
  }
})

vi.mock('@/components/seeker-wallet-provider', () => ({
  useSeekerWallet: () => wallets.current.seeker,
}))

vi.mock('@wallet-ui/react-native-kit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@wallet-ui/react-native-kit')>()),
  useMobileWallet: () => wallets.current.mwa,
}))

/** A wallet that starts disconnected and remembers an account once connected. */
function createWallet() {
  const wallet: any = {
    account: undefined,
    accounts: [],
    chain: 'solana:devnet',
    connect: vi.fn(async () => {
      wallet.account = { address: TEST_ADDRESS, label: 'Test Wallet' }
      return wallet.account
    }),
    disconnect: vi.fn(async () => {
      wallet.account = undefined
    }),
    identity: { name: 'TipCheck', uri: 'https://tipcheck.app' },
    signMessage: vi.fn(async (message: Uint8Array) => new Uint8Array(64).fill(7)),
    signMessages: vi.fn(async (_message: Uint8Array) => new Uint8Array(64).fill(7)),
  }
  return wallet
}

async function renderPanel() {
  return renderWithProviders(
    <WalletProvider>
      <WalletPanel />
    </WalletProvider>,
  )
}

function WalletStateProbe() {
  const { connection, sessionEnded } = useWallet()
  return <Text>{sessionEnded ? 'Wallet session ended. Reconnect.' : (connection?.address ?? 'Disconnected')}</Text>
}

describe('WalletPanel', () => {
  beforeEach(() => {
    native.availability = 'other'
    wallets.current = { mwa: createWallet(), seeker: createWallet() }
  })

  describe('on a phone with no Seeker wallet', () => {
    it('offers Mobile Wallet Adapter as the primary control', async () => {
      const screen = await renderPanel()

      expect(await screen.findByTestId('connect-with-mwa')).toBeTruthy()
      expect(screen.queryByTestId('connect-with-seeker')).toBeNull()
      expect(screen.getByText(/Seeker Connect appears on a Seeker phone/)).toBeTruthy()
    })

    it('connects through Mobile Wallet Adapter and shows the address', async () => {
      const screen = await renderPanel()

      await fireEvent.press(await screen.findByTestId('connect-with-mwa'))

      expect(wallets.current.mwa.connect).toHaveBeenCalledOnce()
      expect(await screen.findByText(/Connected with Mobile Wallet Adapter/)).toBeTruthy()
      expect(screen.getByText('Gsbw…ZoP1')).toBeTruthy()
    })

    it('signs a message and reports that the wallet answered', async () => {
      const screen = await renderPanel()

      await fireEvent.press(await screen.findByTestId('connect-with-mwa'))
      await fireEvent.press(await screen.findByTestId('sign-proof'))

      expect(wallets.current.mwa.signMessage).toHaveBeenCalledOnce()
      const [message] = wallets.current.mwa.signMessage.mock.calls[0]
      expect(new TextDecoder().decode(message)).toContain(TEST_ADDRESS)
      expect(await screen.findByText(/Wallet check passed/)).toBeTruthy()
    })

    it('disconnects only the wallet that produced the connection', async () => {
      const screen = await renderPanel()

      await fireEvent.press(await screen.findByTestId('connect-with-mwa'))
      await fireEvent.press(await screen.findByTestId('disconnect-wallet'))

      expect(wallets.current.mwa.disconnect).toHaveBeenCalledOnce()
      expect(wallets.current.seeker.disconnect).not.toHaveBeenCalled()
      expect(await screen.findByTestId('connect-with-mwa')).toBeTruthy()
    })

    it('shows a plain-language message when the wallet rejects the connection', async () => {
      wallets.current.mwa.connect.mockRejectedValueOnce(new Error('User rejected the request'))
      const screen = await renderPanel()

      await fireEvent.press(await screen.findByTestId('connect-with-mwa'))

      expect(await screen.findByText(/User rejected the request/)).toBeTruthy()
      expect(screen.queryByText(/Connected with/)).toBeNull()
    })
  })

  describe('on a Seeker device', () => {
    beforeEach(() => {
      native.availability = 'certified'
    })

    it('makes the Seeker Connect button the primary action', async () => {
      const screen = await renderPanel()

      expect(await screen.findByTestId('connect-with-seeker')).toBeTruthy()
      expect(screen.getByTestId('connect-with-mwa')).toBeTruthy()
    })

    it('connects through Seeker Connect', async () => {
      const screen = await renderPanel()

      await fireEvent.press(await screen.findByTestId('connect-with-seeker'))

      expect(wallets.current.seeker.connect).toHaveBeenCalledOnce()
      expect(wallets.current.mwa.connect).not.toHaveBeenCalled()
      expect(await screen.findByText(/Connected with Seeker Connect/)).toBeTruthy()
    })

    it('does not surface a cancelled connection as an error', async () => {
      const { SeekerConnectError } = await import('@solana-mobile/seeker-connect-react-native')
      wallets.current.seeker.connect.mockRejectedValueOnce(
        new SeekerConnectError('cancelled', 'The user dismissed the overlay'),
      )
      const screen = await renderPanel()

      await fireEvent.press(await screen.findByTestId('connect-with-seeker'))

      expect(await screen.findByTestId('connect-with-seeker')).toBeTruthy()
      expect(screen.queryByText(/⚠/)).toBeNull()
    })
  })

  describe('when the app returns from the background', () => {
    it('reuses the persisted authorization and keeps the connected address', async () => {
      let onStateChange: ((state: string) => void) | undefined
      const listener = vi.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
        onStateChange = handler as (state: string) => void
        return { remove: vi.fn() }
      })
      const screen = await renderWithProviders(
        <WalletProvider>
          <WalletPanel />
          <WalletStateProbe />
        </WalletProvider>,
      )

      await fireEvent.press(await screen.findByTestId('connect-with-mwa'))
      await act(async () => {
        onStateChange?.('background')
        onStateChange?.('active')
      })

      expect(await screen.findByText(TEST_ADDRESS)).toBeTruthy()
      expect(screen.queryByText('Wallet session ended. Reconnect.')).toBeNull()
      listener.mockRestore()
    })

    it('shows a session-ended message when authorization disappeared while backgrounded', async () => {
      let onStateChange: ((state: string) => void) | undefined
      const listener = vi.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
        onStateChange = handler as (state: string) => void
        return { remove: vi.fn() }
      })
      const screen = await renderWithProviders(
        <WalletProvider>
          <WalletPanel />
          <WalletStateProbe />
        </WalletProvider>,
      )

      await fireEvent.press(await screen.findByTestId('connect-with-mwa'))
      wallets.current.mwa.account = undefined
      await act(async () => {
        onStateChange?.('background')
        onStateChange?.('active')
      })

      expect(await screen.findByText('Wallet session ended. Reconnect.')).toBeTruthy()
      listener.mockRestore()
    })
  })
})
