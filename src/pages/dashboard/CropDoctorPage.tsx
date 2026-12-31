import { CheckCircle2, Leaf, Lightbulb } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnalysisError, AnalyzingCard, ConfidenceBar, PhotoPreview } from '@/components/dashboard/diagnosis'
import { ListenButton } from '@/components/dashboard/ListenButton'
import { PhotoUpload } from '@/components/dashboard/PhotoUpload'
import { EmptyState, PageHeader, StatusBadge } from '@/components/dashboard/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SUPPORTED_CROPS } from '@/data/leafDiseases'
import { useDashboard } from '@/hooks/useDashboard'
import { useDiagnosis } from '@/hooks/useDiagnosis'
import { useGlossary } from '@/hooks/useGlossary'
import { api } from '@/lib/api'
import { MIN_CONFIDENCE } from '@/lib/leafDiagnosis'
import { LowConfidenceError } from '@/lib/leafErrors'
import { leafScan } from '@/lib/leafScan'

const AUTO = 'auto'

export default function CropDoctorPage() {
  const { t } = useTranslation()
  const { g, loc, lang } = useGlossary()
  const diag = useDiagnosis(api.diagnoseLeaf)
  const { farm } = useDashboard()

  // The farmer picks the crop (default: the crop on this farm). The model then only chooses among that crop's problems.
  const [choice, setChoice] = useState<string | null>(null)
  const crop = choice ?? (farm && SUPPORTED_CROPS.includes(farm.crop) ? farm.crop : AUTO)
  useEffect(() => {
    leafScan.crop = crop === AUTO ? null : crop
  }, [crop])
  const pickCrop = (value: string) => {
    leafScan.crop = value === AUTO ? null : value // set before re-running, the effect comes too late
    setChoice(value)
    if (diag.preview) diag.retry()
  }

  return (
    <>
      <PageHeader
        title={t('dash.doctor.title')}
        subtitle={t('dash.doctor.subtitle')}
        actions={<Badge variant="brand">{t('dash.doctor.offline')}</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {diag.preview ? (
            <PhotoPreview src={diag.preview} phase={diag.phase} onReset={diag.reset} />
          ) : (
            <Card className="p-4 sm:p-5">
              <PhotoUpload title={t('dash.doctor.uploadTitle')} onSelect={diag.start} />
            </Card>
          )}
          <Card className="p-5">
            <Label htmlFor="crop-select">{t('dash.doctor.cropLabel')}</Label>
            <Select value={crop} onValueChange={pickCrop}>
              <SelectTrigger id="crop-select" className="mt-2 h-11 sm:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={AUTO}>{t('dash.doctor.cropAuto')}</SelectItem>
                {SUPPORTED_CROPS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {g(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-2 text-caption leading-relaxed text-ink/60">{t('dash.doctor.cropHint')}</p>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t('dash.doctor.tipsTitle')}</CardTitle>
              <Lightbulb className="size-4 text-warn" />
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-ink/70">
                {(['tip1', 'tip2', 'tip3'] as const).map((k) => (
                  <li key={k} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />
                    {t(`dash.doctor.${k}`)}
                  </li>
                ))}
              </ul>
              <p className="mt-3 rounded-xl bg-surface p-3 text-caption leading-relaxed text-ink/70">{t('dash.doctor.supported')}</p>
            </CardContent>
          </Card>
        </div>

        <div aria-live="polite">
          {diag.phase === 'idle' && (
            <Card>
              <EmptyState icon={Leaf} title={t('dash.doctor.resultTitle')} body={t('dash.doctor.emptyResult')} className="py-16" />
            </Card>
          )}
          {diag.phase === 'analyzing' && <AnalyzingCard />}
          {diag.phase === 'error' &&
            (diag.error?.name === 'LowConfidenceError' || diag.error?.name === 'NotALeafError' ? (
              <Card role="alert" className="p-6 text-center">
                <p className="text-sm font-semibold text-warn">
                  {diag.error.name === 'NotALeafError' ? t('dash.doctor.notLeafTitle') : t('dash.doctor.unsureTitle')}
                </p>
                <p className="mt-2 text-body-sm leading-relaxed text-ink/70">
                  {diag.error.name === 'NotALeafError' ? t('dash.doctor.notLeafBody') : t('dash.doctor.unsureBody')}
                </p>
                {import.meta.env.DEV && diag.error instanceof LowConfidenceError && (
                  <p className="mt-3 font-mono text-caption text-ink/50">
                    test info: closest {diag.error.best} {Math.round(diag.error.prob * 100)}%
                    {diag.error.cropMass !== null && ` · crop match ${(diag.error.cropMass * 100).toFixed(1)}%`}
                  </p>
                )}
                <Button variant="outline" size="sm" shape="rounded" className="mt-4 h-11 sm:h-9" onClick={diag.reset}>
                  {t('dash.doctor.newScan')}
                </Button>
              </Card>
            ) : (
              <AnalysisError message={diag.error?.message} onRetry={diag.retry} />
            ))}
          {diag.phase === 'done' && diag.result && (
            <Card>
              <CardHeader>
                <div>
                  <p className="text-caption font-semibold uppercase tracking-wider text-ink/60">{t('dash.doctor.resultTitle')}</p>
                  <CardTitle className="mt-1 text-xl font-semibold leading-snug">{loc(diag.result.disease)}</CardTitle>
                  <p className="mt-1 text-xs text-ink/60">{g(diag.result.crop)}</p>
                </div>
                <StatusBadge status={diag.result.severity} />
              </CardHeader>
              <CardContent className="space-y-5">
                <ConfidenceBar value={diag.result.confidence} />
                {diag.result.confidence < MIN_CONFIDENCE && (
                  <p role="status" className="rounded-xl bg-warn/10 p-3 text-sm leading-relaxed text-warn">
                    {t('dash.doctor.lowConfNote')}
                  </p>
                )}

                <div>
                  <h3 className="text-sm font-semibold">{t('dash.doctor.treatment')}</h3>
                  <ol className="mt-3 space-y-2.5">
                    {loc(diag.result.treatment).map((step, i) => (
                      <li key={step} className="flex gap-3 rounded-xl bg-surface p-3 text-sm leading-relaxed">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-caption font-bold text-white">{i + 1}</span>
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap gap-2">
                  <ListenButton variant="solid" lang="gu" label={t('dash.doctor.listenGu')} build={() => diag.result!.voice.gu} />
                  {lang !== 'gu' && (
                    <ListenButton
                      lang={lang}
                      label={t('dash.common.listenIn', { lang: t(`dash.common.langName.${lang}`) })}
                      build={() => diag.result!.voice[lang]}
                    />
                  )}
                </div>
                <p lang="gu" className="rounded-xl border border-surface-line p-3 text-body-sm leading-relaxed text-ink/65">
                  {diag.result.voice.gu}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
