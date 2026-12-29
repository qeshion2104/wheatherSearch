import type { IncomingMessage } from 'node:http'
import { isIP } from 'node:net'

export const productionOrigin = 'https://wheather-search.vercel.app'

export type WeatherAccess =
  | { kind: 'vite' }
  | { kind: 'server', origin: string }
  | { kind: 'vercel', origin: string, verifyBot: () => Promise<{ isBot: boolean }> }

const windowMs = 60_000
const maxPerIp = 10

export function isSameOriginSearch(req: IncomingMessage, access: WeatherAccess) {
  const { host, origin, referer } = req.headers
  const site = req.headers['sec-fetch-site']
  const mode = req.headers['sec-fetch-mode']
  if (!host || (site !== undefined && site !== 'same-origin')) return false
  if (mode !== undefined && mode !== 'same-origin' && mode !== 'cors') return false

  const target = host.toLowerCase()
  const expected = access.kind === 'vite' ? 'http://' + target : access.origin
  if (access.kind === 'vite') {
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(target)) return false
  } else if ('https://' + target !== expected) return false

  // Browsers often omit Origin on same-origin GETs. Reject conflicting signals.
  if (origin !== undefined && origin !== expected) return false
  if (referer !== undefined) {
    const url = URL.parse(referer)
    if (!url || url.origin !== expected || url.username || url.password) return false
  }
  return site === 'same-origin' || origin === expected || !!referer
}

export function clientAddress(req: IncomingMessage, access: WeatherAccess) {
  // Only the Vercel entry point runs behind Vercel's trusted proxy.
  if (access.kind === 'vercel') {
    const ip = req.headers['x-vercel-forwarded-for'] ?? req.headers['x-forwarded-for']
    if (typeof ip === 'string' && isIP(ip)) return ip
  }
  return req.socket.remoteAddress ?? 'unknown'
}

export function createSearchLimiter() {
  const expirations = new Map<string, number[]>()
  let nextCleanup = 0

  // Reserve synchronously before starting either upstream request.
  return function reserveSearch(address: string, now = performance.now()) {
    if (now >= nextCleanup) {
      for (const [ip, times] of expirations) {
        if (times[times.length - 1] <= now) expirations.delete(ip)
      }
      nextCleanup = now + windowMs
    }

    const active = (expirations.get(address) ?? []).filter(time => time > now)
    if (active.length >= maxPerIp) return Math.ceil((active[0] - now) / 1000)

    active.push(now + windowMs)
    expirations.set(address, active)
    return 0
  }
}
