import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { PropsWithChildren } from 'react'
import { NetworkProvider } from '@/features/network/network-provider'
import { SeekerWalletProvider } from '@/components/seeker-wallet-provider'
import { WalletProvider } from '@/features/wallet/wallet-provider'
import { LanguageProvider } from '@/features/i18n/language-provider'
import { TipLogProvider } from '@/features/log/tip-log-provider'
import { AppConfig } from '@/constants/app-config'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Evidence is a snapshot: a tip check should not silently redraw itself.
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 60_000,
    },
  },
})

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TipLogProvider>
          <NetworkProvider
        networks={AppConfig.networks}
        render={({ selectedNetwork }) => (
          <MobileWalletProvider
            cluster={{ id: selectedNetwork.id, url: selectedNetwork.url, urlWs: selectedNetwork.urlWs }}
            identity={AppConfig.identity}
          >
            <SeekerWalletProvider cluster={selectedNetwork} identity={AppConfig.identity}>
              <WalletProvider>{children}</WalletProvider>
            </SeekerWalletProvider>
          </MobileWalletProvider>
        )}
          />
        </TipLogProvider>
      </LanguageProvider>
    </QueryClientProvider>
  )
}
