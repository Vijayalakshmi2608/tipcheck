import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { LANGUAGE_KEY, stringsFor, type Language, type Strings } from '@/features/i18n/strings'

interface LanguageContextValue {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: keyof Strings) => string
}

const LanguageContext = createContext<LanguageContextValue>({} as LanguageContextValue)

export function useLanguage() {
  return useContext(LanguageContext)
}

export function LanguageProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<Language>('en')

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_KEY)
      .then((stored) => {
        if (stored === 'en' || stored === 'ta') setLanguageState(stored)
      })
      .catch(() => {
        // A language preference that cannot be read falls back to English.
      })
  }, [])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
    AsyncStorage.setItem(LANGUAGE_KEY, next).catch(() => {
      // The choice still applies for this session even if it cannot be saved.
    })
  }, [])

  const t = useCallback((key: keyof Strings) => stringsFor(language)[key], [language])

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
