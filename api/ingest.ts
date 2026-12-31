/**
 * Vercel serverless function: POST /api/ingest
 *
 * The ESP32 station posts its readings here every ~10 s (and at once when the PIR sees movement).
 * Needs two server-side env vars in Vercel:
 *   DEVICE_KEY                      a long random string; the ESP32 sends the same string in the x-device-key header
 *   KV_REST_API_URL / KV_REST_API_TOKEN   the Upstash Redis connection (added automatically when Redis is connected)
 *
 * Telegram alerts (optional; without the first two variables no alert is sent):
 *   TELEGRAM_BOT_TOKEN              from @BotFather
 *   TELEGRAM_CHAT_ID                who gets the messages (several: separate with commas)
 *   ALERT_LANG                      en, hi or gu (default hi); several with commas, e.g. gu,hi,en (one message with all of them)
 *
 * What is stored in Redis:
 *   sensor:latest   hash   the newest reading (+ time)
 *   sensor:history  list   one reading per minute, newest first, 24 h
 *   sensor:events   list   motion events (at most one per 30 s) and pump starts, newest first
 *   alert:dry       lock   "dry soil" already sent (6 h, or until the soil is wet again)
 *   alert:motion    lock   "movement" already sent (10 min)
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

// ---- Telegram alerts ----

const DRY_BELOW = 25 // %, the same limit at which the dashboard marks moisture critical
const WET_AGAIN = 30 // %, only after this can a new "dry" alert be sent (stops repeats when the value hovers near 25)
const DRY_REPEAT_SEC = 6 * 60 * 60 // still dry: remind after this long
const MOTION_REPEAT_SEC = 10 * 60

const TEXT = {
  en: {
    dry: (m: number) => `KhetMitra: the field is dry. Soil moisture is ${m}% (limit ${DRY_BELOW}%). Please check and irrigate.`,
    motion: 'KhetMitra: movement detected near the station. The sensor cannot tell what moved. Please check.',
  },
  hi: {
    dry: (m: number) => `KhetMitra: खेत सूखा है। मिट्टी की नमी ${m}% है (सीमा ${DRY_BELOW}%)। जाँच कर सिंचाई करें।`,
    motion: 'KhetMitra: स्टेशन के पास हलचल हुई है। सेंसर यह नहीं बता सकता कि क्या हिला। कृपया जाँच करें।',
  },
  gu: {
    dry: (m: number) => `KhetMitra: ખેતર સૂકું છે. જમીનનો ભેજ ${m}% છે (મર્યાદા ${DRY_BELOW}%). તપાસીને પિયત આપો.`,
    motion: 'KhetMitra: સ્ટેશન પાસે હલચલ થઈ છે. શું હલ્યું તે સેન્સર કહી શકતું નથી. કૃપા કરી તપાસો.',
  },
}

/** ALERT_LANG "gu,hi,en" → those languages in that order. Unknown names are skipped; nothing valid means Hindi. */
function alertLangs(value: string | undefined) {
  const list = (value ?? '').split(',').map((l) => l.trim().toLowerCase())
  const known = list.filter((l): l is keyof typeof TEXT => l === 'en' || l === 'hi' || l === 'gu')
  return known.length ? [...new Set(known)] : (['hi'] as const)
}

type AlertResult = 'sent' | 'already-sent' | 'failed'

/** true if at least one chat got the message. The token is part of the URL, so errors are never logged or returned. */
async function sendTelegram(token: string, chats: string[], text: string): Promise<boolean> {
  const results = await Promise.all(
    chats.map(async (chat_id) => {
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id, text }),
          signal: AbortSignal.timeout(2500), // the station waits for our answer
        })
        if (!r.ok) console.warn(`[alert] Telegram answered ${r.status}`)
        return r.ok
      } catch {
        console.warn('[alert] Telegram could not be reached')
        return false
      }
    }),
  )
  return results.some(Boolean)
}

/** Sends the message unless the lock says it was sent recently. A failed send frees the lock, so it is tried again. */
async function alertOnce(lock: string, seconds: number, token: string, chats: string[], text: string): Promise<AlertResult> {
  const [set] = await redis([['SET', lock, '1', 'EX', seconds, 'NX']])
  if (set?.result !== 'OK') return 'already-sent'
  if (await sendTelegram(token, chats, text)) return 'sent'
  await redis([['DEL', lock]])
  return 'failed'
}

/** `dryCheck` is true once a minute only, to save Redis commands. Never throws: a reading is saved even if alerts fail. */
async function sendAlerts(moisture: number, dryCheck: boolean, newMotion: boolean) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chats = (process.env.TELEGRAM_CHAT_ID ?? '').split(',').map((c) => c.trim()).filter(Boolean)
  if (!token || !chats.length) return 'off'

  const texts = alertLangs(process.env.ALERT_LANG).map((l) => TEXT[l])
  const dryText = texts.map((x) => x.dry(moisture)).join('\n\n')
  const motionText = texts.map((x) => x.motion).join('\n\n')
  const out: { dry?: AlertResult; motion?: AlertResult } = {}
  try {
    if (dryCheck && moisture < DRY_BELOW) out.dry = await alertOnce('alert:dry', DRY_REPEAT_SEC, token, chats, dryText)
    else if (dryCheck && moisture >= WET_AGAIN) await redis([['DEL', 'alert:dry']])
    if (newMotion) out.motion = await alertOnce('alert:motion', MOTION_REPEAT_SEC, token, chats, motionText)
  } catch {
    console.warn('[alert] could not check the alert lock in Redis')
  }
  return out
}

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
  const pumpStart = b.pumpStart === true || b.pumpStart === 1 // sent once, when the station switches the pump on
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
    if (pumpStart) {
      more.push(['LPUSH', 'sensor:events', JSON.stringify({ t, type: 'pump' })])
      more.push(['LTRIM', 'sensor:events', 0, 49])
    }
    if (more.length) await redis(more)

    // the PIR gives false signals while it warms up, so movement counts only when it is ready
    const alerts = await sendAlerts(moisture, histDue, motionDue && pirReady)

    return res.status(200).json({ ok: true, saved: { history: histDue, motion: motionDue }, alerts })
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Storage failure' })
  }
}
