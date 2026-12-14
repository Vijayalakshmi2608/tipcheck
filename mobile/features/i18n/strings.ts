/**
 * The two languages TipCheck writes in.
 *
 * English stays alongside Tamil wherever a requirement names an English line:
 * The approved CoinGecko and GeckoTerminal attribution lines remain in English,
 * and "Not financial advice" appears in Tamil mode as well. The evidence rules
 * stay in English because they quote the providers' own fields.
 */

export type Language = 'en' | 'ta'

export const LANGUAGE_KEY = 'tipcheck.language.v1'

export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ்' },
]

export interface Strings {
  warnings: string
  numbers: string
  evidence: string
  showAllEvidence: string
  shareCard: string
  signCheck: string
  tipLog: string
  logEmpty: string
  clearLog: string
  alerts: string
  verdictMatch: string
  verdictMismatch: string
  verdictCannot: string
  share: string
  notFinancialAdvice: string
  fetched: string
  tipClaims: string
  coinGeckoShows: string
  receipt: string
  signer: string
  signature: string
  signatureValid: string
  signatureInvalid: string
  signatureUnreadable: string
  connectToSign: string
  remove: string
  cancel: string
  savedChecks: string
  openCheck: string
  language: string
  hypeReplay: string
  peakPrice: string
  timeSincePeak: string
  currentPrice: string
  dropFromPeak: string
  rupeeExitTest: string
  rupeeAmount: string
  usdEquivalent: string
  estimatedImpact: string
  estimateNotGuarantee: string
  enterUsd: string
  cannotVerify: string
  notLoadedYet: string
}

export const STRINGS: Record<Language, Strings> = {
  en: {
    alerts: 'Checks with warnings',
    cancel: 'Cancel',
    clearLog: 'Clear the log',
    coinGeckoShows: 'CoinGecko shows',
    connectToSign: 'Connect a wallet to sign this check.',
    evidence: 'Evidence',
    fetched: 'Fetched',
    language: 'Language',
    hypeReplay: 'Hype Replay',
    peakPrice: 'Peak price',
    timeSincePeak: 'Time since peak',
    currentPrice: 'Current price',
    dropFromPeak: 'Drop from peak',
    rupeeExitTest: 'Rupee Exit Test',
    rupeeAmount: 'Amount to estimate',
    usdEquivalent: 'USD equivalent',
    estimatedImpact: 'Estimated price impact',
    estimateNotGuarantee: 'Estimate, not a guarantee',
    enterUsd: 'Enter USD amount if INR conversion is unavailable',
    cannotVerify: 'Cannot verify',
    notLoadedYet: 'Not loaded yet',
    logEmpty: 'No checks saved yet. A check is saved here on this phone when it finishes.',
    notFinancialAdvice: 'Not financial advice',
    numbers: 'Numbers',
    openCheck: 'Open',
    receipt: 'Signed receipt',
    remove: 'Remove',
    savedChecks: 'saved checks',
    share: 'Share',
    shareCard: 'Share card',
    showAllEvidence: 'Show all evidence',
    signCheck: 'Sign this check',
    signature: 'Signature',
    signatureInvalid: 'The signature does not match this text.',
    signatureUnreadable: 'The signature could not be read from these characters.',
    signatureValid: 'The wallet signed this exact text.',
    signer: 'Signer',
    tipClaims: 'The tip claims',
    tipLog: 'Tip log',
    verdictCannot: 'Cannot verify',
    verdictMatch: 'Matches the data',
    verdictMismatch: 'Does not match',
    warnings: 'Warnings',
  },
  ta: {
    alerts: 'எச்சரிக்கைகளுடன் சரிபார்ப்புகள்',
    cancel: 'ரத்து செய்',
    clearLog: 'பதிவை அழி',
    coinGeckoShows: 'CoinGecko காட்டுவது',
    connectToSign: 'இந்தச் சரிபார்ப்பைக் கையொப்பமிட ஒரு பணப்பையை இணைக்கவும்.',
    evidence: 'ஆதாரம்',
    fetched: 'பெறப்பட்டது',
    language: 'மொழி',
    hypeReplay: 'ஹைப் மீள்பார்வை',
    peakPrice: 'உச்ச விலை',
    timeSincePeak: 'உச்சத்திலிருந்து நேரம்',
    currentPrice: 'தற்போதைய விலை',
    dropFromPeak: 'உச்சத்திலிருந்து வீழ்ச்சி',
    rupeeExitTest: 'ரூபாய் வெளியேற்ற சோதனை',
    rupeeAmount: 'மதிப்பிட வேண்டிய தொகை',
    usdEquivalent: 'USD சம மதிப்பு',
    estimatedImpact: 'மதிப்பிடப்பட்ட விலை தாக்கம்',
    estimateNotGuarantee: 'மதிப்பீடு மட்டுமே; உத்தரவாதம் அல்ல',
    enterUsd: 'INR மாற்றம் கிடைக்காவிட்டால் USD தொகையை உள்ளிடவும்',
    cannotVerify: 'சரிபார்க்க முடியவில்லை',
    notLoadedYet: 'இன்னும் ஏற்றப்படவில்லை',
    logEmpty: 'இதுவரை எந்தச் சரிபார்ப்பும் சேமிக்கப்படவில்லை. சரிபார்ப்பு முடிந்ததும் அது இந்த மொபைலில் சேமிக்கப்படும்.',
    notFinancialAdvice: 'இது நிதி ஆலோசனை அல்ல',
    numbers: 'எண்கள்',
    openCheck: 'திற',
    receipt: 'கையொப்பமிட்ட ரசீது',
    remove: 'நீக்கு',
    savedChecks: 'சேமித்த சரிபார்ப்புகள்',
    share: 'பகிர்',
    shareCard: 'பகிர்வு அட்டை',
    showAllEvidence: 'எல்லா ஆதாரங்களையும் காட்டு',
    signCheck: 'இந்தச் சரிபார்ப்பைக் கையொப்பமிடு',
    signature: 'கையொப்பம்',
    signatureInvalid: 'இந்த உரையுடன் கையொப்பம் பொருந்தவில்லை.',
    signatureUnreadable: 'இந்த எழுத்துகளிலிருந்து கையொப்பத்தைப் படிக்க முடியவில்லை.',
    signatureValid: 'இந்தச் சொல் அப்படியே பணப்பையால் கையொப்பமிடப்பட்டது.',
    signer: 'கையொப்பமிட்டவர்',
    tipClaims: 'டிப் கூறுவது',
    tipLog: 'டிப் பதிவு',
    verdictCannot: 'சரிபார்க்க முடியவில்லை',
    verdictMatch: 'தரவுடன் பொருந்துகிறது',
    verdictMismatch: 'பொருந்தவில்லை',
    warnings: 'எச்சரிக்கைகள்',
  },
}

export function stringsFor(language: Language): Strings {
  return STRINGS[language]
}

/** The localised label for a verdict status; the wording lives in the table above. */
export function verdictKey(status: 'match' | 'mismatch' | 'cannot_verify'): keyof Strings {
  if (status === 'match') return 'verdictMatch'
  if (status === 'mismatch') return 'verdictMismatch'
  return 'verdictCannot'
}
