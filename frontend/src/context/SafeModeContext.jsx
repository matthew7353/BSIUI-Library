import { createContext, useContext, useEffect, useState } from 'react'

const STORAGE_KEY = 'safeMode'
const SafeModeContext = createContext(null)

export function SafeModeProvider({ children }) {
  const [safeMode, setSafeMode] = useState(() => localStorage.getItem(STORAGE_KEY) !== 'false')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(safeMode))
  }, [safeMode])

  const toggle = () => setSafeMode((value) => !value)

  return (
    <SafeModeContext.Provider value={{ safeMode, toggle }}>{children}</SafeModeContext.Provider>
  )
}

export const useSafeMode = () => useContext(SafeModeContext)
