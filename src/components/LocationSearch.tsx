import { useRef, type FormEvent } from 'react'
import WeatherIcon from './WeatherIcon'
import styles from './LocationSearch.module.css'

interface LocationSearchProps {
  query: string
  pending?: string
  error?: string
  onChange: (value: string) => void
  onSearch: (query: string) => void
}

export default function LocationSearch({ query, pending, error, onChange, onSearch }: LocationSearchProps) {
  const input = useRef<HTMLInputElement>(null)
  const isPending = pending === query.trim()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isPending) onSearch(query.trim())
    if (!query.trim()) input.current?.focus()
  }

  function handleClear() {
    onChange('')
    input.current?.focus()
  }

  return (
    <form className={styles.form} role="search" onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label htmlFor="location">City, Country</label>
        <input ref={input} id="location" name="location" autoComplete="off" maxLength={120}
          placeholder="e.g. Taipei, TW" value={query} onChange={event => onChange(event.target.value)}
          aria-invalid={!!error} aria-describedby={error ? 'search-error' : undefined}
          enterKeyHint="search" />
        {query && (
          <button type="button" className={styles.clearButton} aria-label="Clear search" onClick={handleClear}>
            <WeatherIcon name="clear" />
          </button>
        )}
      </div>
      <button type="submit" className={styles.searchButton} aria-label="Search weather" disabled={isPending}>
        {isPending ? <span className={styles.spinner} /> : <WeatherIcon name="search" />}
      </button>
    </form>
  )
}
