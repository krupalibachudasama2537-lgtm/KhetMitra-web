import { useSyncExternalStore } from 'react'
import { useDashboard } from '@/hooks/useDashboard'
import { simulator } from '@/lib/simulator'

/**
 * true only while the real ESP32 station is sending readings for the selected farm.
 * false for the simulated farms, and as soon as the browser is offline.
 */
export function useLiveStation(): boolean {
  const { farmId } = useDashboard()
  return useSyncExternalStore(
    (onChange) => {
      const unsubscribe = simulator.subscribe(onChange)
      window.addEventListener('online', onChange)
      window.addEventListener('offline', onChange)
      return () => {
        unsubscribe()
        window.removeEventListener('online', onChange)
        window.removeEventListener('offline', onChange)
      }
    },
    () => navigator.onLine && simulator.isLive(farmId),
    () => false,
  )
}
