// Restrict Intl.DisplayNames to country codes, excluding macroregions and aliases.
const countryCodes = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT ' +
  'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG ' +
  'UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ')

function normalize(name: string) {
  return name.normalize('NFKD').replace(/[\p{M}.]/gu, '').toLowerCase()
}

const countries = new Map([
  // GeoNames uses the user-assigned XK code for Kosovo.
  ['xk', 'XK'], ['kosovo', 'XK'],
  ['usa', 'US'], ['united states of america', 'US'], ['uk', 'GB'],
  ['uae', 'AE'], ['turkey', 'TR'], ['台灣', 'TW'], ['taiwan', 'TW'],
])

for (const locale of ['en', 'zh-Hant', 'zh-Hans']) {
  const regions = new Intl.DisplayNames(locale, { type: 'region' })
  for (const code of countryCodes) {
    countries.set(code.toLowerCase(), code)
    countries.set(normalize(regions.of(code) ?? code), code)
  }
}

export function parseLocation(query: string) {
  const [city, country, extra] = query.trim().replace(/\s+/g, ' ').split(/\s*[,，]\s*/u)
  if (query.length > 120 || extra !== undefined || !/\p{L}/u.test(city) || /[<>]/.test(city)) {
    return null
  }
  if (country === undefined) return { city, country: '' }
  const code = countries.get(normalize(country))
  return code ? { city, country: code } : null
}
