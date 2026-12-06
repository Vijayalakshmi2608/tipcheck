import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '@/features/i18n/language-provider'
import type { ReceiptRecord } from '@/features/receipt/receipt'
import { updateTipCheckWidget } from '@/widgets/update-tipcheck-widget'
import {
  attachReceipt,
  flaggedCount,
  loadEntries,
  removeEntry,
  saveEntries,
  upsertEntry,
  type TipLogEntry,
} from './log'

interface TipLogContextValue {
  entries: TipLogEntry[]
  ready: boolean
  /** How many saved checks carried warnings. */
  flagged: number
  record: (entry: TipLogEntry) => void
  attach: (id: string, receipt: ReceiptRecord) => void
  remove: (id: string) => void
  clear: () => void
}

const TipLogContext = createContext<TipLogContextValue>({} as TipLogContextValue)

export function useTipLog() {
  return useContext(TipLogContext)
}

export function TipLogProvider({ children }: PropsWithChildren) {
  const { language } = useLanguage()
  const [entries, setEntries] = useState<TipLogEntry[]>([])
  const [ready, setReady] = useState(false)
  // The ref is the source of truth for writes, so a record that lands while the
  // first read is still in flight cannot be overwritten by it.
  const entriesRef = useRef<TipLogEntry[]>([])

  useEffect(() => {
    void loadEntries().then((loaded) => {
      if (entriesRef.current.length === 0) {
        entriesRef.current = loaded
        setEntries(loaded)
      }
      setReady(true)
    })
  }, [])

  const commit = useCallback(
    (next: TipLogEntry[]) => {
      entriesRef.current = next
      setEntries(next)
      saveEntries(next).catch(() => {
        // The log still reads correctly for this session; the phone refused the write.
      })
      // The home screen widget shows the newest check in the chosen language.
      void updateTipCheckWidget(next, language)
    },
    [language],
  )

  const record = useCallback(
    (entry: TipLogEntry) => {
      if (entriesRef.current.some((existing) => existing.id === entry.id)) return
      commit(upsertEntry(entriesRef.current, entry))
    },
    [commit],
  )

  const attach = useCallback(
    (id: string, receipt: ReceiptRecord) => commit(attachReceipt(entriesRef.current, id, receipt)),
    [commit],
  )

  const remove = useCallback((id: string) => commit(removeEntry(entriesRef.current, id)), [commit])

  const clear = useCallback(() => commit([]), [commit])

  const value = useMemo(
    () => ({ attach, clear, entries, flagged: flaggedCount(entries), ready, record, remove }),
    [attach, clear, entries, ready, record, remove],
  )

  return <TipLogContext.Provider value={value}>{children}</TipLogContext.Provider>
}
