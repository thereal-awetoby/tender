import { useIsFocused } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

/** Runs `fn` every `ms` while the screen is focused and the app is in front. */
export function usePolling(fn: () => unknown, ms: number, enabled: boolean) {
  const saved = useRef(fn)
  saved.current = fn
  const focused = useIsFocused()
  useEffect(() => {
    if (!enabled || !focused) return
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void saved.current()
    }, ms)
    return () => clearInterval(id)
  }, [enabled, focused, ms])
}

/** The current time, ticking every second while `active`. */
export function useNow(active: boolean, ms = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [active, ms])
  return now
}

export function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** False once the component unmounts, for loops that outlive a screen. */
export function useAlive() {
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  return alive
}
