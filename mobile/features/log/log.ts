import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Claim } from '@/features/claim/claim'
import type { ReceiptRecord } from '@/features/receipt/receipt'
import type { VerdictStatus } from '@/features/token/report'

/**
 * The tip log: what a check concluded, kept on this phone and nowhere else.
 *
 * It stores the verdict, the numbers that were compared, the warning labels and
 * the signed receipt when there is one. Raw CoinGecko responses are not stored.
 */

export const LOG_KEY = 'tipcheck.log.v1'
export const MAX_ENTRIES = 50

export interface TipLogEntry {
  id: string
  createdAt: string
  mint: string
  symbol: string
  name: string
  claim?: Claim
  actualPct?: number
  verdict: VerdictStatus
  flags: string[]
  /** Which wallet path was connected when the check was saved. */
  walletSource?: 'seeker' | 'mwa'
  receipt?: ReceiptRecord
}

/** One entry per fetched check, so re-opening a result does not duplicate it. */
export function makeEntryId(mint: string, fetchedAt: string): string {
  return `${mint}@${fetchedAt}`
}

export function upsertEntry(entries: readonly TipLogEntry[], entry: TipLogEntry): TipLogEntry[] {
  return [entry, ...entries.filter((existing) => existing.id !== entry.id)].slice(0, MAX_ENTRIES)
}

export function attachReceipt(
  entries: readonly TipLogEntry[],
  id: string,
  receipt: ReceiptRecord,
): TipLogEntry[] {
  return entries.map((entry) => (entry.id === id ? { ...entry, receipt } : entry))
}

export function removeEntry(entries: readonly TipLogEntry[], id: string): TipLogEntry[] {
  return entries.filter((entry) => entry.id !== id)
}

export function flaggedCount(entries: readonly TipLogEntry[]): number {
  return entries.filter((entry) => entry.flags.length > 0).length
}

function isEntry(value: unknown): value is TipLogEntry {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Partial<TipLogEntry>
  return (
    typeof entry.id === 'string' &&
    typeof entry.mint === 'string' &&
    typeof entry.createdAt === 'string' &&
    typeof entry.symbol === 'string' &&
    Array.isArray(entry.flags) &&
    (entry.verdict === 'match' || entry.verdict === 'mismatch' || entry.verdict === 'cannot_verify')
  )
}

export async function loadEntries(): Promise<TipLogEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(LOG_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isEntry).slice(0, MAX_ENTRIES)
  } catch {
    // Corrupt or unreadable storage starts an empty log rather than crashing.
    return []
  }
}

export async function saveEntries(entries: readonly TipLogEntry[]): Promise<void> {
  await AsyncStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)))
}
