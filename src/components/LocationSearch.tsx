import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { RequestState } from '../hooks/useWeatherSearch'
import { loadCityIndex } from '../api/loadCityIndex'
import { suggestLocations, type CityIndex } from '../locationSuggestions'
import type { HistoryEntry } from '../storage/searchHistory'
import WeatherIcon from './WeatherIcon'
import styles from './LocationSearch.module.css'

interface LocationSearchProps {
  query: string
  request: RequestState
  history: HistoryEntry[]
  onChange: (value: string) => void
  onSearch: (query: string) => void
}

export default function LocationSearch({ query, request, history, onChange, onSearch }: LocationSearchProps) {
  const input = useRef<HTMLInputElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [cities, setCities] = useState<CityIndex>()
  const [hasLoadError, setHasLoadError] = useState(false)
  const canSuggest = isOpen && request.status === 'idle'
  const suggestions = request.status === 'idle' ? suggestLocations(query, history, cities) : []
  const expanded = isOpen && suggestions.length > 0
  const selected = expanded ? suggestions[activeIndex] : undefined
  const isPending = request.status === 'loading' && request.query === query.trim()
  const isLimited = request.status === 'limited'
  const hasError = request.status === 'error'

  useEffect(() => {
    if (!canSuggest || cities) return
    const controller = new AbortController()
    loadCityIndex(controller.signal).then(index => {
      if (!controller.signal.aborted) setCities(index)
    }).catch(() => {
      if (!controller.signal.aborted) setHasLoadError(true)
    })
    return () => controller.abort()
  }, [canSuggest, cities])

  function showSuggestions(open: boolean) {
    if (!open) setHasLoadError(false)
    setActiveIndex(-1)
    setIsOpen(open)
  }

  function completeLocation(value: string) {
    onChange(value)
    showSuggestions(false)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      showSuggestions(false)
    } else if (event.key === 'Enter' && selected) {
      event.preventDefault()
      completeLocation(selected.value)
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
      event.preventDefault()
      const last = suggestions.length - 1
      const next = event.key === 'ArrowDown'
        ? (activeIndex + 1) % suggestions.length
        : activeIndex <= 0 ? last : activeIndex - 1
      setIsOpen(true)
      setActiveIndex(next)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    showSuggestions(false)
    if (!isPending && !isLimited) onSearch(query.trim())
    if (!query.trim()) input.current?.focus()
  }

  function handleClear() {
    onChange('')
    input.current?.focus()
    showSuggestions(true)
  }

  return (
    <form className={styles.form} role="search" onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label htmlFor="location">City, Country</label>
        <input ref={input} id="location" name="location" autoComplete="off" maxLength={120}
          role="combobox" aria-autocomplete="list" aria-expanded={expanded}
          aria-controls={expanded ? 'location-suggestions' : undefined}
          aria-activedescendant={selected ? `location-option-${activeIndex}` : undefined}
          onFocus={() => showSuggestions(true)} onClick={() => showSuggestions(true)}
          onBlur={() => showSuggestions(false)} onKeyDown={handleKeyDown}
          placeholder="e.g. Taipei, TW" value={query} onChange={event => {
            onChange(event.target.value)
            showSuggestions(true)
          }}
          aria-invalid={hasError} aria-describedby={isLimited ? 'search-limit' : hasError ? 'search-error' : undefined}
          enterKeyHint="search" />
        {query && (
          <button type="button" className={styles.clearButton} aria-label="Clear search" onClick={handleClear}>
            <WeatherIcon name="clear" />
          </button>
        )}
        {canSuggest && !cities && query.trim() && !expanded && (
          <p role="status" className={styles.hint}>
            {hasLoadError ? 'Suggestions unavailable. Type a city or refocus to retry.' : 'Loading cities…'}
          </p>
        )}
        {expanded && (
          <ul id="location-suggestions" role="listbox" aria-label="City suggestions" className={styles.suggestions}>
            {suggestions.map((item, index) => (
              <li key={item.value} id={`location-option-${index}`} role="option" aria-selected={index === activeIndex}
                ref={index === activeIndex ? node => { node?.scrollIntoView({ block: 'nearest' }) } : undefined}
                onPointerDown={event => event.preventDefault()} onClick={() => completeLocation(item.value)}>
                <WeatherIcon name={item.recent ? 'history' : 'pin'} />
                <span>{item.recent && <span className="sr-only">Recent search: </span>}{item.value}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="submit" className={styles.searchButton} aria-label="Search weather" disabled={isPending || isLimited}>
        {isPending ? <span className={styles.spinner} /> : <WeatherIcon name="search" />}
      </button>
    </form>
  )
}
