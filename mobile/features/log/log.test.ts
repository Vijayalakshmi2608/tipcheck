import AsyncStorage from '@react-native-async-storage/async-storage'
import { afterEach, describe, expect, it } from 'vitest'
import {
  attachReceipt,
  flaggedCount,
  loadEntries,
  makeEntryId,
  removeEntry,
  saveEntries,
  upsertEntry,
  type TipLogEntry,
} from './log'

function entry(id: string, overrides: Partial<TipLogEntry> = {}): TipLogEntry {
  return {
    createdAt: '2026-12-06T12:00:00.000Z',
    flags: [],
    id,
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    name: 'USD Coin',
    symbol: 'USDC',
    verdict: 'match',
    ...overrides,
  }
}

afterEach(async () => {
  await AsyncStorage.clear()
})

describe('the tip log list', () => {
  it('puts the newest check first and replaces a repeated check', () => {
    const first = upsertEntry([], entry('a'))
    const second = upsertEntry(first, entry('b'))

    expect(second.map((item) => item.id)).toEqual(['b', 'a'])

    const replaced = upsertEntry(second, entry('a', { verdict: 'mismatch' }))
    expect(replaced.map((item) => item.id)).toEqual(['a', 'b'])
    expect(replaced[0].verdict).toBe('mismatch')
  })

  it('keeps the log to fifty checks', () => {
    let entries: TipLogEntry[] = []
    for (let index = 0; index < 55; index += 1) entries = upsertEntry(entries, entry(`id-${index}`))

    expect(entries).toHaveLength(50)
    expect(entries[0].id).toBe('id-54')
  })

  it('attaches a receipt and removes entries by id', () => {
    const withReceipt = attachReceipt([entry('a'), entry('b')], 'a', {
      address: 'signer',
      message: 'TipCheck v1',
      signature: 'sig',
      signedAt: '2026-12-06T12:05:00.000Z',
    })

    expect(withReceipt[0].receipt?.signature).toBe('sig')
    expect(withReceipt[1].receipt).toBeUndefined()
    expect(removeEntry(withReceipt, 'a').map((item) => item.id)).toEqual(['b'])
  })

  it('counts only the checks that carried warnings', () => {
    expect(flaggedCount([entry('a'), entry('b', { flags: ['Thin liquidity'] }), entry('c', { flags: ['New pool'] })])).toBe(2)
  })

  it('names one entry per fetched check, so re-opening it does not duplicate the log', () => {
    expect(makeEntryId('mint', '2026-12-06T11:59:00.000Z')).toBe('mint@2026-12-06T11:59:00.000Z')
  })
})

describe('stored entries', () => {
  it('round-trips through the phone storage', async () => {
    await saveEntries([entry('a', { claim: { claimedPct: 40, window: '24h' }, actualPct: 12.4 })])

    const loaded = await loadEntries()
    expect(loaded[0].claim).toEqual({ claimedPct: 40, window: '24h' })
    expect(loaded[0].actualPct).toBe(12.4)
  })

  it('starts empty instead of crashing when storage holds something else', async () => {
    await AsyncStorage.setItem('tipcheck.log.v1', '{not json')
    expect(await loadEntries()).toEqual([])

    await AsyncStorage.setItem('tipcheck.log.v1', JSON.stringify([{ id: 1 }, 'nope', entry('ok')]))
    expect((await loadEntries()).map((item) => item.id)).toEqual(['ok'])
  })
})
