/**
 * Vercel serverless function: GET /api/mandi-history
 *
 * Returns the mandi prices saved by /api/mandi (see logHistory there), newest 60 days.
 * Response: { points: [{ date: 'YYYY-MM-DD', crop, mandi, price }] }.
 * If Redis is not connected yet, returns an empty list (the dashboard then shows "history will appear").
 */
interface Res {
  status(code: number): Res
  setHeader(name: string, value: string): void
  json(body: unknown): void
}

export default async function handler(_req: unknown, res: Res) {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return res.status(200).json({ points: [], configured: false })

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['HGETALL', 'mandi:history']),
      signal: AbortSignal.timeout(6000),
    })
    if (!r.ok) throw new Error(`redis ${r.status}`)
    const { result } = (await r.json()) as { result?: string[] }
    const flat = result ?? []

    const cutoff = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10)
    const points: { date: string; crop: string; mandi: string; price: number }[] = []
    for (let i = 0; i + 1 < flat.length; i += 2) {
      const [date, crop, mandi] = flat[i].split('|')
      const price = Number(flat[i + 1])
      if (date && crop && mandi && date >= cutoff && Number.isFinite(price)) points.push({ date, crop, mandi, price })
    }
    points.sort((a, b) => a.date.localeCompare(b.date))

    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600')
    return res.status(200).json({ points, configured: true })
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'History unavailable' })
  }
}
