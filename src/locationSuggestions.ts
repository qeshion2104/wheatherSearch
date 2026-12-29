import { locationLabel } from '../shared/weather.ts'
import type { HistoryEntry } from './storage/searchHistory.ts'

function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/臺/g, '台')
    .replace(/\s*,\s*/g, ',').trim().toLowerCase()
}

export type CityIndex = Map<string, { label: string, name: string, key: string }[]>

// Each first-character bucket keeps the GeoNames population order.
export function indexCities(text: string): CityIndex {
  const index: CityIndex = new Map()
  for (const line of text.trimEnd().split(/\r?\n/)) {
    const [label, ...aliases] = line.split('\t')
    if (label.length > 120 || !/^[^,<>]+, [A-Z]{2}$/.test(label)) throw new Error('Invalid city data')
    const name = normalize(label)
    const keys = new Set([name, ...aliases.map(alias => normalize(alias) + name.slice(-3))])
    for (const key of keys) {
      const bucket = index.get(key[0]) ?? []
      bucket.push({ label, name, key })
      index.set(key[0], bucket)
    }
  }
  return index
}

const maxSuggestions = 5

export function suggestLocations(query: string, history: HistoryEntry[], index?: CityIndex) {
  const prefix = normalize(query)
  const results: { value: string, recent: boolean }[] = []
  const seen = new Set<string>()

  function add(value: string, recent: boolean, name: string) {
    const key = normalize(value)
    if (seen.has(key) || seen.has(name)) return
    seen.add(key)
    seen.add(name)
    results.push({ value, recent })
  }

  for (const entry of history) {
    const label = locationLabel(entry)
    const name = normalize(label)
    const value = entry.query || label
    if (normalize(value).startsWith(prefix) || name.startsWith(prefix)) add(value, true, name)
    if (results.length === maxSuggestions) return results
  }
  if (!prefix) return results

  for (const { label, name, key } of index?.get(prefix[0]) ?? []) {
    if (key.startsWith(prefix)) add(label, false, name)
    if (results.length === maxSuggestions) break
  }
  return results
}
