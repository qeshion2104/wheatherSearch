import type { IncomingMessage, ServerResponse } from 'node:http'
import { fetchOpenWeather, WeatherServiceError } from './openWeather.ts'
import { parseLocation } from './parseLocation.ts'

export function weatherApi(apiKey: string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')

    function send(status: number, body: unknown = {}) {
      res.writeHead(status)
      res.end(JSON.stringify(body))
    }

    if (req.method !== 'GET') return send(405)
    const params = new URL(req.url ?? '/', 'http://localhost').searchParams
    const location = parseLocation(params.get('q') ?? '')
    if (!location) return send(400)
    if (!apiKey) return send(500, { code: 'MISSING_API_KEY' })

    const cancel = new AbortController()
    res.on('close', () => cancel.abort())
    const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(10_000)])
    try {
      const report = await fetchOpenWeather(location, apiKey, signal)
      if (!report) return send(404)
      send(200, report)
    } catch (error) {
      // Never pass upstream URLs, response bodies or credentials through to the client.
      if (cancel.signal.aborted) return
      if (signal.aborted) return send(504)
      if (error instanceof SyntaxError) return send(502)
      if (error instanceof WeatherServiceError) {
        const status = [400, 401, 403, 404, 429, 502].includes(error.status) ? error.status : 503
        return send(status)
      }
      send(503)
    }
  }
}
