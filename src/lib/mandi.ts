/**
 * Live mandi prices (Agmarknet via data.gov.in).
 *
 * The browser calls our own serverless function /api/mandi (see api/mandi.ts),
 * which holds the data.gov.in key. Any failure (function missing, key unset,
 * offline, no recent prices) returns null so the caller keeps the demo data.
 *
 * What is live: today's modal price per crop per mandi, and which mandi pays most.
 * Weekly change % and the 14-day trend come from our own price history: /api/mandi saves every
 * price it fetches (and a daily cron does too), /api/mandi-history returns it. Until a few days
 * are saved, change shows "—" and the chart shows a "history will appear" note.
 */
import type { MandiRow, MarketData } from '@/data/types'

interface ApiRow {
  crop: string
  mandi: string
  distanceKm: number
  price: number
  date: string // YYYY-MM-DD
}

export interface LiveMandi {
  rows: MandiRow[]
  /** newest price date in the feed, YYYY-MM-DD */
  asOf: string
  /** true when today's feed was empty and the saved last-reported prices are used */
  stale?: boolean
}

export interface HistoryPoint {
  date: string // YYYY-MM-DD
  crop: string
  mandi: string
  price: number
}

const CACHE_TTL_MS = 30 * 60 * 1000
const CROP_ORDER = ['Wheat', 'Groundnut', 'Cotton', 'Cumin']
let cache: { at: number; data: LiveMandi } | null = null

async function load(url: string, stale: boolean): Promise<LiveMandi | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000) })
    if (!res.ok) return null
    const body = (await res.json()) as { rows?: ApiRow[] }
    if (!Array.isArray(body.rows) || !body.rows.length) return null

    const rows: MandiRow[] = [...body.rows]
      .sort((a, b) => CROP_ORDER.indexOf(a.crop) - CROP_ORDER.indexOf(b.crop) || b.price - a.price)
      .map((r) => ({ crop: r.crop, mandi: r.mandi, distanceKm: r.distanceKm, price: r.price, change: null }))
    const asOf = body.rows.reduce((max, r) => (r.date > max ? r.date : max), body.rows[0].date)
    return { rows, asOf, stale }
  } catch {
    // not deployed on Vercel (e.g. plain `vite dev`), offline, or bad JSON
    return null
  }
}

/**
 * Today's prices from /api/mandi. Agmarknet's feed is often empty on Sundays/holidays, so
 * fall back to the last reported prices saved in public/mandi-snapshot.json (flagged stale,
 * and shown with its date). Returns null only if both fail, and the caller shows demo data.
 */
export async function fetchLiveMandi(): Promise<LiveMandi | null> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.data
  const data = (await load('/api/mandi', false)) ?? (await load('/mandi-snapshot.json', true))
  if (data) cache = { at: Date.now(), data }
  return data
}

let historyCache: { at: number; data: HistoryPoint[] } | null = null

/** Saved daily prices from /api/mandi-history. Empty list if Redis is not connected or the call fails. */
export async function fetchMandiHistory(): Promise<HistoryPoint[]> {
  if (historyCache && Date.now() - historyCache.at < CACHE_TTL_MS) return historyCache.data
  try {
    const res = await fetch('/api/mandi-history', { signal: AbortSignal.timeout(9000) })
    if (!res.ok) return []
    const body = (await res.json()) as { points?: HistoryPoint[] }
    const data = Array.isArray(body.points) ? body.points : []
    historyCache = { at: Date.now(), data }
    return data
  } catch {
    return []
  }
}

const DAY_MS = 86_400_000
const dayNum = (iso: string) => Math.floor(new Date(iso).getTime() / DAY_MS)

/** % change vs the newest saved price that is at least 6 days older than `asOf`. null if there is none yet. */
function weeklyChange(row: MandiRow, history: HistoryPoint[], asOf: string): number | null {
  const limit = dayNum(asOf) - 6
  const older = history.filter((p) => p.crop === row.crop && p.mandi === row.mandi && dayNum(p.date) <= limit)
  if (!older.length) return null
  const ref = older.reduce((a, b) => (b.date > a.date ? b : a))
  if (!ref.price) return null
  return Math.round(((row.price - ref.price) / ref.price) * 1000) / 10
}

/** Overlay live prices on the demo MarketData. Grain lots stay demo; change % and trend come from saved history. */
export function mergeLiveMandi(base: MarketData, live: LiveMandi, history: HistoryPoint[] = []): MarketData {
  const hasRows = (crop: string) => live.rows.some((r) => r.crop === crop)

  // Prefer the demo's headline crop; otherwise a grain that is ready to sell,
  // otherwise whichever crop we have prices for.
  const ready = base.grains.filter((g) => g.moisture <= g.safeMax).map((g) => g.crop)
  const crop = [base.best.crop, ...ready, ...live.rows.map((r) => r.crop)].find(hasRows)!

  const cropRows = live.rows.filter((r) => r.crop === crop)
  const top = cropRows.reduce((a, b) => (b.price > a.price ? b : a))
  const nearest = cropRows.reduce((a, b) => (b.distanceKm < a.distanceKm ? b : a))

  const since = dayNum(live.asOf) - 13
  const trend = history
    .filter((p) => p.crop === crop && p.mandi === top.mandi && dayNum(p.date) >= since)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({ date: p.date, price: p.price }))

  return {
    ...base,
    mandi: live.rows.map((r) => ({ ...r, change: weeklyChange(r, history, live.asOf) })),
    best: {
      crop,
      mandi: top.mandi,
      date: live.stale ? live.asOf : new Date().toISOString(), // best price on that day, not a forecast
      price: top.price,
      extraPerQ: Math.max(0, top.price - nearest.price),
    },
    trend,
    source: live.stale ? 'last' : 'live',
    asOf: live.asOf,
  }
}
