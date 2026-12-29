import type { Location, WeatherReport } from '../shared/weather.ts'
import { fetchOpenWeather } from './openWeather.ts'

const lifetimeMs = 5 * 60_000
const maxReports = 512

export function createWeatherLookup(apiKey: string) {
  const reports = new Map<string, { report: WeatherReport, expiresAt: number }>()
  const pending = new Map<string, ReturnType<typeof startLookup>>()

  function startLookup(key: string, location: Location) {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])
    const result = fetchOpenWeather(location, apiKey, signal)
      .then(report => {
        signal.throwIfAborted()
        if (report) {
          reports.set(key, { report, expiresAt: Date.now() + lifetimeMs })
          if (reports.size > maxReports) reports.delete(reports.keys().next().value!)
        }
        return report
      })
      .catch(error => {
        signal.throwIfAborted()
        throw error
      })
      .finally(() => {
        // A disconnected group may already have been replaced by a new lookup.
        if (pending.get(key)?.controller === controller) pending.delete(key)
      })
    return { controller, result, readers: 0 }
  }

  return async function lookup(location: Location, client: AbortSignal) {
    client.throwIfAborted()
    const key = JSON.stringify([location.city.normalize().toLowerCase(), location.country])
    const cached = reports.get(key)
    if (cached) {
      reports.delete(key)
      if (cached.expiresAt > Date.now()) {
        // Refresh eviction order without extending the five-minute lifetime.
        reports.set(key, cached)
        return cached.report
      }
    }

    const shared = pending.get(key) ?? startLookup(key, location)
    pending.set(key, shared)
    shared.readers++
    function disconnect() {
      shared.readers--
      if (shared.readers === 0 && pending.get(key) === shared) {
        pending.delete(key)
        shared.controller.abort()
      }
    }
    client.addEventListener('abort', disconnect, { once: true })
    try {
      return await shared.result
    } finally {
      client.removeEventListener('abort', disconnect)
    }
  }
}
