/** Cities a user can pick at login, registration, and 我的. */
export const CITY_OPTIONS = [
  "北京",
  "上海",
  "广州",
  "深圳",
  "杭州",
  "成都",
  "南京",
  "武汉",
  "西安",
  "重庆",
  "天津",
  "苏州",
  "长沙",
  "郑州",
  "青岛",
  "厦门",
  "合肥",
  "福州",
  "济南",
  "大连",
] as const;

export const CITY_OTHER = "其他";

/** Keep a real city name. 「其他」 alone is not a city. */
export function normalizeCityName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const city = raw.trim().replace(/\s+/g, "");
  if (!city || city === CITY_OTHER) return null;
  return city.slice(0, 20);
}
