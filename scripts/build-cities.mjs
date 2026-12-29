import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { parseLocation } from '../server/parseLocation.ts'

// Offline conversion of GeoNames cities15000.txt (CC BY 4.0). No API key or network needed.
const [, , source, output = 'src/data/cities.txt'] = process.argv
if (!source) throw new Error('Provide the path to the extracted cities15000.txt file.')
const rows = readFileSync(source, 'utf8').trimEnd().split(/\r?\n/).map(line => line.split('\t'))
if (rows.some(fields => fields.length !== 19)) throw new Error('Unexpected GeoNames format.')

const cities = new Map()
const countries = new Set()
for (const row of rows.sort((a, b) => Number(b[14]) - Number(a[14]))) {
  const [, name, ascii, alternatives, , , , , country] = row
  // The weather endpoint distinguishes a city by name and country, not district.
  const city = name.split(/[,，]/, 1)[0].trim()
  const label = `${city}, ${country}`
  if (!/^[A-Z]{2}$/.test(country) || !parseLocation(label)) continue
  const key = label.toLowerCase()
  if (cities.has(key)) continue
  const aliases = new Set(alternatives.split(',').filter(alias =>
    alias.length <= 60 && /\p{Script=Han}/u.test(alias) && !/[<>，]/.test(alias)))
  if (ascii && !/[,<>]/.test(ascii) && ascii !== city.normalize('NFKD').replace(/\p{M}/gu, '')) {
    aliases.add(ascii)
  }
  cities.set(key, [label, ...aliases].join('\t'))
  countries.add(country)
}
if (cities.size < 20_000 || countries.size < 200) throw new Error('Incomplete GeoNames dataset.')
const data = [...cities.values()].join('\n') + '\n'
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, data, { flag: 'wx' })
console.log({ source: rows.length, suggestions: cities.size, regions: countries.size,
  bytes: Buffer.byteLength(data), gzip: gzipSync(data).length })
