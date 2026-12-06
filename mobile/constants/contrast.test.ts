import { describe, expect, it } from 'vitest'
import { contrastRatio, parseHex, relativeLuminance } from './contrast'
import { colors, touchTarget } from './theme'

describe('contrastRatio', () => {
  it('measures the known extremes', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 1)
    expect(contrastRatio('#000000', '#000000')).toBeCloseTo(1, 5)
    expect(contrastRatio('#123', '#112233')).toBeCloseTo(1, 5)
  })
})

describe('the palette', () => {
  // Colour is never the only signal in TipCheck, but every text pair still has
  // to be readable on its own.
  const pairs: Array<[string, string, string]> = [
    ['body text on the page', colors.text, colors.background],
    ['body text on a card', colors.text, colors.card],
    ['muted text on the page', colors.muted, colors.background],
    ['muted text on a card', colors.muted, colors.card],
    ['links on the page', colors.primary, colors.background],
    ['links on a card', colors.primary, colors.card],
    ['button label on the primary fill', colors.onPrimary, colors.primary],
    ['match on a card', colors.match, colors.card],
    ['mismatch on a card', colors.mismatch, colors.card],
    ['unknown on a card', colors.unknown, colors.card],
    ['match on the page', colors.match, colors.background],
    ['mismatch on the page', colors.mismatch, colors.background],
    ['unknown on the page', colors.unknown, colors.background],
  ]

  it.each(pairs)('keeps %s at AA for normal text', (_name, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps touch targets at the 48dp Android minimum', () => {
    expect(touchTarget).toBeGreaterThanOrEqual(48)
  })

  it('reads every token as a colour', () => {
    for (const value of Object.values(colors)) {
      const [red, green, blue] = parseHex(value)
      expect(red + green + blue, value).toBeGreaterThan(0)
      expect(relativeLuminance(value), value).toBeGreaterThanOrEqual(0)
    }
  })
})
