/**
 * 首页（/onboarding）性别主题：
 * - 登记性别为男生：Spotify 绿主题
 * - 女生 / 其他 / 未登记：现有紫色主题（默认）
 */
export type Ha2GenderTheme = "violet" | "spotify";

const MALE_VALUES = new Set([
  "male",
  "m",
  "man",
  "boy",
  "男",
  "男生",
  "男性",
]);

export function resolveGenderTheme(
  gender: string | null | undefined,
): Ha2GenderTheme {
  const value = (gender ?? "").trim().toLowerCase();
  return MALE_VALUES.has(value) ? "spotify" : "violet";
}
