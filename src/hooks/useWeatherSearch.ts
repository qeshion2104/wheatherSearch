import { useEffect, useRef, useState } from 'react'
import { locationLabel, type WeatherReport } from '../../shared/weather'
import { fetchWeather, SearchLimitError } from '../api/fetchWeather'
import { addSearch, readHistory, saveHistory, toggleFavorite, type HistoryEntry } from '../storage/searchHistory'

export type RequestState =
  | { status: 'idle' }
  | { status: 'loading', query: string }
  | { status: 'limited', retryAt: number, secondsLeft: number }
  | { status: 'error', query: string, message: string }

function errorMessage(error: unknown) {
  if (error instanceof SyntaxError) return 'Invalid weather data. Please try again.'
  if (error instanceof TypeError) return 'Network unavailable. Check your connection and try again.'
  return error instanceof Error ? error.message : 'Search failed. Please try again.'
}

export function useWeatherSearch() {
  const [report, setReport] = useState<WeatherReport | null>(null)
  const [request, setRequest] = useState<RequestState>({ status: 'idle' })
  const [history, setHistory] = useState(readHistory)
  const active = useRef<{ query: string, controller: AbortController } | null>(null)
  const retryAt = request.status === 'limited' ? request.retryAt : null

  useEffect(() => {
    if (retryAt === null) return
    // Background tabs can throttle timers. Measure from the deadline on every tick.
    function tick() {
      const now = Date.now()
      setRequest(current => {
        if (current.status !== 'limited' || current.retryAt !== retryAt) return current
        const secondsLeft = Math.ceil((current.retryAt - now) / 1000)
        return secondsLeft > 0 ? { ...current, secondsLeft } : { status: 'idle' }
      })
    }
    const timer = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [retryAt])

  useEffect(() => {
    saveHistory(history)
  }, [history])

  useEffect(() => () => active.current?.controller.abort(), [])

  async function search(value: string) {
    if (request.status === 'limited') return
    const query = value.trim()
    if (active.current?.query === query) return
    active.current?.controller.abort()
    if (!query) {
      active.current = null
      setRequest({ status: 'error', query, message: 'Enter a city, for example “Taipei, TW”.' })
      return
    }

    const controller = new AbortController()
    active.current = { query, controller }
    setRequest({ status: 'loading', query })

    try {
      const next = await fetchWeather(query, controller.signal)
      if (controller.signal.aborted) return

      const now = Date.now()
      setReport(next)
      setHistory(current => addSearch(current, next, now, query))
      setRequest({ status: 'idle' })
    } catch (error) {
      if (controller.signal.aborted) return
      if (error instanceof SearchLimitError) {
        setRequest({ status: 'limited', retryAt: Date.now() + error.seconds * 1000, secondsLeft: error.seconds })
        return
      }
      setRequest({ status: 'error', query, message: errorMessage(error) })
    } finally {
      if (!controller.signal.aborted) active.current = null
    }
  }

  function resetSearch() {
    if (request.status === 'limited') return
    active.current?.controller.abort()
    active.current = null
    setRequest({ status: 'idle' })
  }

  function removeEntry(entry: HistoryEntry) {
    setHistory(items => items.filter(item => locationLabel(item) !== locationLabel(entry)))
  }

  function toggleEntryFavorite(entry: HistoryEntry) {
    setHistory(items => toggleFavorite(items, entry))
  }

  return { report, history, request, search, removeEntry, toggleEntryFavorite, resetSearch }
}
