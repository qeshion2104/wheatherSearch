import { isWeatherReport } from '../../shared/weather.ts'

const messages: Record<number, string> = {
  400: 'Check the city and country. Try “Taipei, Taiwan” or “Taipei, TW”.',
  401: 'OpenWeather could not verify the API key. Check the key and its activation.',
  403: 'OpenWeather access denied. Check the API subscription.',
  404: 'Location not found. Check the city and country, then try again.',
  429: 'Too many searches. Please wait a minute and try again.',
  502: 'The weather service returned an unexpected response. Please retry.',
  504: 'The search timed out. Please try again.',
}

export async function fetchWeather(query: string, signal: AbortSignal) {
  const params = new URLSearchParams({ q: query })
  const response = await fetch('/api/weather?' + params, { signal, cache: 'no-store' })
  if (response.status === 204) throw new Error(messages[404])
  if (!response.ok) {
    if (response.status === 500) {
      const body = await response.json().catch(() => null)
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
