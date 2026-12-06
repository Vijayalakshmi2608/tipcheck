import { describe, expect, it } from 'vitest'
import { isMint, normaliseMintInput } from './mint'

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

describe('isMint', () => {
  it('accepts a base58 mint of a realistic length', () => {
    expect(isMint(MINT)).toBe(true)
    expect(isMint(`  ${MINT}  `)).toBe(true)
  })

  it('rejects anything that is not one', () => {
    expect(isMint('')).toBe(false)
    expect(isMint('USDC')).toBe(false)
    expect(isMint(MINT.replace('E', '0'))).toBe(false)
    expect(isMint(`${MINT}x`)).toBe(false)
  })
})

describe('normaliseMintInput', () => {
  it('strips what a paste drags along', () => {
    expect(normaliseMintInput(`  ${MINT}  `)).toBe(MINT)
    expect(normaliseMintInput(`solana:${MINT}`)).toBe(MINT)
    expect(normaliseMintInput(`${MINT},`)).toBe(MINT)
  })
})
