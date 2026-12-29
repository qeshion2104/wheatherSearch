import { useRef, useState } from 'react'
import { locationLabel } from '../../shared/weather'
import { historyForDisplay, type HistoryEntry } from '../storage/searchHistory'
import type { RequestState } from '../hooks/useWeatherSearch'
import { formatWeatherTime } from '../formatWeatherTime'
import WeatherIcon from './WeatherIcon'
import styles from './SearchHistory.module.css'

interface SearchHistoryProps {
  entries: HistoryEntry[]
  request: RequestState
  onSearch: (query: string) => void
  onRemove: (entry: HistoryEntry) => void
  onToggleFavorite: (entry: HistoryEntry) => void
}

export default function SearchHistory({ entries, request, onSearch, onRemove, onToggleFavorite }: SearchHistoryProps) {
  const title = useRef<HTMLHeadingElement>(null)
  const [notice, setNotice] = useState('')

  function handleRemove(entry: HistoryEntry, button: HTMLButtonElement) {
    const row = button.closest('li')
    const neighbor = row?.nextElementSibling ?? row?.previousElementSibling
    const focusTarget = neighbor?.querySelector<HTMLButtonElement>('[data-action="delete"]') ?? title.current
    focusTarget?.focus()
    onRemove(entry)
    setNotice(`Removed ${locationLabel(entry)} from history.`)
  }

  return (
    <section className={styles.history} aria-labelledby="history-title">
      <h2 id="history-title" tabIndex={-1} ref={title}>Search History</h2>
      <span className="sr-only" role="status">{notice}</span>
      {!entries.length && <p className={styles.empty}>Search for a city to see it here.</p>}
      <ul>
        {historyForDisplay(entries).map(entry => {
          const label = locationLabel(entry)
          return (
            <li key={label}>
              <span className={styles.location}>{label}</span>
              <time dateTime={new Date(entry.searchedAt).toISOString()}>
                {formatWeatherTime(entry.searchedAt)}
              </time>
              <button type="button" className={styles.favoriteButton} aria-label={`Favorite ${label}`}
                aria-pressed={!!entry.isFavorite} title={entry.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                onClick={() => onToggleFavorite(entry)}>
                <WeatherIcon name="star" />
              </button>
              <button type="button" aria-label={`Search ${label} again`}
                disabled={request.status === 'limited' || (request.status === 'loading' && request.query === label)}
                onClick={() => onSearch(label)}>
                <WeatherIcon name="search" />
              </button>
              <button type="button" className={styles.deleteButton} data-action="delete" aria-label={`Delete ${label}`}
                onClick={event => handleRemove(entry, event.currentTarget)}>
                <WeatherIcon name="delete" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
