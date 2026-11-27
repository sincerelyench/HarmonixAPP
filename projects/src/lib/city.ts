import {
  CHINA_PROVINCE_CITIES,
  type ProvinceCities,
} from "@/data/china-province-cities";

export type { ProvinceCities };

export const PROVINCE_CITY_DATA: ProvinceCities[] = [
  ...CHINA_PROVINCE_CITIES.provinces,
];

const CITY_TO_PROVINCE = new Map<string, string>();
const ALL_CITIES = new Set<string>();

for (const province of PROVINCE_CITY_DATA) {
  for (const city of province.cities) {
    ALL_CITIES.add(city);
    if (!CITY_TO_PROVINCE.has(city)) {
      CITY_TO_PROVINCE.set(city, province.name);
    }
  }
}

/** @deprecated Prefer PROVINCE_CITY_DATA; kept for any leftover short-list imports. */
export const CITY_OPTIONS = PROVINCE_CITY_DATA.flatMap((p) => p.cities);

export function provinceNames(): string[] {
  return PROVINCE_CITY_DATA.map((p) => p.name);
}

export function citiesForProvince(province: string): string[] {
  const row = PROVINCE_CITY_DATA.find((p) => p.name === province);
  return row ? [...row.cities] : [];
}

export function provinceForCity(city: string | null | undefined): string {
  const normalized = normalizeCityName(city);
  if (!normalized) return "";
  return CITY_TO_PROVINCE.get(normalized) ?? "";
}

/**
 * Keep a real city name for profile.city / matching.
 * Strips spaces and a trailing 市 so 「杭州」and「杭州市」store the same.
 */
export function normalizeCityName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let city = raw.trim().replace(/\s+/g, "");
  if (!city) return null;
  if (city.endsWith("市") && city.length > 1) {
    city = city.slice(0, -1);
  }
  if (!ALL_CITIES.has(city)) return null;
  return city;
}

/** True when the string is a known prefecture / municipality city. */
export function isKnownCity(raw: unknown): boolean {
  return normalizeCityName(raw) !== null;
}
