/**
 * Vercel serverless function: GET /api/mandi
 *
 * Proxies the government "Current Daily Price of Various Commodities from
 * Various Markets (Mandi)" dataset (Agmarknet, via data.gov.in) so the API key
 * stays on the server and the browser never hits CORS problems.
 *
 * Needs the env var DATA_GOV_API_KEY (free: data.gov.in → My Account → API key).
 * Set it in Vercel → Project Settings → Environment Variables. Never prefix it
 * with VITE_, that would ship it to the browser.
 *
 * The frontend (src/lib/mandi.ts) falls back to demo data if this fails.
 */

const RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070'
const STATE = 'Gujarat'
const MAX_AGE_DAYS = 10 // ignore a mandi whose latest report is older than this

/** dashboard crop name → commodity name used by Agmarknet */
const COMMODITIES: Record<string, string> = {
  Wheat: 'Wheat',
  Groundnut: 'Groundnut',
  Cotton: 'Cotton',
  Cumin: 'Cumin Seed(Jeera)',
}

/** mandis shown on the dashboard + distance from the farm (km) */
const MANDIS = [
  { name: 'Rajkot', km: 18 },
  { name: 'Gondal', km: 34 },
  { name: 'Jasdan', km: 26 },
  { name: 'Unjha', km: 245 },
]

interface Req {
  method?: string
  url?: string
}
interface Res {
  status(code: number): Res
  setHeader(name: string, value: string): void
  json(body: unknown): void
}
interface AgmarknetRecord {
  state?: string
  market?: string
  arrival_date?: string // dd/mm/yyyy
  modal_price?: string | number
  min_price?: string | number
  max_price?: string | number
}

async function fetchCommodity(key: string, commodity: string): Promise<AgmarknetRecord[]> {
  // data.gov.in has used both filter spellings over time, so try both.
  for (const stateFilter of ['filters[state.keyword]', 'filters[state]']) {
    const url = new URL(`https://api.data.gov.in/resource/${RESOURCE}`)
    url.searchParams.set('api-key', key)
    url.searchParams.set('format', 'json')
    url.searchParams.set('limit', '500')
    url.searchParams.set('filters[commodity]', commodity)
    url.searchParams.set(stateFilter, STATE)

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (res.status === 401 || res.status === 403) throw new Error('data.gov.in rejected the API key')
    if (!res.ok) continue
    const body = (await res.json()) as { records?: AgmarknetRecord[] }
    const records = (body.records ?? []).filter((r) => String(r.state ?? '').toLowerCase() === STATE.toLowerCase())
    if (records.length) return records
  }
  return []
}

/**
 * Price history: every successful fetch saves each (date | crop | mandi) → price into a Redis hash.
 * Same field = same value, so repeating the call never creates duplicates. Needs an Upstash Redis
 * database connected in Vercel (env KV_REST_API_URL + KV_REST_API_TOKEN). Without it, history is skipped.
 * A daily Vercel Cron (vercel.json) calls /api/mandi?log=1 so history builds even with no visitors.
 */
async function logHistory(rows: { crop: string; mandi: string; price: number; date: string }[]) {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return
  const args = rows.flatMap((r) => [`${r.date}|${r.crop}|${r.mandi}`, String(r.price)])
  await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(['HSET', 'mandi:history', ...args]),
    signal: AbortSignal.timeout(4000),
  })
}

/** "19/12/2026" → "2026-12-19" */
function toIso(ddmmyyyy: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ddmmyyyy.trim())
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

export default async function handler(req: Req, res: Res) {
  if (req.method && req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const key = process.env.DATA_GOV_API_KEY
  if (!key) return res.status(503).json({ error: 'DATA_GOV_API_KEY is not set on the server' })

  try {
    const crops = Object.keys(COMMODITIES)
    const results = await Promise.all(crops.map((c) => fetchCommodity(key, COMMODITIES[c])))

    const cutoff = Date.now() - MAX_AGE_DAYS * 86_400_000
    const rows: { crop: string; mandi: string; distanceKm: number; price: number; min: number; max: number; date: string }[] = []

    results.forEach((records, i) => {
      for (const mandi of MANDIS) {
        const inMandi = records.filter((r) => (r.market ?? '').toLowerCase().startsWith(mandi.name.toLowerCase()))
        // keep only the most recent reporting day for this mandi
        const dated = inMandi
          .map((r) => ({ r, iso: toIso(r.arrival_date ?? '') }))
          .filter((x): x is { r: AgmarknetRecord; iso: string } => x.iso !== null)
        if (!dated.length) continue
        const latest = dated.reduce((a, b) => (b.iso > a.iso ? b : a)).iso
        if (new Date(latest).getTime() < cutoff) continue

        // several varieties/grades can be reported on one day → average them
        const day = dated.filter((x) => x.iso === latest).map((x) => x.r)
        const avg = (pick: (r: AgmarknetRecord) => string | number | undefined) => {
          const nums = day.map((r) => Number(pick(r))).filter((n) => Number.isFinite(n) && n > 0)
          return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0
        }
        const price = avg((r) => r.modal_price)
        if (!price) continue

        rows.push({
          crop: crops[i],
          mandi: `${mandi.name} APMC`,
          distanceKm: mandi.km,
          price,
          min: avg((r) => r.min_price),
          max: avg((r) => r.max_price),
          date: latest,
        })
      }
    })

    if (!rows.length) return res.status(502).json({ error: 'No recent mandi prices found for the configured mandis' })

    // history logging must never break the response
    await logHistory(rows).catch(() => undefined)

    // the cron call (?log=1) must always run the function, so it is never served from cache
    const isCron = (req.url ?? '').includes('log=1')
    res.setHeader('Cache-Control', isCron ? 'no-store' : 's-maxage=3600, stale-while-revalidate=86400')
    return res.status(200).json({ rows, fetchedAt: new Date().toISOString() })
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream failure' })
  }
}
