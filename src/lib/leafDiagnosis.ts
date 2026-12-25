import { findLeafDisease, genericLeafDisease, toDiagnosis } from '@/data/leafDiseases'
import type { DiseaseDiagnosis } from '@/data/types'
import { classifyLeaf, type LeafPrediction } from '@/lib/cropModel'
import { LowConfidenceError } from '@/lib/leafErrors'
import { leafScan } from '@/lib/leafScan'

export { LowConfidenceError, NotALeafError } from '@/lib/leafErrors'

/** Without a chosen crop, below this the model is guessing: better to say "not sure" than to give a wrong diagnosis. */
export const MIN_CONFIDENCE = 0.6

/**
 * With a chosen crop the farmer already tells us the crop, so we always show the best answer among that crop's
 * problems. Only if the model puts less than this share of its belief on that crop (it is almost sure the photo
 * shows some other plant) do we say "not sure".
 */
export const MIN_CROP_MASS = 0.01

/**
 * Photos from the internet or a phone look different from the training photos, so the model often puts only a
 * small share on the right crop. The confidence we show is scaled down in that case, instead of hiding the answer.
 * From this share upwards there is no reduction.
 */
export const FULL_TRUST_MASS = 0.3

/** Turns the model output into a diagnosis, or throws LowConfidenceError. Pure, so it can be tested. */
export function decide(p: LeafPrediction, crop: string | null): DiseaseDiagnosis {
  const info = findLeafDisease(p.label) ?? genericLeafDisease(p.label)

  if (crop && p.cropMass !== null) {
    if (p.cropMass < MIN_CROP_MASS || !info) throw new LowConfidenceError(p.label, p.prob, p.cropMass)
    const trust = Math.min(1, Math.sqrt(p.cropMass / FULL_TRUST_MASS))
    return toDiagnosis(info, p.prob * trust) // may be under MIN_CONFIDENCE: the page then shows a "low confidence" note
  }

  if (!info || p.prob < MIN_CONFIDENCE) throw new LowConfidenceError(p.label, p.prob)
  return toDiagnosis(info, p.prob)
}

export async function diagnoseWithModel(file: File): Promise<DiseaseDiagnosis> {
  const crop = leafScan.crop
  const p = await classifyLeaf(file, crop ?? undefined)
  // visible in the browser console (F12) so the thresholds can be tuned with real photos
  console.debug('[Crop Doctor]', { crop, label: p.label, prob: +p.prob.toFixed(3), cropMass: p.cropMass === null ? null : +p.cropMass.toFixed(3), plantFraction: +p.plantFraction.toFixed(3), top: p.top.map((t) => `${t.label} ${(t.prob * 100).toFixed(0)}%`) })
  return decide(p, crop)
}
