/**
 * Vercel serverless function: GET /api/sensors
 *
 * What the dashboard reads: the newest station reading, the last 24 h of history (1 point per minute),
 * and recent motion events. Public and read-only (the demo dashboard has no login).
 * Response: { configured, latest: {t, ageSec, deviceId, moisture, temperature, humidity, motion, pirReady, soilRaw} | null,
 *             history: [{t, moisture, temperature, humidity}] oldest first (null with ?history=0), events: [{t, type}] oldest first }
 */
interface Res {
  status(code: number): Res
  setHeader(name: string, value: string): void
  json(body: unknown): void
}

async function redis(cmds: (string | number)[][]): Promise<{ result?: unknown }[]> {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new Error('no-redis')
  const r = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
    signal: AbortSignal.timeout(6000),
  })
  if (!r.ok) throw new Error(`redis ${r.status}`)
  return (await r.json()) as { result?: unknown }[]
}

const numOrNull = (v: unknown) => {
  if (v === undefined || v === null || v === 'null' || v === '') return null // a failed sensor is "no value", never 0
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export default async function handler(req: { url?: string }, res: Res) {
  res.setHeader('Access-Control-Allow-Origin', '*') // read-only, so local development can read the deployed data
  res.setHeader('Cache-Control', 'no-store')

  try {
    // ?history=0 : only the newest reading and the events (2 commands, small). The dashboard asks for the full
    // history once and then every few minutes, so the free Redis plan lasts.
    const wantHistory = !(req.url ?? '').includes('history=0')
    const results = await redis([
      ['HGETALL', 'sensor:latest'],
      ['LRANGE', 'sensor:events', 0, 19],
      ...(wantHistory ? [['LRANGE', 'sensor:history', 0, 1439]] : []),
    ])
    const latestRes = results[0]
    const evRes = results[1]
    const histRes = results[2]

    const flat = (latestRes.result as string[] | undefined) ?? []
    const h: Record<string, string> = {}
    for (let i = 0; i + 1 < flat.length; i += 2) h[flat[i]] = flat[i + 1]

    let latest = null
    const ts = Date.parse(h.t ?? '')
    if (Number.isFinite(ts) && numOrNull(h.moisture) !== null) {
      latest = {
        t: h.t,
        ageSec: Math.max(0, Math.round((Date.now() - ts) / 1000)),
        deviceId: h.deviceId ?? 'AS-01',
        moisture: numOrNull(h.moisture) as number,
        temperature: numOrNull(h.temperature),
        humidity: numOrNull(h.humidity),
        motion: h.motion === '1',
        pirReady: h.pirReady === '1',
        soilRaw: numOrNull(h.soilRaw) ?? 0,
      }
    }

    const parse = (rows: unknown): Record<string, unknown>[] =>
      ((rows as string[] | undefined) ?? []).flatMap((s) => {
        try {
          return [JSON.parse(s) as Record<string, unknown>]
        } catch {
          return []
        }
      })

    const history = wantHistory
      ? parse(histRes?.result)
          .map((p) => ({ t: String(p.t), moisture: numOrNull(p.m), temperature: numOrNull(p.te), humidity: numOrNull(p.h) }))
          .filter((p) => p.moisture !== null)
          .reverse()
      : null // not requested
    const events = parse(evRes.result)
      .map((e) => ({ t: String(e.t), type: e.type === 'pump' ? 'pump' : 'motion' }))
      .reverse()

    return res.status(200).json({ configured: true, latest, history, events })
  } catch (err) {
    if (err instanceof Error && err.message === 'no-redis') {
      return res.status(200).json({ configured: false, latest: null, history: [], events: [] })
    }
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Storage failure' })
  }
}
