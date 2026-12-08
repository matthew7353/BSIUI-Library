import { useCallback, useRef, useState } from 'react'

/** Wspólna obsługa stanu żądania: dane, błąd, SQL do podglądu, ładowanie. */
export function useRequest() {
  const [state, setState] = useState({ data: null, error: null, sql: null, loading: false })
  const lastCall = useRef(0)

  const run = useCallback(async (call) => {
    const callId = ++lastCall.current
    setState((s) => ({ ...s, loading: true }))
    try {
      const data = await call()
      if (callId === lastCall.current) setState({ data, error: null, sql: data.sql ?? null, loading: false })
      return data
    } catch (error) {
      if (callId === lastCall.current) setState({ data: null, error, sql: error.sql ?? null, loading: false })
      return null
    }
  }, [])

  return { ...state, run }
}
