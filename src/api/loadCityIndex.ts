import citiesUrl from '../data/cities.txt?url'
import { indexCities } from '../locationSuggestions'

export async function loadCityIndex(signal: AbortSignal) {
  const response = await fetch(citiesUrl, { signal, mode: 'same-origin', redirect: 'error' })
  if (!response.ok || response.status === 204) throw new Error('City data unavailable')
  return indexCities(await response.text())
}
