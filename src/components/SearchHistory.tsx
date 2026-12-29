import { useRef, useState } from 'react'
import { locationLabel } from '../../shared/weather'
import type { HistoryEntry } from '../storage/searchHistory'
import { formatWeatherTime } from '../formatWeatherTime'
import WeatherIcon from './WeatherIcon'
import styles from './SearchHistory.module.css'

interface SearchHistoryProps {
  entries: HistoryEntry[]
  pending?: string
  onSearch: (query: string) => void
  onRemove: (entry: HistoryEntry) => void
}

export default function SearchHistory({ entries, pending, onSearch, onRemove }: SearchHistoryProps) {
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
        {entries.map(entry => {
          const label = locationLabel(entry)
          return (
            <li key={label}>
              <span className={styles.location}>{label}</span>
              <time dateTime={new Date(entry.searchedAt).toISOString()}>
                {formatWeatherTime(entry.searchedAt)}
              </time>
              <button type="button" aria-label={`Search ${label} again`} disabled={pending === label}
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
