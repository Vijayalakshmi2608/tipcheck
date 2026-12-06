import { describe, expect, it } from 'vitest'
import { formatAge, formatPct, formatTimestamp, formatUsd, shortAddress, toNumber } from './format'

describe('formatUsd', () => {
  it('compacts millions and keeps everything below exact', () => {
    expect(formatUsd(2_500_000)).toBe('$2.5M')
    expect(formatUsd(1_000_000)).toBe('$1M')
    expect(formatUsd(1_234)).toBe('$1,234')
    expect(formatUsd(49_999)).toBe('$49,999')
    expect(formatUsd(1.5)).toBe('$1.50')
    expect(formatUsd(0.0421)).toBe('$0.0421')
  })

  it('never rounds a value across the $50,000 line it is judged against', () => {
    expect(formatUsd(49_999)).not.toBe('$50,000')
    expect(formatUsd(50_000)).toBe('$50,000')
  })

  it('does not invent a number it does not have', () => {
    expect(formatUsd(undefined)).toBe('—')
    expect(formatUsd(0)).toBe('$0')
  })
})

describe('formatPct', () => {
  it('keeps the sign visible, with a real minus sign', () => {
    expect(formatPct(12.34)).toBe('+12.3%')
    expect(formatPct(-4.1)).toBe('−4.1%')
    expect(formatPct(0)).toBe('0.0%')
  })

  it('reports a missing value rather than zero', () => {
    expect(formatPct(undefined)).toBe('—')
  })
})

describe('formatAge', () => {
  it('rounds to the unit a person would say', () => {
    expect(formatAge(0.5)).toBe('30 min')
    expect(formatAge(26)).toBe('26 hours')
    expect(formatAge(49)).toBe('2 days')
    expect(formatAge(undefined)).toBe('—')
  })
})

describe('formatTimestamp', () => {
  it('renders a short UTC stamp', () => {
    expect(formatTimestamp('2026-12-06T04:05:09.000Z')).toBe('2026-12-06 04:05 UTC')
    expect(formatTimestamp(undefined)).toBe('—')
  })
})

describe('helpers', () => {
  it('parses only finite numbers', () => {
    expect(toNumber('1.25')).toBe(1.25)
    expect(toNumber(null)).toBeUndefined()
    expect(toNumber('n/a')).toBeUndefined()
  })

  it('shortens an address without losing both ends', () => {
    expect(shortAddress('GsbwXfJraMomNxBcjK9jJ3YuPBQTd7pTvbwEfJvvZoP1')).toBe('Gsbw…ZoP1')
    expect(shortAddress('short')).toBe('short')
  })
})
