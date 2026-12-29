import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addSearch, type HistoryEntry } from '../src/storage/searchHistory.ts'
import { formatWeatherTime } from '../src/formatWeatherTime.ts'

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

test('formats city timestamps across midnight and noon', () => {
  assert.equal(formatWeatherTime(Date.parse('2025-12-31T16:05Z'), 28800), '01-01-2026 12:05am')
  assert.equal(formatWeatherTime(Date.parse('2025-12-31T17:05Z'), -18000), '31-12-2025 12:05pm')
})
