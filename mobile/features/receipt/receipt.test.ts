import { describe, expect, it } from 'vitest'
import { ed25519 } from '@noble/curves/ed25519.js'
import { getBase58Decoder } from '@solana/kit'
import { buildReceiptMemo, buildReceiptText, verifyReceipt } from './receipt'

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const FETCHED_AT = '2026-12-06T11:59:00.000Z'

/** A throwaway Solana-style keypair: base58 of a 32-byte public key and a 64-byte signature. */
function signed(message: string) {
  const privateKey = ed25519.utils.randomSecretKey()
  const publicKey = ed25519.getPublicKey(privateKey)
  const signature = ed25519.sign(new TextEncoder().encode(message), privateKey)
  const decoder = getBase58Decoder()
  return { address: decoder.decode(publicKey), signature: decoder.decode(signature) }
}

describe('buildReceiptMemo', () => {
  it('names the token, the claim, the measured change and the verdict', () => {
    const memo = buildReceiptMemo({
      claim: { claimedPct: 40, window: '24h' },
      claimActualPct: 12.44,
      fetchedAt: FETCHED_AT,
      mint: MINT,
      symbol: 'USDC',
      verdict: 'mismatch',
    })

    expect(memo).toBe(
      `TipCheck v1 | mint=${MINT} | sym=USDC | claim=+40.0%/24h | cg=+12.4% | verdict=mismatch | at=${FETCHED_AT}`,
    )
    // The signed text stays ASCII, whatever the display formatting does.
    expect(/^[\x20-\x7E]+$/.test(memo)).toBe(true)
  })

  it('writes a fall with a plain minus sign and leaves out numbers it does not have', () => {
    const memo = buildReceiptMemo({
      claim: { claimedPct: -25, window: '7d' },
      fetchedAt: FETCHED_AT,
      mint: MINT,
      symbol: 'BONK',
      verdict: 'cannot_verify',
    })

    expect(memo).toContain('claim=-25.0%/7d')
    expect(memo).not.toContain('cg=')
    expect(memo).toContain('verdict=cannot_verify')
  })
})

describe('verifyReceipt', () => {
  const message = buildReceiptMemo({
    claim: { claimedPct: 40, window: '24h' },
    claimActualPct: 10,
    fetchedAt: FETCHED_AT,
    mint: MINT,
    symbol: 'USDC',
    verdict: 'mismatch',
  })

  it('accepts a signature the address really made over this exact message', () => {
    const { address, signature } = signed(message)

    expect(verifyReceipt({ address, message, signature })).toBe('valid')
  })

  it('rejects a message that was changed after signing', () => {
    const { address, signature } = signed(message)

    expect(verifyReceipt({ address, message: `${message} `, signature })).toBe('invalid')
  })

  it('rejects a signature from a different wallet', () => {
    const { signature } = signed(message)
    const { address } = signed(message)

    expect(verifyReceipt({ address, message, signature })).toBe('invalid')
  })

  it('says unreadable rather than valid when the input is not base58', () => {
    expect(verifyReceipt({ address: 'not base58!', message, signature: 'also not' })).toBe('unreadable')
  })
})

describe('buildReceiptText', () => {
  it('carries the memo, the signer, the signature and the required notices', () => {
    const receipt = {
      address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      message: 'TipCheck v1 | mint=x',
      signature: 'sig',
      signedAt: FETCHED_AT,
    }

    const text = buildReceiptText(receipt, 'valid', {
      attribution:
        'Data provided by Coingecko (https://www.coingecko.com/)\nOn-chain data provided by GeckoTerminal (https://www.geckoterminal.com/)',
      notFinancialAdvice: 'Not financial advice',
    })

    expect(text).toContain(receipt.message)
    expect(text).toContain(`Signer: ${receipt.address}`)
    expect(text).toContain(`Signature check: ${'valid'}`)
    expect(text).toContain('Data provided by Coingecko (https://www.coingecko.com/)')
    expect(text).toContain('On-chain data provided by GeckoTerminal (https://www.geckoterminal.com/)')
    expect(text).toContain('Not financial advice')
  })
})
