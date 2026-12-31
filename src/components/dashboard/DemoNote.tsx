import { FlaskConical } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** A short, honest note on pages whose data is still simulated (no hardware behind it yet). */
export function DemoNote({ textKey }: { textKey: string }) {
  const { t } = useTranslation()
  return (
    <p role="note" className="mb-4 flex items-start gap-2 rounded-xl border border-warn/25 bg-warn/10 px-3.5 py-2.5 text-caption leading-relaxed text-warn">
      <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{t(textKey)}</span>
    </p>
  )
}
