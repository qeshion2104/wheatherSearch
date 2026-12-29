import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchWeather, SearchLimitError } from '../src/api/fetchWeather.ts'

test('distinguishes browser verification, weather provider and rate-limit errors', async t => {
  const responses = [
    Response.json({ code: 'BOT_DENIED' }, { status: 403 }),
    new Response('<html>Challenge</html>', { status: 403 }),
    Response.json({ code: 'BOT_CHECK_UNAVAILABLE' }, { status: 503 }),
    Response.json({}, { status: 403 }),
    new Response(null, { status: 429, headers: { 'Retry-After': '12' } }),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  const search = () => fetchWeather('Taipei', new AbortController().signal)
  await assert.rejects(search, /Browser verification failed/)
  await assert.rejects(search, /Browser verification failed/)
  await assert.rejects(search, /verification is temporarily unavailable/)
  await assert.rejects(search, /OpenWeather access denied/)
  await assert.rejects(search, error => error instanceof SearchLimitError && error.seconds === 12)
})
