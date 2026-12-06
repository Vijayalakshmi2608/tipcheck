import { ed25519 } from '@noble/curves/ed25519.js'
import { getBase58Encoder } from '@solana/kit'
import { CLAIM_WINDOWS, type Claim } from '@/features/claim/claim'
import type { VerdictStatus } from '@/features/token/report'

/**
 * The signed receipt behind a check.
 *
 * The wallet signs one exact string: what was claimed, what CoinGecko measured,
 * the verdict and when the data was fetched. Anyone holding the address,
 * message and signature can check that the wallet signed it, and that no part
 * of the text was changed afterwards.
 */

export const RECEIPT_VERSION = 'TipCheck v1'

export interface ReceiptInput {
  mint: string
  symbol: string
  claim?: Claim
  claimActualPct?: number
  verdict: VerdictStatus
  fetchedAt: string
}

export interface ReceiptRecord {
  address: string
  message: string
  signature: string
  /** Solana devnet transaction that carries the same receipt text as a Memo. */
  transactionSignature?: string
  signedAt: string
}

/** ASCII, so nothing depends on how a wallet or a display treats a minus sign. */
function memoPct(value: number): string {
  return `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(1)}%`
}

export function buildReceiptMemo(input: ReceiptInput): string {
  const parts = [RECEIPT_VERSION, `mint=${input.mint}`, `sym=${input.symbol}`]
  if (input.claim) {
    parts.push(`claim=${memoPct(input.claim.claimedPct)}/${CLAIM_WINDOWS[input.claim.window].short}`)
  }
  if (input.claimActualPct !== undefined) parts.push(`cg=${memoPct(input.claimActualPct)}`)
  parts.push(`verdict=${input.verdict}`, `at=${input.fetchedAt}`)
  return parts.join(' | ')
}

export type ReceiptCheck = 'valid' | 'invalid' | 'unreadable'

/** Ed25519 verification, on the device, with the address as the public key. */
export function verifyReceipt(receipt: Pick<ReceiptRecord, 'address' | 'message' | 'signature'>): ReceiptCheck {
  try {
    // The decoder returns a read-only view; the verifier wants plain bytes.
    const publicKey = Uint8Array.from(getBase58Encoder().encode(receipt.address))
    const signature = Uint8Array.from(getBase58Encoder().encode(receipt.signature))
    if (publicKey.length !== 32 || signature.length !== 64) return 'invalid'
    const message = Uint8Array.from(new TextEncoder().encode(receipt.message))
    return ed25519.verify(signature, message, publicKey) ? 'valid' : 'invalid'
  } catch {
    return 'unreadable'
  }
}

/** The receipt as text, for sharing or pasting somewhere else. */
export function buildReceiptText(
  receipt: ReceiptRecord,
  check: ReceiptCheck,
  options: { attribution: string; notFinancialAdvice: string },
): string {
  return [
    'TipCheck receipt',
    '',
    receipt.message,
    '',
    `Signer: ${receipt.address}`,
    `Signature: ${receipt.signature}`,
    ...(receipt.transactionSignature ? [`Devnet memo: https://explorer.solana.com/tx/${receipt.transactionSignature}?cluster=devnet`] : []),
    `Signed at: ${receipt.signedAt}`,

    `Signature check: ${check}`,
    '',
    options.attribution,
    options.notFinancialAdvice,
  ].join('\n')
}
