import { Droplets, PawPrint } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { STATION_EVENT } from '@/lib/liveSensors'

/** Pop-up on every dashboard page when the real station starts the pump or sees movement. */
export function StationPopups() {
  const { t } = useTranslation()

  useEffect(() => {
    const show = (event: Event) => {
      const pump = (event as CustomEvent<string>).detail === 'pump'
      const options = { duration: 10_000, closeButton: true }
      if (pump) {
        toast.success(t('dash.stationPopup.pumpTitle'), { ...options, description: t('dash.stationPopup.pumpText'), icon: <Droplets className="size-5" /> })
      } else {
        toast.warning(t('dash.stationPopup.motionTitle'), { ...options, description: t('dash.stationPopup.motionText'), icon: <PawPrint className="size-5" /> })
      }
    }
    window.addEventListener(STATION_EVENT, show)
    return () => window.removeEventListener(STATION_EVENT, show)
  }, [t])

  return null
}
