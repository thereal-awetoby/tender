import { Accelerometer } from 'expo-sensors'
import { useEffect, useRef } from 'react'

/** Readings are in g; a firm shake goes well past 2g while walking stays under it. */
const THRESHOLD_G = 2.3
const WINDOW_MS = 700
const COOLDOWN_MS = 2000

/** Calls `onShake` after two strong jolts in quick succession. */
export function useShake(onShake: () => void, enabled: boolean) {
  const handler = useRef(onShake)
  handler.current = onShake

  useEffect(() => {
    if (!enabled) return
    let firstJolt = 0
    let lastShake = 0
    Accelerometer.setUpdateInterval(100)
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const g = Math.sqrt(x * x + y * y + z * z)
      if (g < THRESHOLD_G) return
      const now = Date.now()
      if (now - lastShake < COOLDOWN_MS) return
      if (firstJolt && now - firstJolt <= WINDOW_MS && now - firstJolt > 120) {
        firstJolt = 0
        lastShake = now
        handler.current()
      } else {
        firstJolt = now
      }
    })
    return () => sub.remove()
  }, [enabled])
}
