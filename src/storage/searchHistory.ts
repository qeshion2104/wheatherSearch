import { isLocation, locationLabel, type Location } from '../../shared/weather.ts'
import { readStorage, writeStorage } from './browserStorage.ts'

export interface HistoryEntry extends Location {
  searchedAt: number
}

const maxEntries = 20

const historyKey = 'weather.history.live.v1'

export function saveHistory(entries: HistoryEntry[]) {
  writeStorage(historyKey, entries)
}

export function readHistory(): HistoryEntry[] {
  const saved = readStorage(historyKey)
  if (!Array.isArray(saved)) return []

  const seen = new Set<string>()
  return saved.filter((entry): entry is HistoryEntry => {
    if (!isLocation(entry) || !('searchedAt' in entry) || typeof entry.searchedAt !== 'number'
      || !(entry.searchedAt > 0 && entry.searchedAt < 1e13)) return false
    const label = locationLabel(entry)
    if (seen.has(label)) return false
    seen.add(label)
    return true
  }).slice(0, maxEntries)
}

export function addSearch(entries: HistoryEntry[], { city, country }: Location, searchedAt: number) {
  const entry = { city, country, searchedAt }
  const others = entries.filter(item => locationLabel(item) !== locationLabel(entry))
  return [entry, ...others].slice(0, maxEntries)
}
