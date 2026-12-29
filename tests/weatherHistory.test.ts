import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { addSearch, historyForDisplay, toggleFavorite, type HistoryEntry } from '../src/storage/searchHistory.ts'
import { formatWeatherTime } from '../src/formatWeatherTime.ts'
import { indexCities, suggestLocations } from '../src/locationSuggestions.ts'
import { parseLocation } from '../server/parseLocation.ts'

const cityData = readFileSync('src/data/cities.txt', 'utf8')
const cities = indexCities(cityData)

test('keeps the most recent search per city and country, capped at 20', () => {
  let entries: HistoryEntry[] = []
  for (let n = 0; n < 25; n++) {
    entries = addSearch(entries, { city: 'Test ' + n, country: 'GB' }, n)
  }
  const next = addSearch(entries, { city: 'Test 5', country: 'GB' }, 50)
  assert.equal(entries.length, 20)
  assert.equal(next.length, 20)
  assert.equal(next[0].searchedAt, 50)
  assert.equal(next[0].city, 'Test 5')
  assert.equal(next[1].city, 'Test 24')
  assert.equal(entries[0].city, 'Test 24')
})

test('completes previous input before local cities and reads older entries', () => {
  const place = { city: 'Taipei', country: 'TW' }
  const entries = addSearch([], place, 100, 'Taipei, Taiwan')
  const recent = addSearch(entries, place, 101, 'Taipei, TW')
  assert.deepEqual(suggestLocations('', recent), [{ value: 'Taipei, Taiwan', recent: true }])
  const options = suggestLocations('TAI', recent, cities)
  assert.equal(options[0].value, 'Taipei, Taiwan')
  assert(!options.some(item => item.value === 'Taipei, TW'))
  assert(options.some(item => item.value === 'Tainan, TW'))
  assert.equal(suggestLocations('', [{ ...place, searchedAt: 1 }])[0].value, 'Taipei, TW')
  assert.deepEqual(suggestLocations('', []), [])
})

test('city suggestions normalize regional spelling and accents and allow unlisted cities', () => {
  assert.equal(suggestLocations('臺北', [], cities)[0].value, 'Taipei, TW')
  assert.equal(suggestLocations('sao p', [], cities)[0].value, 'São Paulo, BR')
  assert.equal(suggestLocations(' Tokyo， jp ', [], cities)[0].value, 'Tokyo, JP')
  assert.equal(suggestLocations('t', [], cities).length, 5)
  assert.deepEqual(suggestLocations('Unlisted place', [], cities), [])
  assert.throws(() => indexCities('<html>error</html>'), /Invalid city data/)
})

test('GeoNames catalog spans regions and all choices are accepted by the weather parser', () => {
  const codes = new Set()
  const labels = new Set()
  for (const line of cityData.trimEnd().split(/\r?\n/)) {
    const [label] = line.split('\t')
    const location = parseLocation(label)
    assert(location, label)
    codes.add(location.country)
    labels.add(label.toLowerCase())
  }
  assert(codes.size >= 200)
  assert(labels.size >= 20_000)
  for (const label of ['Suva, FJ', 'Reykjavík, IS', 'Lagos, NG', 'Pristina, XK', 'Montréal, CA', 'Tokyo, JP']) {
    assert.equal(suggestLocations(label, [], cities)[0].value, label)
  }
})

test('favorites stay ahead of ordinary searches while each group follows search time', () => {
  const taipei = { city: 'Taipei', country: 'TW' }
  let entries = addSearch([], taipei, 1, 'Taipei, Taiwan')
  entries = addSearch(entries, { city: 'London', country: 'GB' }, 2)
  entries = toggleFavorite(entries, entries[0])
  entries = toggleFavorite(entries, entries[1])
  entries = addSearch(entries, { city: 'Tokyo', country: 'JP' }, 3)
  const cities = () => historyForDisplay(entries).map(entry => entry.city)
  assert.deepEqual(cities(), ['London', 'Taipei', 'Tokyo'])
  assert.equal(entries[0].city, 'Tokyo')
  entries = addSearch(entries, taipei, 4, 'Taipei, TW')
  assert.deepEqual(cities(), ['Taipei', 'London', 'Tokyo'])
  assert.equal(entries[0].query, 'Taipei, Taiwan')
  entries = toggleFavorite(entries, entries[0])
  assert.deepEqual(cities(), ['London', 'Taipei', 'Tokyo'])
})

test('favorites survive the recent history limit and can be unpinned without disappearing', () => {
  const saved = { city: 'Taipei', country: 'TW', searchedAt: 1, isFavorite: true }
  let entries: HistoryEntry[] = [saved]
  for (let i = 0; i < 30; i++) entries = addSearch(entries, { city: 'Town ' + i, country: 'GB' }, i + 2)
  assert.equal(entries.length, 21)
  assert.equal(historyForDisplay(entries)[0].city, 'Taipei')
  const unpinned = toggleFavorite(entries, saved)
  assert.equal(unpinned.length, 20)
  assert.equal(unpinned.at(-1)?.city, 'Taipei')
  assert.equal(unpinned.some(entry => entry.isFavorite), false)
  assert.equal(saved.isFavorite, true)
})

test('formats city timestamps across midnight and noon', () => {
  assert.equal(formatWeatherTime(Date.parse('2025-12-31T16:05Z'), 28800), '01-01-2026 12:05am')
  assert.equal(formatWeatherTime(Date.parse('2025-12-31T17:05Z'), -18000), '31-12-2025 12:05pm')
})
