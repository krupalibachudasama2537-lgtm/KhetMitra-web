import { useSyncExternalStore } from 'react'
import { simulator } from '@/lib/simulator'

/** true while the real ESP32 station is sending readings (updates every few seconds) */
export function useLiveStation(): boolean {
  return useSyncExternalStore(
    (onChange) => simulator.subscribe(onChange),
    () => simulator.isLive(),
    () => false,
  )
}
