import { useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'

const STORAGE_KEY = 'khetmitra.demoTools'
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function readStoredDemoTools(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw === 'true' || raw === '1'
  } catch {
    return false
  }
}

export function setDemoToolsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(enabled))
  } catch {
    // ignore storage errors (e.g. restricted browsing mode)
  }
  emit()
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/**
 * Demo tools visibility: true when ?demo=1 is in the URL or the Settings
 * switch stored under localStorage["khetmitra.demoTools"] is enabled.
 */
export function useDemoTools() {
  const { search } = useLocation()
  const settingEnabled = useSyncExternalStore(subscribe, readStoredDemoTools, () => false)
  const urlEnabled = new URLSearchParams(search).get('demo') === '1'

  return {
    enabled: urlEnabled || settingEnabled,
    settingEnabled,
    urlEnabled,
    setEnabled: setDemoToolsEnabled,
  }
}
