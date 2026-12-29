import { useEffect, useRef, useState } from 'react'
import { locationLabel, type WeatherReport } from '../../shared/weather'
import { fetchWeather } from '../api/fetchWeather'
import { addSearch, readHistory, saveHistory, type HistoryEntry } from '../storage/searchHistory'

type RequestState =
  | { status: 'idle' }
  | { status: 'loading', query: string }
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

  useEffect(() => {
    saveHistory(history)
  }, [history])

  useEffect(() => () => active.current?.controller.abort(), [])

  async function search(value: string) {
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
      setHistory(current => addSearch(current, next, now))
      setRequest({ status: 'idle' })
    } catch (error) {
      if (controller.signal.aborted) return
      setRequest({ status: 'error', query, message: errorMessage(error) })
    } finally {
      if (!controller.signal.aborted) active.current = null
    }
  }

  function resetSearch() {
    active.current?.controller.abort()
    active.current = null
    setRequest({ status: 'idle' })
  }

  function removeEntry(entry: HistoryEntry) {
    setHistory(items => items.filter(item => locationLabel(item) !== locationLabel(entry)))
  }

  return { report, history, request, search, removeEntry, resetSearch }
}
