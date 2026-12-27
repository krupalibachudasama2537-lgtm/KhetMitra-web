/**
 * On-device leaf classifier (TensorFlow.js). The model is trained in ml/crop_doctor_colab.ipynb and
 * its files are copied to public/models/crop-doctor/ (model.json, *.bin shards, labels.json).
 *
 * TensorFlow.js is loaded only when Crop Doctor is first used, so it does not slow down the rest
 * of the site. The photo never leaves the device.
 */
import type * as TF from '@tensorflow/tfjs'
import { NotALeafError } from '@/lib/leafErrors'

const BASE = '/models/crop-doctor'
const MODEL_URL = `${BASE}/model.json`
const LABELS_URL = `${BASE}/labels.json`
const SIZE = 224
const PRE_SIZE = 320 // training photos were first shrunk to this size

interface Loaded {
  tf: typeof TF
  model: TF.GraphModel
  labels: string[]
}

export interface LeafPrediction {
  label: string
  /** probability of `label`. With a chosen crop this is among that crop's classes only (they add up to 1) */
  prob: number
  /** best 3, highest first */
  top: { label: string; prob: number }[]
  /** share of the photo that is plant-coloured (0..1) */
  plantFraction: number
  /** with a chosen crop: how much of the model's total probability sits on that crop's classes, else null */
  cropMass: number | null
}

/** Below this share of plant-coloured pixels the photo is not treated as a leaf. Deliberately low: only clear non-leaves are stopped. */
export const MIN_PLANT_FRACTION = 0.12

let labelsCheck: Promise<string[] | null> | null = null
let loaded: Promise<Loaded> | null = null

/** Reads labels.json. The host may answer a missing file with index.html, so we must parse it as JSON. */
function readLabels(): Promise<string[] | null> {
  labelsCheck ??= fetch(LABELS_URL)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (Array.isArray(j) && j.length && j.every((x) => typeof x === 'string') ? (j as string[]) : null))
    .catch(() => null)
  return labelsCheck
}

/** True once the trained model files have been added to public/models/crop-doctor/. */
export async function isCropModelAvailable(): Promise<boolean> {
  return (await readLabels()) !== null
}

function load(): Promise<Loaded> {
  loaded ??= (async () => {
    const labels = await readLabels()
    if (!labels) throw new Error('Crop Doctor model files are missing')
    const tf = await import('@tensorflow/tfjs')
    await tf.ready()
    const model = await tf.loadGraphModel(MODEL_URL)
    // warm-up so the first real photo is fast
    tf.dispose(model.predict(tf.zeros([1, SIZE, SIZE, 3])) as TF.Tensor)
    return { tf, model, labels }
  })().catch((e) => {
    loaded = null // allow a retry
    throw e
  })
  return loaded
}

/**
 * Where to draw a w×h photo inside a size×size square so the whole photo is visible ("letterbox"):
 * scaled down to fit, centred, the rest left black. This matches how the model was trained
 * (pad_to_aspect_ratio / tf.image.resize_with_pad), so do not change it to a crop.
 */
export function letterboxRect(w: number, h: number, size: number) {
  const scale = Math.min(size / w, size / h)
  const dw = Math.max(1, Math.round(w * scale))
  const dh = Math.max(1, Math.round(h * scale))
  return { dx: Math.floor((size - dw) / 2), dy: Math.floor((size - dh) / 2), dw, dh }
}

/**
 * Share of the photo that is plant-coloured: hue from yellow through green to blue-green, clearly
 * saturated. Black padding and dark shadow are ignored. Sky, buildings, skin, paper and grey objects score low.
 * `rgba` is canvas pixel data (4 numbers per pixel).
 */
export function plantFraction(rgba: ArrayLike<number>): number {
  let counted = 0
  let plant = 0
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i]
    const g = rgba[i + 1]
    const b = rgba[i + 2]
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    if (max < 30) continue // black padding or deep shadow
    counted++
    const d = max - min
    if (d < 0.15 * max) continue // grey, white or washed out
    let h: number
    if (max === r) h = 60 * (((g - b) / d) % 6)
    else if (max === g) h = 60 * ((b - r) / d + 2)
    else h = 60 * ((r - g) / d + 4)
    if (h < 0) h += 360
    if (h >= 35 && h <= 170) plant++ // from yellow-orange, so that skin and orange light do not count
  }
  return counted ? plant / counted : 0
}

/**
 * Keep only the classes of one crop (labels look like "Groundnut___Late_leaf_spot") and scale them to add up to 1.
 * `mass` is how much probability the model had given to that crop before scaling.
 * Returns null if the crop has no classes.
 */
export function restrictToCrop(probs: number[], labels: string[], crop: string) {
  const prefix = `${crop.toLowerCase()}___`
  const keep = new Set<number>()
  labels.forEach((l, i) => {
    if (l.toLowerCase().startsWith(prefix)) keep.add(i)
  })
  if (!keep.size) return null
  let mass = 0
  keep.forEach((i) => (mass += probs[i]))
  return { mass, probs: probs.map((p, i) => (keep.has(i) && mass > 0 ? p / mass : 0)) }
}

/**
 * Step 1 of the training preprocessing: shrink a big photo (smoothly) so that its longer side is at most 320 px.
 * Step 2 (scale to 224 and pad with black) is done by `toInput`.
 */
async function toCanvas(file: File): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('This photo format cannot be read. Please use a JPG or PNG photo.')
  }
  const scale = Math.min(1, PRE_SIZE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

/**
 * The model input, made the same way as in training: plain bilinear resize (no anti-aliasing) and black padding,
 * like tf.image.resize_with_pad. Do not resize with the browser canvas here: its smoothing changes the answers.
 */
function toInput(tf: typeof TF, canvas: HTMLCanvasElement): TF.Tensor {
  const { dx, dy, dw, dh } = letterboxRect(canvas.width, canvas.height, SIZE)
  const photo = tf.cast(tf.browser.fromPixels(canvas), 'float32') as TF.Tensor3D // raw 0..255, the model rescales itself
  const small = tf.image.resizeBilinear(photo, [dh, dw], false, true)
  return small.pad([[dy, SIZE - dh - dy], [dx, SIZE - dw - dx], [0, 0]]).expandDims(0)
}

/** `crop`: the crop the farmer chose (label prefix, e.g. "Groundnut"). Without it all classes compete. */
export async function classifyLeaf(file: File, crop?: string): Promise<LeafPrediction> {
  const [{ tf, model, labels }, canvas] = await Promise.all([load(), toCanvas(file)])

  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
  const plant = pixels ? plantFraction(pixels) : 1
  if (plant < MIN_PLANT_FRACTION) throw new NotALeafError(plant)

  const out = tf.tidy(() => {
    return model.predict(toInput(tf, canvas)) as TF.Tensor
  })
  const probs = Array.from((await out.data()) as Float32Array)
  tf.dispose(out)

  if (probs.length !== labels.length) throw new Error('Model and labels.json do not match')

  let scores = probs
  let cropMass: number | null = null
  const restricted = crop ? restrictToCrop(probs, labels, crop) : null
  if (restricted) {
    scores = restricted.probs
    cropMass = restricted.mass
  }
  const top = scores
    .map((prob, i) => ({ label: labels[i], prob }))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 3)
  return { label: top[0].label, prob: top[0].prob, top, plantFraction: plant, cropMass }
}
