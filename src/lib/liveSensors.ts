/**
 * Real station readings (ESP32 → /api/ingest → Redis → /api/sensors → here).
 *
 * Live now: soil moisture, air temperature (DHT11), air humidity, motion (PIR).
 * Still simulated: pH, salinity, battery, pump. The dashboard marks those with a "demo" chip.
 *
 * Local development: the Vite dev server has no /api, so put the deployed site in .env.local to see real data:
 *   VITE_SENSOR_API=https://khet-mitra-web.vercel.app
 */
import type { SeriesPoint } from '@/data/types'

/** The farm that has the real station on it */
export const LIVE_FARM_ID = 'farm-main'
/** A reading older than this means the station is silent: the dashboard goes back to simulation */
export const LIVE_MAX_AGE_MS = 90_000
export const LIVE_POLL_MS = 10_000
/** window event sent when the station starts the pump or sees movement (detail: 'pump' | 'motion') */
export const STATION_EVENT = 'km-station'
/** the full 24 h history is fetched at first and then this often; in between only the newest reading */
export const LIVE_HISTORY_REFRESH_MS = 5 * 60_000

export interface LiveReading {
  t: string
  ageSec: number
  deviceId: string
  moisture: number
  temperature: number | null
  humidity: number | null
  motion: boolean
  pirReady: boolean
  soilRaw: number
}

export interface LiveHistoryPoint {
  t: string
  moisture: number | null
  temperature: number | null
  humidity: number | null
}

export interface LiveFeed {
  configured: boolean
  latest: LiveReading | null
  /** oldest first, one point a minute. null = not requested this time (a light poll) */
  history: LiveHistoryPoint[] | null
  /** motion and pump-start events, oldest first */
  events: { t: string; type?: 'motion' | 'pump' }[]
}

const BASE = ((import.meta.env.VITE_SENSOR_API as string | undefined) ?? '').replace(/\/$/, '')

/** null when the API is not there (plain `vite dev`, offline...). The caller then keeps simulating. */
export async function fetchLiveFeed(withHistory = true): Promise<LiveFeed | null> {
  try {
    const res = await fetch(`${BASE}/api/sensors${withHistory ? '' : '?history=0'}`, { signal: AbortSignal.timeout(6000), cache: 'no-store' })
    if (!res.ok) return null
    const body = (await res.json()) as Partial<LiveFeed> | null
    if (!body || typeof body !== 'object' || !('latest' in body)) return null
    return { configured: !!body.configured, latest: body.latest ?? null, history: body.history ?? null, events: body.events ?? [] }
  } catch {
    return null
  }
}

const round = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d

/**
 * Averages the per-minute history into buckets of `stepMin` minutes and keeps the newest `count`.
 * pH and EC are not measured, so each point carries the simulated value from `fill`.
 * Always returns at least 2 points (the charts need two).
 */
export function liveSeries(
  points: LiveHistoryPoint[],
  stepMin: number,
  count: number,
  fill: Pick<SeriesPoint, 'moisture' | 'temperature' | 'humidity' | 'ph' | 'ec'>,
  now = Date.now(),
): SeriesPoint[] {
  const step = stepMin * 60_000
  const buckets = new Map<number, { m: number[]; te: number[]; h: number[] }>()
  for (const p of points) {
    const ts = Date.parse(p.t)
    if (!Number.isFinite(ts) || p.moisture === null) continue
    const key = Math.floor(ts / step) * step
    const b = buckets.get(key) ?? { m: [], te: [], h: [] }
    b.m.push(p.moisture)
    if (p.temperature !== null) b.te.push(p.temperature)
    if (p.humidity !== null) b.h.push(p.humidity)
    buckets.set(key, b)
  }
  const avg = (a: number[], fallback: number) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : fallback)

  const out: SeriesPoint[] = [...buckets.keys()]
    .sort((a, b) => a - b)
    .slice(-count)
    .map((k) => {
      const b = buckets.get(k)!
      return {
        t: new Date(k).toISOString(),
        moisture: round(avg(b.m, fill.moisture), 1),
        temperature: round(avg(b.te, fill.temperature), 1),
        humidity: Math.round(avg(b.h, fill.humidity)),
        ph: fill.ph,
        ec: fill.ec,
      }
    })

  if (out.length === 0) out.push({ t: new Date(now - step).toISOString(), ...fill })
  if (out.length === 1) out.unshift({ ...out[0], t: new Date(Date.parse(out[0].t) - step).toISOString() })
  return out
}
