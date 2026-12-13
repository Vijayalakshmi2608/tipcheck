/**
 * TipCheck's design tokens.
 *
 * Dark, calm, evidence-first. Every colour that carries meaning (match,
 * mismatch, unknown) is always paired with an icon and a word in the UI, and
 * never used as the only signal.
 */

export const colors = {
  background: '#0B0F14',
  card: '#151C25',
  cardRaised: '#1B232E',
  border: '#232D3A',
  text: '#F2F5F7',
  muted: '#9AA8B6',
  primary: '#7C9CFF',
  /** Text that sits on the primary colour. */
  onPrimary: '#0B0F14',
  match: '#3DDC97',
  mismatch: '#FF6B6B',
  unknown: '#FFC857',
} as const

/** 8-point grid. Use `space(2)` rather than writing 16. */
export const space = (steps: number) => steps * 8

export const radius = {
  card: 16,
  pill: 999,
} as const

/** Minimum touch target, in dp. */
export const touchTarget = 48

export const type = {
  display: 28,
  title: 20,
  body: 16,
  caption: 13,
} as const

export const fonts = {
  heading: 'SpaceGrotesk_600SemiBold',
  headingRegular: 'SpaceGrotesk_400Regular',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  mono: 'JetBrainsMono_400Regular',
  tamil: 'NotoSansTamil_400Regular',
} as const

/** Approved attribution for price data returned by CoinGecko. */
export const priceDataAttribution = 'Data provided by Coingecko (https://www.coingecko.com/)'

/** Approved attribution for on-chain data returned by GeckoTerminal. */
export const onChainDataAttribution = 'On-chain data provided by GeckoTerminal (https://www.geckoterminal.com/)'

export const notFinancialAdvice = 'Not financial advice'
