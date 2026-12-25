/**
 * Vercel serverless function: POST /api/ingest
 *
 * The ESP32 station posts its readings here every ~10 s (and at once when the PIR sees movement).
 * Needs two server-side env vars in Vercel:
 *   DEVICE_KEY                      a long random string; the ESP32 sends the same string in the x-device-key header
 *   KV_REST_API_URL / KV_REST_API_TOKEN   the Upstash Redis connection (added automatically when Redis is connected)
 *
 * What is stored in Redis:
 *   sensor:latest   hash   the newest reading (+ time)
 *   sensor:history  list   one reading per minute, newest first, 24 h
 *   sensor:events   list   motion events (at most one per 30 s), newest first
 */
import { timingSafeEqual } from 'node:crypto'

interface Req {
  method?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}
interface Res {
  status(code: number): Res
  setHeader(name: string, value: string): void
  json(body: unknown): void
}

type Cmd = (string | number)[]

async function redis(cmds: Cmd[]): Promise<{ result?: unknown; error?: string }[]> {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new Error('Redis is not connected')
  const r = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
    signal: AbortSignal.timeout(6000),
  })
  if (!r.ok) throw new Error(`redis ${r.status}`)
  return (await r.json()) as { result?: unknown; error?: string }[]
}

function sameKey(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' })

  const expected = process.env.DEVICE_KEY
  if (!expected) return res.status(503).json({ error: 'DEVICE_KEY is not set on the server' })
  const sent = req.headers['x-device-key']
  if (typeof sent !== 'string' || !sameKey(sent, expected)) return res.status(401).json({ error: 'Wrong device key' })

  let b: Record<string, unknown>
  try {
    b = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as Record<string, unknown>
    if (!b || typeof b !== 'object') throw new Error('empty')
  } catch {
    return res.status(400).json({ error: 'Body must be JSON' })
  }

  const moisture = num(b.soilMoisture)
  if (moisture === null || moisture < 0 || moisture > 100) return res.status(400).json({ error: 'soilMoisture must be 0..100' })
  const temperature = num(b.temperature)
  const humidity = num(b.humidity)
  if (temperature !== null && (temperature < -40 || temperature > 85)) return res.status(400).json({ error: 'temperature out of range' })
  if (humidity !== null && (humidity < 0 || humidity > 100)) return res.status(400).json({ error: 'humidity out of range' })
  const motion = b.motion === 1 || b.motion === true
  const pirReady = b.pirReady === true || b.pirReady === 1
  const soilRaw = num(b.soilRaw) ?? 0
  const deviceId = typeof b.deviceId === 'string' ? b.deviceId.slice(0, 24) : 'AS-01'

  const now = Date.now()
  const t = new Date(now).toISOString()

  try {
    // 2 Redis commands per reading (3 while there is movement): the free Redis plan has a monthly command limit
    const first = await redis([
      ['HSET', 'sensor:latest', 't', t, 'deviceId', deviceId, 'moisture', moisture, 'temperature', temperature ?? 'null',
        'humidity', humidity ?? 'null', 'motion', motion ? 1 : 0, 'pirReady', pirReady ? 1 : 0, 'soilRaw', soilRaw],
      ['SET', 'sensor:histlock', '1', 'EX', 60, 'NX'],
      ...(motion ? [['SET', 'sensor:motionlock', '1', 'EX', 30, 'NX'] as Cmd] : []),
    ])
    const histDue = first[1]?.result === 'OK'
    const motionDue = motion && first[2]?.result === 'OK'

    const more: Cmd[] = []
    if (histDue) {
      more.push(['LPUSH', 'sensor:history', JSON.stringify({ t, m: moisture, te: temperature, h: humidity })])
      more.push(['LTRIM', 'sensor:history', 0, 1439])
    }
    if (motionDue) {
      more.push(['LPUSH', 'sensor:events', JSON.stringify({ t, type: 'motion' })])
      more.push(['LTRIM', 'sensor:events', 0, 49])
    }
    if (more.length) await redis(more)

    return res.status(200).json({ ok: true, saved: { history: histDue, motion: motionDue } })
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Storage failure' })
  }
}
