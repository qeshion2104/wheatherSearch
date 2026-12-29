import { isLocation, isText, locationLabel, type Location } from '../../shared/weather.ts'
import { readStorage, writeStorage } from './browserStorage.ts'

export interface HistoryEntry extends Location {
  searchedAt: number
  query?: string
  isFavorite?: boolean
}

const maxRecent = 20

const historyKey = 'weather.history.live.v1'

export function saveHistory(entries: HistoryEntry[]) {
  writeStorage(historyKey, entries)
}

// Keep storage chronological for autocomplete. Only the history list groups favorites.
export function historyForDisplay(entries: HistoryEntry[]) {
  return [...entries.filter(item => item.isFavorite), ...entries.filter(item => !item.isFavorite)]
}

function trimHistory(entries: HistoryEntry[], justUnpinned?: HistoryEntry) {
  let remaining = maxRecent - (justUnpinned ? 1 : 0)
  return entries.filter(item => {
    if (item.isFavorite || item === justUnpinned) return true
    if (remaining === 0) return false
    remaining--
    return true
  })
}

export function toggleFavorite(entries: HistoryEntry[], target: HistoryEntry) {
  const label = locationLabel(target)
  const current = entries.find(item => locationLabel(item) === label)
  if (!current) return entries
  const updated = { ...current, isFavorite: !current.isFavorite }
  const next = entries.map(item => item === current ? updated : item)
  return updated.isFavorite ? next : trimHistory(next, updated)
}

export function readHistory(): HistoryEntry[] {
  const saved = readStorage(historyKey)
  if (!Array.isArray(saved)) return []

  const seen = new Set<string>()
  const entries = saved.filter((entry): entry is HistoryEntry => {
    if (!isLocation(entry) || !('searchedAt' in entry) || typeof entry.searchedAt !== 'number'
      || !(entry.searchedAt > 0 && entry.searchedAt < 1e13)) return false
    const label = locationLabel(entry)
    if (seen.has(label)) return false
    seen.add(label)
    return true
  }).map(({ city, country, searchedAt, query, isFavorite }) => ({
    city, country, searchedAt, isFavorite: isFavorite === true,
    query: isText(query) && !/[<>]/.test(query) ? query.trim() : undefined,
  }))
  return trimHistory(entries)
}

export function addSearch(entries: HistoryEntry[], { city, country }: Location, searchedAt: number, query?: string) {
  const label = locationLabel({ city, country })
  const previous = entries.find(item => locationLabel(item) === label)
  const entry = {
    city, country, searchedAt, isFavorite: previous?.isFavorite === true,
    query: query === label ? previous?.query ?? query : query,
  }
  const others = entries.filter(item => locationLabel(item) !== label)
  return trimHistory([entry, ...others])
}
