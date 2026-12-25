/**
 * Settings the Crop Doctor page hands to the on-device model.
 * `crop` is the crop the farmer picked (a label prefix such as "Groundnut"), or null for "not sure".
 * A tiny shared object so the API function keeps its (file) signature.
 */
export const leafScan: { crop: string | null } = { crop: null }
