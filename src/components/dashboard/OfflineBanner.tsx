import { WifiOff } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

const READY_KEY = 'agrisaarthi.offlineReady'

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/** Says so when there is no internet (the data on screen may then be old or sample data). */
export function OfflineBanner() {
  const { t } = useTranslation()
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )

  // once per browser: tell the user that the offline copy has been saved
  useEffect(() => {
    let cancelled = false
    void navigator.serviceWorker?.ready.then(() => {
      if (cancelled) return
      try {
        if (localStorage.getItem(READY_KEY)) return
        localStorage.setItem(READY_KEY, '1')
      } catch {
        return
      }
      toast.success(t('dash.offline.ready'))
    })
    return () => {
      cancelled = true
    }
  }, [t])

  if (online) return null
  return (
    <div role="status" className="flex items-start gap-2 border-b border-surface-line bg-warn-soft px-4 py-2 text-xs font-medium text-ink sm:px-6 lg:px-8">
      <WifiOff aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
      <p>{t('dash.offline.banner')}</p>
    </div>
  )
}
