import { useState } from 'react'
import { locationLabel } from '../shared/weather'
import CurrentWeather from './components/CurrentWeather'
import LocationSearch from './components/LocationSearch'
import SearchHistory from './components/SearchHistory'
import ThemeSwitcher from './components/ThemeSwitcher'
import WeatherIllustration from './components/WeatherIllustration'
import { useWeatherSearch } from './hooks/useWeatherSearch'

export default function App() {
  const [query, setQuery] = useState('')
  const { report, history, request, search, removeEntry, toggleEntryFavorite, resetSearch } = useWeatherSearch()
  const isLoading = request.status === 'loading'
  const failure = request.status === 'error' ? request : null

  function handleChange(value: string) {
    setQuery(value)
    resetSearch()
  }

  function handleSearch(value: string) {
    setQuery(value)
    void search(value)
  }

  return (
    <main className="weather-page">
      <div className="toolbar">
        <LocationSearch query={query} request={request} history={history}
          onChange={handleChange} onSearch={handleSearch} />
        <ThemeSwitcher />
      </div>

      <div className="search-feedback">
        {request.status === 'limited' && (
          <div className="search-error" id="search-limit">
            <span role="alert">Too many searches.</span>
            <span role="timer" aria-live="off">Try again in {request.secondsLeft}s</span>
          </div>
        )}
        {failure && (
          <div className="search-error" role="alert">
            <span id="search-error">{failure.message}</span>
            {failure.query !== '' && (
              <button type="button" onClick={() => void search(failure.query)}>Retry</button>
            )}
          </div>
        )}
      </div>

      <p className="sr-only" role="status">
        {isLoading ? 'Loading weather…' : report && request.status === 'idle' &&
          `${locationLabel(report)}, ${Math.round(report.temperature)}° Celsius, ${report.description}`}
      </p>
      <div className="weather-panel" aria-busy={isLoading}>
        {report ? <CurrentWeather report={report} /> : (
          <section className="weather-placeholder">
            <WeatherIllustration />
            <h1>Today’s Weather</h1>
            <p>{isLoading ? 'Loading weather…' : 'Enter a city to see its weather.'}</p>
          </section>
        )}
        <SearchHistory entries={history} request={request} onSearch={handleSearch}
          onRemove={removeEntry} onToggleFavorite={toggleEntryFavorite} />
      </div>
      <footer className="city-credit">
        City data adapted from <a href="https://www.geonames.org/export/" referrerPolicy="no-referrer">GeoNames</a>
        {' · '}<a href="https://creativecommons.org/licenses/by/4.0/" referrerPolicy="no-referrer">CC BY 4.0</a>
      </footer>
    </main>
  )
}
