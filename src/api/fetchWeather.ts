import { isWeatherReport } from '../../shared/weather.ts'

const messages: Record<number, string> = {
  400: 'Check the city and country. Try “Taipei, Taiwan” or “Taipei, TW”.',
  401: 'OpenWeather could not verify the API key. Check the key and its activation.',
  403: 'OpenWeather access denied. Check the API subscription.',
  404: 'Location not found. Check the city and country, then try again.',
  502: 'The weather service returned an unexpected response. Please retry.',
  504: 'The search timed out. Please try again.',
}

export class SearchLimitError extends Error {
  readonly seconds: number

  constructor(retryAfter: string | null) {
    super('Too many searches.')
    // The local limiter sends seconds. An upstream or firewall 429 may omit the header.
    const seconds = Number(retryAfter)
    this.seconds = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 60
  }
}

export async function fetchWeather(query: string, signal: AbortSignal) {
  const params = new URLSearchParams({ q: query })
  const response = await fetch('/api/weather?' + params, {
    signal, cache: 'no-store', mode: 'same-origin', redirect: 'error',
  })
  if (response.status === 204) throw new Error(messages[404])
  if (!response.ok) {
    if (response.status === 429) throw new SearchLimitError(response.headers.get('Retry-After'))
    if (response.status === 403 || response.status === 500 || response.status === 503) {
      const body = await response.json().catch(() => null)
      if (body?.code === 'BOT_DENIED' || (response.status === 403 && !body)) {
        throw new Error('Browser verification failed. Refresh the page and try again.')
      }
      if (body?.code === 'BOT_CHECK_UNAVAILABLE') {
        throw new Error('Browser verification is temporarily unavailable. Please try again later.')
      }
      if (body?.code === 'ORIGIN_DENIED') {
        throw new Error('Open the weather site in your browser and search from there.')
      }
      if (body?.code === 'MISSING_API_KEY') {
        throw new Error('Weather search needs an OpenWeather API key. Check the server configuration.')
      }
    }
    throw new Error(messages[response.status] ?? 'Weather service unavailable. Please try again.')
  }

  const report: unknown = await response.json()
  if (!isWeatherReport(report)) throw new Error(messages[502])
  return report
}
