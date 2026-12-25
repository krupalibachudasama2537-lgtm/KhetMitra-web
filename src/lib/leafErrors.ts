/** Errors the Crop Doctor page turns into friendly messages (it checks `error.name`). */

/** The model is not sure, or the photo does not look like the chosen crop. */
export class LowConfidenceError extends Error {
  readonly best: string
  readonly prob: number
  /** share of the model's belief that sat on the chosen crop (null if no crop was chosen) */
  readonly cropMass: number | null

  constructor(best: string, prob: number, cropMass: number | null = null) {
    super(`Not sure: best guess ${best} at ${Math.round(prob * 100)}%`)
    this.name = 'LowConfidenceError'
    this.best = best
    this.prob = prob
    this.cropMass = cropMass
  }
}

/** The photo does not look like a plant leaf at all (sky, buildings, hands, paper...). */
export class NotALeafError extends Error {
  readonly plantFraction: number

  constructor(plantFraction: number) {
    super(`Not a leaf: only ${Math.round(plantFraction * 100)}% of the photo is plant-coloured`)
    this.name = 'NotALeafError'
    this.plantFraction = plantFraction
  }
}
