export interface Location {
  city: string
  country: string
}

export interface WeatherReport extends Location {
  temperature: number
  high: number
  low: number
  humidity: number
  condition: string
  description: string
  observedAt: number
  utcOffset: number
}

export function locationLabel({ city, country }: Location) {
  return `${city}, ${country}`
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 120
}

export function isLocation(value: unknown): value is Location {
  return isObject(value) && isText(value.city) && typeof value.country === 'string'
    && /^[A-Z]{2}$/.test(value.country)
}

export function isWeatherReport(value: unknown): value is WeatherReport {
  if (!isObject(value) || !isLocation(value)) return false

  return isText(value.condition) && isText(value.description)
    && [value.temperature, value.high, value.low].every(Number.isFinite)
    && typeof value.humidity === 'number' && value.humidity >= 0 && value.humidity <= 100
    && typeof value.observedAt === 'number' && value.observedAt > 0 && value.observedAt < 1e13
    && typeof value.utcOffset === 'number' && Math.abs(value.utcOffset) <= 14 * 3600
}
