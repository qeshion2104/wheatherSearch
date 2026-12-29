import type { IncomingMessage, ServerResponse } from 'node:http'
import { WeatherServiceError } from './openWeather.ts'
import { parseLocation } from './parseLocation.ts'
import { clientAddress, createSearchLimiter, isSameOriginSearch, productionOrigin, type WeatherAccess } from './weatherAccess.ts'
import { createWeatherLookup } from './weatherCache.ts'

export function weatherApi(apiKey: string, access: WeatherAccess = { kind: 'server', origin: productionOrigin }) {
  const reserveSearch = createSearchLimiter()
  const lookup = createWeatherLookup(apiKey)

  return async (req: IncomingMessage, res: ServerResponse) => {
    res.removeHeader('Access-Control-Allow-Origin')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')

    function send(status: number, body: unknown = {}) {
      res.writeHead(status)
      res.end(JSON.stringify(body))
    }

    if (req.method !== 'GET') return send(405)
    if (!isSameOriginSearch(req, access)) return send(403, { code: 'ORIGIN_DENIED' })

    const params = new URL(req.url ?? '/', 'http://localhost').searchParams
    const location = parseLocation(params.get('q') ?? '')
    if (!location) return send(400)
    if (!apiKey) return send(500, { code: 'MISSING_API_KEY' })

    const retryAfter = reserveSearch(clientAddress(req, access))
    if (retryAfter) {
      res.setHeader('Retry-After', retryAfter)
      return send(429, { code: 'RATE_LIMITED' })
    }

    // Verify every Vercel request, including cache hits and concurrent readers.
    if (access.kind === 'vercel') {
      try {
        const verdict = await access.verifyBot()
        if (verdict.isBot === true) return send(403, { code: 'BOT_DENIED' })
        if (verdict.isBot !== false) return send(503, { code: 'BOT_CHECK_UNAVAILABLE' })
      } catch {
        return send(503, { code: 'BOT_CHECK_UNAVAILABLE' })
      }
    }

    if (res.destroyed) return
    const cancel = new AbortController()
    res.once('close', () => cancel.abort())
    try {
      const report = await lookup(location, cancel.signal)
      if (cancel.signal.aborted) return
      if (!report) return send(404)
      send(200, report)
    } catch (error) {
      // Never pass upstream URLs, response bodies or credentials through to the client.
      if (cancel.signal.aborted) return
      if (error instanceof DOMException && error.name === 'TimeoutError') return send(504)
      if (error instanceof SyntaxError) return send(502)
      if (error instanceof WeatherServiceError) {
        const status = [400, 401, 403, 404, 429, 502].includes(error.status) ? error.status : 503
        return send(status)
      }
      send(503)
    }
  }
}
