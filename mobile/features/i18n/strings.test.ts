import { describe, expect, it } from 'vitest'
import { STRINGS } from './strings'

describe('market insight translations', () => {
  it('has Hype Replay and Rupee Exit labels in English and Tamil', () => {
    expect(STRINGS.en.hypeReplay).toBe('Hype Replay')
    expect(STRINGS.en.rupeeExitTest).toBe('Rupee Exit Test')
    expect(STRINGS.ta.hypeReplay).toContain('ஹைப்')
    expect(STRINGS.ta.rupeeExitTest).toContain('ரூபாய்')
    expect(STRINGS.ta.estimateNotGuarantee).toContain('மதிப்பீடு')
  })
})
