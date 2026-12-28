import {
  CHINA_PROVINCE_CITIES,
  type ProvinceCities,
} from '../data/china-province-cities'

export type { ProvinceCities }

export const PROVINCE_CITY_DATA: ProvinceCities[] = [
  ...CHINA_PROVINCE_CITIES.provinces,
]

const CITY_TO_PROVINCE = new Map<string, string>()
const ALL_CITIES = new Set<string>()

for (const province of PROVINCE_CITY_DATA) {
  for (const city of province.cities) {
    ALL_CITIES.add(city)
    if (!CITY_TO_PROVINCE.has(city)) {
      CITY_TO_PROVINCE.set(city, province.name)
    }
  }
}

export const PROVINCE_NAMES = PROVINCE_CITY_DATA.map((p) => p.name)

/** Flat city list (legacy short-list replacement). */
export const CITY_OPTIONS = PROVINCE_CITY_DATA.flatMap((p) => p.cities)

export function citiesForProvince(province: string): string[] {
  const row = PROVINCE_CITY_DATA.find((p) => p.name === province)
  return row ? [...row.cities] : []
}

export function provinceForCity(city: string): string {
  const normalized = normalizeCityName(city)
  if (!normalized) return ''
  return CITY_TO_PROVINCE.get(normalized) ?? ''
}

export function provinceIndexForCity(city: string): number {
  const province = provinceForCity(city)
  if (!province) return 0
  const idx = PROVINCE_NAMES.indexOf(province)
  return idx >= 0 ? idx : 0
}

export function cityIndexInProvince(province: string, city: string): number {
  const cities = citiesForProvince(province)
  const normalized = normalizeCityName(city) || city
  const idx = cities.indexOf(normalized)
  return idx >= 0 ? idx : 0
}

/** Keep a real city name. Strips spaces and trailing 市. */
export function normalizeCityName(raw: string): string {
  let city = raw.trim().replace(/\s+/g, '')
  if (!city) return ''
  if (city.endsWith('市') && city.length > 1) {
    city = city.slice(0, -1)
  }
  if (!ALL_CITIES.has(city)) return ''
  return city
}

/** multiSelector columns: [provinces, citiesOfSelectedProvince] */
export function cascadeColumns(provinceIndex: number): string[][] {
  const province = PROVINCE_NAMES[provinceIndex] || PROVINCE_NAMES[0]
  return [PROVINCE_NAMES, citiesForProvince(province)]
}
