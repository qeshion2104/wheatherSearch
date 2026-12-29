const pad = (value: number) => String(value).padStart(2, '0')

// Observations use the city's offset. Search history uses the device's local time.
export function formatWeatherTime(timestamp: number, offsetSeconds?: number) {
  const offset = offsetSeconds ?? -new Date(timestamp).getTimezoneOffset() * 60
  const date = new Date(timestamp + offset * 1000)
  const hours = date.getUTCHours()
  const day = [pad(date.getUTCDate()), pad(date.getUTCMonth() + 1), date.getUTCFullYear()].join('-')
  return `${day} ${pad(hours % 12 || 12)}:${pad(date.getUTCMinutes())}${hours < 12 ? 'am' : 'pm'}`
}
