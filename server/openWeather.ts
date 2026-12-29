import { isObject, isWeatherReport, type Location, type WeatherReport } from '../shared/weather.ts'

export class WeatherServiceError extends Error {
  readonly status: number

  constructor(status: number) {
    super('Weather service request failed')
    this.status = status
  }
}

async function request(path: string, params: Record<string, string>, signal: AbortSignal) {
  const url = new URL(path, 'https://api.openweathermap.org')
  url.search = new URLSearchParams(params).toString()
  const response = await fetch(url, { signal, redirect: 'error' })

  if (!response.ok) throw new WeatherServiceError(response.status)
  if (response.status === 204) return null
  return await response.json() as unknown
}

export async function fetchOpenWeather(
  { city, country }: Location,
  apiKey: string,
  signal: AbortSignal,
): Promise<WeatherReport | null> {
  const places = await request('/geo/1.0/direct', {
    q: country ? `${city},${country}` : city, limit: '5', appid: apiKey,
  }, signal)

  if (!places || (Array.isArray(places) && !places.length)) return null
  if (!Array.isArray(places)) throw new WeatherServiceError(502)
  const place = places.find(item => isObject(item) && (!country || item.country === country))
  if (!place && places.every(item => isObject(item) && typeof item.country === 'string')) return null
  if (!isObject(place) || typeof place.lat !== 'number' || typeof place.lon !== 'number'
    || !(Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180)) {
    throw new WeatherServiceError(502)
  }

  const data = await request('/data/2.5/weather', {
    lat: String(place.lat), lon: String(place.lon), units: 'metric', appid: apiKey,
  }, signal)
  if (data === null) return null
  if (!isObject(data) || !isObject(data.main) || !Array.isArray(data.weather)
    || !isObject(data.weather[0]) || typeof data.dt !== 'number') {
    throw new WeatherServiceError(502)
  }

  // Keep the geocoded name. The closest weather station may belong to a nearby town.
  const report = {
    city: place.name,
    country: place.country,
    temperature: data.main.temp,
    high: data.main.temp_max,
    low: data.main.temp_min,
    humidity: data.main.humidity,
    condition: data.weather[0].main,
    description: data.weather[0].description,
    observedAt: data.dt * 1000,
    utcOffset: data.timezone,
  }
  if (!isWeatherReport(report)) throw new WeatherServiceError(502)
  return report
}
