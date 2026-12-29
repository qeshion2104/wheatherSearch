import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test, type TestContext } from 'node:test'
import { weatherApi } from '../server/weatherApi.ts'
import { createSearchLimiter, productionOrigin } from '../server/weatherAccess.ts'
import { createWeatherLookup } from '../server/weatherCache.ts'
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

async function setup(t: TestContext, responses: Response[], apiKey = key, verifyBot?: () => Promise<{ isBot: boolean }>) {
  const calls: URL[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    calls.push(url)
    const result = responses.shift()
    if (!result) throw new TypeError('offline')
    return result
  })

  const handler = weatherApi(apiKey, verifyBot
    ? { kind: 'vercel', origin: productionOrigin, verifyBot }
    : { kind: 'vite' })
  const server = createServer((req, res) => {
    if (verifyBot) req.headers.host = new URL(productionOrigin).host
    void handler(req, res)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close() })
  const address = server.address()
  assert(address && typeof address !== 'string')
  const base = `http://127.0.0.1:${address.port}/api/weather`
  return {
    calls,
    base,
    get: (query = '') => client(base + query, { headers: { referer: verifyBot ? productionOrigin : base } }),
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
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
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

test('keeps city text in q and ignores client overrides of upstream parameters', async t => {
  const { get, calls } = await setup(t, [Response.json([place]), Response.json(conditions)])
  const city = 'North & South #2'
  const params = new URLSearchParams({ q: city, appid: 'client-value', limit: '9', units: 'imperial' })
  const response = await get('?' + params)
  assert.equal(response.status, 200)
  assert.deepEqual(calls.map(url => url.pathname), ['/geo/1.0/direct', '/data/2.5/weather'])
  for (const url of calls) {
    assert.equal(url.origin, 'https://api.openweathermap.org')
    assert.deepEqual(url.searchParams.getAll('appid'), [key])
    assert.equal(url.hash, '')
  }
  assert.deepEqual(calls[0].searchParams.getAll('q'), [city])
  assert.deepEqual(calls[0].searchParams.getAll('limit'), ['5'])
  assert.equal(calls[0].searchParams.has('units'), false)
  assert.deepEqual(calls[1].searchParams.getAll('units'), ['metric'])
})

test('caches a normalized location for exactly five minutes without extending its lifetime', async t => {
  let now = 1000
  t.mock.method(Date, 'now', () => now)
  const { get, calls } = await setup(t, [
    Response.json([place]), Response.json(conditions),
    Response.json([place]), Response.json({ ...conditions, dt: conditions.dt + 300 }),
  ])
  const first = await (await get('?q=Taipei,TW')).json()
  now += 299_999
  const hit = await get('?q=%20TAIPEI%20,%20Taiwan')
  assert.equal(hit.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await hit.json(), first)
  assert.equal(calls.length, 2)
  now++
  const fresh = await get('?q=taipei,tw')
  assert.equal((await fresh.json()).observedAt, (conditions.dt + 300) * 1000)
  assert.equal(calls.length, 4)
})

test('keeps separate cache entries for explicit countries and an unspecified country', async t => {
  const { get, calls } = await setup(t, ['FR', 'US', 'FR'].flatMap(country => [
    Response.json([{ ...place, name: 'Paris', country }]), Response.json(conditions),
  ]))
  for (const [q, country] of [['Paris,FR', 'FR'], ['Paris,US', 'US'], ['Paris', 'FR'], ['paris,us', 'US']]) {
    assert.equal((await (await get('?q=' + q)).json()).country, country)
  }
  assert.equal(calls.length, 6)
})

test('shares pending weather requests and only cancels when the last reader disconnects', async t => {
  const signals: AbortSignal[] = []
  t.mock.method(globalThis, 'fetch', async (_: URL, { signal }: RequestInit) => {
    assert(signal)
    signals.push(signal)
    if (signals.length === 1) return Response.json([place])
    if (signals.length === 2) return Response.json(conditions)
    return new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  })
  const lookup = createWeatherLookup(key)
  const a = new AbortController()
  const b = new AbortController()
  const city = { city: 'Taipei', country: 'TW' }
  const first = lookup(city, a.signal)
  const second = lookup(city, b.signal)
  assert.equal(signals.length, 1)
  a.abort()
  assert.equal(signals[0].aborted, false)
  await first
  assert.equal((await second)?.city, city.city)
  assert.equal(signals.length, 2)
  const last = lookup({ ...city, city: 'Tainan' }, b.signal)
  b.abort()
  assert.equal(signals[2].aborted, true)
  await assert.rejects(last, { name: 'AbortError' })
})

test('verifies every Vercel search before sharing weather and fails closed on verification errors', async t => {
  let checks = 0
  const { get, calls, base } = await setup(t, [
    Response.json([place]), Response.json(conditions),
  ], key, async () => {
    checks++
    if (checks === 3) throw new Error(key)
    return { isBot: checks === 1 || checks === 4 }
  })
  const query = '?q=Taipei,TW'
  assert.equal((await client(base + query)).status, 403)
  assert.equal(checks, 0)
  const denied = await get(query)
  assert.equal(denied.status, 403)
  assert.deepEqual(await denied.json(), { code: 'BOT_DENIED' })
  assert.equal(calls.length, 0)
  assert.equal((await get(query)).status, 200)
  const unavailable = await get(query)
  assert.equal(unavailable.status, 503)
  assert.deepEqual(await unavailable.json(), { code: 'BOT_CHECK_UNAVAILABLE' })
  assert.equal((await get(query)).status, 403)
  for (let i = 0; i < 6; i++) assert.equal((await get(query)).status, 200)
  assert.equal((await get(query)).status, 429)
  assert.equal(checks, 10)
  assert.equal(calls.length, 2)
})

test('rejects markup and overlong searches before calling OpenWeather', async t => {
  const { get, calls } = await setup(t, [])
  for (const q of ['<b>Taipei</b>', 'a'.repeat(121)]) {
    const response = await get('?' + new URLSearchParams({ q }))
    assert.equal(response.status, 400)
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
  }
  assert.equal(calls.length, 0)
})

test('handles empty and invalid responses without leaking upstream data', async t => {
  const { get, calls } = await setup(t, [
    Response.json([]), Response.json([place]), new Response(null, { status: 204 }),
    new Response('{'), Response.json({ bad: true }),
    Response.json([place]), Response.json({ ...conditions, main: { humidity: 500 } }),
  ])
  assert.equal((await get('?q=Taipei,ZZ')).status, 400)
  assert.equal(calls.length, 0)
  const expected = [404, 404, 404, 502, 502, 502]
  for (const [index, status] of expected.entries()) {
    const response = await get(index === 1 ? '?q=Taipei,JP' : '?q=Taipei,TW')
    assert.equal(response.status, status, `case ${index}`)
    assert(!(await response.text()).includes(key))
  }
})

test('handles upstream HTTP errors and offline failures without leaking data', async t => {
  const errors = [401, 403, 429, 500]
  const { get } = await setup(t, errors.map(status => new Response(key, { status })))
  for (const status of [401, 403, 429, 503, 503]) {
    const response = await get('?q=Taipei,TW')
    assert.equal(response.status, status)
    assert(!(await response.text()).includes(key))
  }
})

test('rejects missing and conflicting browser provenance before any upstream call', async t => {
  const { base, calls } = await setup(t, [])
  const { origin } = new URL(base)
  const foreign = 'https://other.example'
  const rejected: HeadersInit[] = [
    {}, { origin: 'null' }, { origin: foreign }, { referer: 'invalid' },
    { origin, referer: foreign }, { origin: foreign, referer: base },
    { origin, 'sec-fetch-site': 'same-site' }, { referer: base, 'sec-fetch-site': 'cross-site' },
    { 'sec-fetch-site': 'none' }, { 'sec-fetch-site': 'same-origin', origin: foreign },
    { origin: origin.replace('http:', 'https:') }, { referer: 'http://127.0.0.1:1/' },
  ]
  for (const headers of rejected) {
    const response = await client(base + '?q=Taipei', { headers })
    assert.equal(response.status, 403)
    assert.deepEqual(await response.json(), { code: 'ORIGIN_DENIED' })
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin')
    assert.equal(response.headers.has('access-control-allow-origin'), false)
  }
  assert.equal(calls.length, 0)
})

test('reserves the ten available searches before concurrent requests reach OpenWeather', async t => {
  const { base, calls } = await setup(t, Array.from({ length: 10 }, () => Response.json([])))
  const responses = await Promise.all(Array.from({ length: 12 }, (_, i) =>
    client(base + '?q=City' + i, {
      headers: { 'sec-fetch-site': 'same-origin', 'x-forwarded-for': '192.0.2.' + (i + 1) },
    })))
  assert.equal(calls.length, 10)
  const limited = responses.filter(response => response.status === 429)
  assert.equal(limited.length, 2)
  for (const response of limited) {
    const seconds = Number(response.headers.get('retry-after'))
    assert(seconds > 0 && seconds <= 60)
    assert.deepEqual(await response.json(), { code: 'RATE_LIMITED' })
  }
})

test('slides each address window independently and does not extend it on rejection', () => {
  const reserve = createSearchLimiter()
  for (let i = 0; i < 10; i++) assert.equal(reserve('ip-a', i * 1000), 0)
  assert.equal(reserve('ip-a', 10_000), 50)
  assert.equal(reserve('ip-a', 59_999), 1)
  assert.equal(reserve('ip-b', 59_999), 0)
  assert.equal(reserve('ip-a', 60_000), 0)
  assert.equal(reserve('ip-a', 60_001), 1)
  assert.equal(reserve('ip-a', 61_000), 0)
  assert.equal(reserve('ip-a', 130_000), 0)
})

test('Vercel requires the configured site and has no shared cap across client IPs', async t => {
  let upstreamCount = 0
  t.mock.method(globalThis, 'fetch', async () => {
    upstreamCount++
    return Response.json([])
  })
  const handler = weatherApi(key, {
    kind: 'vercel', origin: productionOrigin, verifyBot: async () => ({ isBot: false }),
  })
  const server = createServer((req, res) => {
    req.headers.host = new URL(productionOrigin).host
    void handler(req, res)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close() })
  const address = server.address()
  assert(address && typeof address !== 'string')
  const url = `http://127.0.0.1:${address.port}/api/weather?q=Taipei`
  const search = (ip: string, origin = productionOrigin) =>
    client(url, { headers: { origin, 'x-vercel-forwarded-for': ip } })
  assert.equal((await search('192.0.2.1', productionOrigin + '.example')).status, 403)
  assert.equal(upstreamCount, 0)
  for (let i = 1; i <= 3; i++) {
    const address = '192.0.2.' + i
    for (let n = 0; n < 10; n++) assert.equal((await search(address)).status, 404)
    assert.equal((await search(address)).status, 429)
  }
  assert.equal((await search('2001:db8::1')).status, 404)
  assert.equal(upstreamCount, 31)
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
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
  assert.deepEqual(await response.json(), { code: 'MISSING_API_KEY' })
  assert.equal(calls.length, 0)
})
