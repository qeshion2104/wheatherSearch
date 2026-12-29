import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test, type TestContext } from 'node:test'
import { weatherApi } from '../server/weatherApi.ts'
import { parseLocation } from '../server/parseLocation.ts'
import { isWeatherReport } from '../shared/weather.ts'

const key = 'fixture-value'
const client = globalThis.fetch
const place = { name: 'Taipei', country: 'TW', lat: 25.04, lon: 121.56 }
const conditions = {
  weather: [{ main: 'Clouds', description: 'few clouds' }],
  main: { temp: 28.1, temp_max: 30, temp_min: 25, humidity: 68 },
  dt: 1661996460, timezone: 28800,
}

async function setup(t: TestContext, responses: Response[], apiKey = key) {
  const calls: URL[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    calls.push(url)
    const result = responses.shift()
    if (!result) throw new TypeError('offline')
    return result
  })

  const server = createServer(weatherApi(apiKey))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close() })
  const address = server.address()
  assert(address && typeof address !== 'string')
  const base = `http://127.0.0.1:${address.port}/api/weather`
  return {
    calls,
    get: (query = '') => client(base + query),
  }
}

test('supports country names, localized input and ISO codes, and rejects invalid syntax', () => {
  for (const value of ['Taipei, Taiwan', ' Taipei , tw ', 'Taipei，台灣']) {
    assert.deepEqual(parseLocation(value), { city: 'Taipei', country: 'TW' })
  }
  assert.equal(parseLocation('New York, United States')?.country, 'US')
  assert.equal(parseLocation('London, UK')?.country, 'GB')
  assert.equal(parseLocation('São Paulo, Brazil')?.country, 'BR')
  assert.equal(parseLocation('Singapore')?.country, '')
  for (const bad of ['', ' ', ', USA', '1', 'Osaka,', 'Taipei, ZZ', 'Taipei, JP, TW', '<img>']) {
    assert.equal(parseLocation(bad), null)
  }
})

test('normalizes OpenWeather results, filters by country and keeps the key server-side', async t => {
  const { get, calls } = await setup(t, [
    Response.json([{ ...place, country: 'US', lat: 40 }, place]), Response.json(conditions),
  ])
  const response = await get('?q=Taipei%2C%20Taiwan')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const result = await response.json()
  assert(isWeatherReport(result))
  assert.equal(result.city, 'Taipei')
  assert.equal(result.country, 'TW')
  assert.equal(result.observedAt, 1661996460000)
  assert.equal(result.humidity, 68)
  assert(!JSON.stringify(result).includes(key))
  assert.equal(calls.length, 2)
  assert.equal(calls[0].searchParams.get('q'), 'Taipei,TW')
  assert.equal(calls[1].searchParams.get('lat'), '25.04')
  assert.equal(calls[1].searchParams.get('units'), 'metric')
  for (const url of calls) {
    assert.equal(url.origin, 'https://api.openweathermap.org')
    assert.equal(url.searchParams.get('appid'), key)
  }
})

test('handles empty, invalid, offline and HTTP errors without leaking upstream data', async t => {
  const errors = [401, 403, 429, 500]
  const { get, calls } = await setup(t, [
    Response.json([]), Response.json([place]), new Response(null, { status: 204 }),
    new Response('{'), Response.json({ bad: true }),
    Response.json([place]), Response.json({ ...conditions, main: { humidity: 500 } }),
    ...errors.map(status => new Response(key, { status })),
  ])
  assert.equal((await get('?q=Taipei,ZZ')).status, 400)
  assert.equal(calls.length, 0)
  const expected = [404, 404, 404, 502, 502, 502, 401, 403, 429, 503, 503]
  for (const [index, status] of expected.entries()) {
    const response = await get(index === 1 ? '?q=Taipei,JP' : '?q=Taipei,TW')
    assert.equal(response.status, status, `case ${index}`)
    assert(!(await response.text()).includes(key))
  }
})

test('missing or blank searches never trigger a default city lookup', async t => {
  const { get, calls } = await setup(t, [])
  for (const query of ['', '?q=', '?q=%20%20']) {
    assert.equal((await get(query)).status, 400)
  }
  assert.equal(calls.length, 0)
})

test('a missing key reports a configuration error without contacting OpenWeather', async t => {
  const { get, calls } = await setup(t, [], '')
  const response = await get('?q=Taipei,TW')
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { code: 'MISSING_API_KEY' })
  assert.equal(calls.length, 0)
})
