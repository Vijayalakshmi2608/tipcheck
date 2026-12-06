/** A Solana mint is base58 and 32 to 44 characters long. */
const BASE58_MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isMint(value: string): boolean {
  return BASE58_MINT.test(value.trim())
}

/** Trim what a paste or a share usually carries around an address. */
export function normaliseMintInput(value: string): string {
  return value
    .trim()
    .replace(/^solana:/i, '')
    .replace(/[),.;]+$/, '')
}
